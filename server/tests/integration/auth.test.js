const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../../src/app');
const User = require('../../src/models/User');
const { startDb, clearDb, stopDb } = require('../helpers/db');
const { registerUser } = require('../helpers/auth');

const app = createApp();

beforeAll(startDb);
afterEach(clearDb);
afterAll(stopDb);

describe('POST /api/auth/register', () => {
  test('creates a user, hashes the password, and returns a token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada Lovelace', email: 'Ada@Example.com', password: 'Password123' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ name: 'Ada Lovelace', email: 'ada@example.com' });
    expect(res.body.data.user.password).toBeUndefined();

    const stored = await User.findOne({ email: 'ada@example.com' }).select('+password');
    expect(stored.password).not.toBe('Password123');
    expect(await bcrypt.compare('Password123', stored.password)).toBe(true);
  });

  test('rejects a duplicate email with 409', async () => {
    await registerUser(app, { email: 'dup@example.com' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'DUP@example.com', password: 'Password123' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  test('returns field-level validation errors', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'nope', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  test('rejects malformed JSON with 400', async () => {
    const res = await request(app).post('/api/auth/register').set('Content-Type', 'application/json').send('{"bad json');
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  test('logs in with correct credentials', async () => {
    const { credentials } = await registerUser(app);
    const res = await request(app).post('/api/auth/login').send({ email: credentials.email, password: credentials.password });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  test('rejects NoSQL operator injection in credentials', async () => {
    await registerUser(app);
    const res = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
    expect(res.body.data).toBeUndefined();
  });

  test('gives the same error for a wrong password and an unknown email', async () => {
    const { credentials } = await registerUser(app);
    const wrongPw = await request(app).post('/api/auth/login').send({ email: credentials.email, password: 'WrongPass1' });
    const noUser = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'WrongPass1' });
    expect(wrongPw.status).toBe(401);
    expect(noUser.status).toBe(401);
    expect(wrongPw.body.error.message).toBe(noUser.body.error.message);
  });
});

describe('session restore and protected routes', () => {
  test('GET /api/auth/me returns the current user for a valid token', async () => {
    const { token, user } = await registerUser(app);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.user.id).toBe(user.id);
  });

  test.each([
    ['no header', undefined],
    ['malformed header', 'Token abc'],
    ['invalid token', 'Bearer not.a.jwt'],
  ])('rejects %s with 401', async (_label, header) => {
    const req = request(app).get('/api/auth/me');
    if (header) req.set('Authorization', header);
    const res = await req;
    expect(res.status).toBe(401);
  });

  test('rejects a token signed with a different secret', async () => {
    const jwt = require('jsonwebtoken');
    const forged = jwt.sign({ sub: '507f1f77bcf86cd799439011' }, 'some-other-secret-that-is-long-enough!!');
    const res = await request(app).get('/api/tasks').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  test('rejects an expired token', async () => {
    const jwt = require('jsonwebtoken');
    const { user } = await registerUser(app);
    const expired = jwt.sign({ sub: user.id, exp: Math.floor(Date.now() / 1000) - 10 }, process.env.JWT_SECRET);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/expired/i);
  });

  test('rejects a token for a user that was deleted', async () => {
    const { token, user } = await registerUser(app);
    await User.deleteOne({ _id: user.id });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });

  test('logout succeeds for an authenticated user', async () => {
    const { token } = await registerUser(app);
    const res = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});
