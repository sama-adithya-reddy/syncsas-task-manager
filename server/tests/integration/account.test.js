const request = require('supertest');
const { createApp } = require('../../src/app');
const { startDb, stopDb, clearDb } = require('../helpers/db');
const { registerUser } = require('../helpers/auth');
const User = require('../../src/models/User');
const Task = require('../../src/models/Task');
const { outbox } = require('../../src/services/mail');
const app = createApp();
beforeAll(startDb);
afterEach(async () => {
  outbox.length = 0;
  await clearDb();
});
afterAll(stopDb);
const api = (method, path, t) =>
  request(app)
    [method]('/api/' + path)
    .set('Authorization', 'Bearer ' + t);
const creds = { name: 'Mira', email: 'mira@example.test', password: 'Example654' };
const browser = (method, path) =>
  request(app)
    [method]('/api/auth/' + path)
    .set('X-TaskFlow', 'browser')
    .set('Origin', 'http://localhost:5173');
test('browser cookie, CSRF header, origin restriction and current session revocation', async () => {
  const response = await browser('post', 'register').send(creds).expect(201);
  expect(response.body.data.token).toBeUndefined();
  const cookie = response.headers['set-cookie'][0];
  expect(cookie).toMatch(/HttpOnly.*SameSite=Lax/);
  const pair = cookie.split(';')[0];
  await browser('get', 'me').set('Cookie', pair).expect(200);
  await request(app).post('/api/auth/logout').set('Cookie', pair).expect(401);
  await browser('post', 'logout').set('Cookie', pair).set('Origin', 'https://evil.example').expect(403);
  await browser('post', 'logout').set('Cookie', pair).expect(200);
  await browser('get', 'me').set('Cookie', pair).expect(401);
});
test('changes require a password, invalidate all sessions and reject stale logins', async () => {
  const { token } = await registerUser(app, creds);
  const other = (await request(app).post('/api/auth/login').send(creds)).body.data.token;
  await api('post', 'auth/password', token)
    .send({ currentPassword: 'wrong', password: 'NewExample55' })
    .expect(403);
  await api('post', 'auth/password', token)
    .send({ currentPassword: creds.password, password: 'NewExample55' })
    .expect(200);
  for (const t of [token, other]) await api('get', 'auth/me', t).expect(401);
  await request(app).post('/api/auth/login').send(creds).expect(401);
  const login = await request(app)
    .post('/api/auth/login')
    .send({ ...creds, password: 'NewExample55' })
    .expect(200);
  await api('post', 'auth/logout-all', login.body.data.token).expect(200);
  await api('get', 'auth/me', login.body.data.token).expect(401);
});
test('reset and verification links are hashed, single-use and expire', async () => {
  const { token } = await registerUser(app, creds);
  const send = () => api('post', 'auth/verification', token).expect(200);
  await send();
  const code = () => outbox.at(-1).text.split('#token=')[1];
  const verify = () => browser('post', 'verify').send({ token: code() });
  await User.updateOne({}, { $set: { 'verify.until': new Date(0) } });
  await verify().expect(400);
  await send();
  await verify().expect(200);
  await verify().expect(400);
  const unknown = await browser('post', 'forgot').send({ email: 'unknown@example.test' }).expect(202);
  const known = await browser('post', 'forgot').send({ email: creds.email }).expect(202);
  expect(known.body).toEqual(unknown.body);
  for (let i = 0; i < 100 && outbox.length < 3; i++) await new Promise((r) => setTimeout(r, 20));
  expect(outbox).toHaveLength(3);
  const u = await User.findOne().select('+reset').lean();
  expect(u.reset.digest).not.toEqual(code());
  expect(u.emailVerified).toBe(true);
  const reset = () => browser('post', 'reset').send({ token: code(), password: 'MyNewPass123' });
  await reset().expect(200);
  await reset().expect(400);
  await api('get', 'auth/me', token).expect(401);
  await browser('post', 'login')
    .send({ ...creds, password: 'MyNewPass123' })
    .expect(200);
});
test('isolates calendar, ownership, export, profile, preference and deletion', async () => {
  const a = await registerUser(app, creds),
    b = await registerUser(app);
  await api('patch', 'auth/profile', a.token).send({ emailVerified: true }).expect(400);
  const updated = await api('patch', 'auth/profile', a.token)
    .send({ name: 'Morgan', preferences: { theme: 'dark' } })
    .expect(200);
  expect(updated.body.data.user.name).toBe('Morgan');
  const me = await api('get', 'auth/me', b.token);
  expect(me.body.data.user.preferences.theme).toBe('system');
  const fields = { title: 'Private task', deadline: '2026-12-15T00:00:00.000Z' };
  await api('post', 'tasks', a.token).send(fields).expect(201);
  const injected = await api('post', 'tasks', a.token).send({ ...fields, user: b.user.id });
  expect(injected.status).toBe(400);
  expect(await Task.countDocuments({ user: b.user.id })).toBe(0);
  const secret = (
    await api('post', 'tasks', b.token)
      .send({ ...fields, title: 'Other account only', category: 'Confidential' })
      .expect(201)
  ).body.data;
  for (const method of ['get', 'patch', 'delete']) {
    const call = api(method, 'tasks/' + secret.id, a.token);
    if (method === 'patch') call.send({ title: 'Changed' });
    await call.expect(404);
  }
  expect((await api('get', 'tasks?search=Confidential', a.token)).body.data).toEqual([]);
  expect(JSON.stringify((await api('get', 'dashboard/stats', a.token)).body)).not.toContain('Confidential');
  expect((await api('get', 'tasks/categories', a.token)).body.data).not.toContain('Confidential');
  const range = 'tasks?from=2026-12-01T00:00:00.000Z&before=2027-01-01T00:00:00.000Z';
  expect((await api('get', range, a.token)).body.data.length).toBeGreaterThan(0);
  expect((await api('get', range, b.token)).body.data.map((t) => t.id)).toEqual([secret.id]);
  expect((await api('get', 'tasks?before=2026-12-15T00:00:00.000Z', a.token)).body.data).toEqual([]);
  const exported = (await api('get', 'auth/export', a.token)).body.data;
  expect(exported.tasks[0].title).toBe(fields.title);
  for (const k of ['password', 'sessions', 'reset', 'verify']) expect(exported.user[k]).toBeUndefined();
  expect((await api('get', 'auth/export', b.token)).body.data.tasks.map((t) => t.id)).toEqual([secret.id]);
  await api('delete', 'auth/account', a.token)
    .send({ confirmation: 'DELETE', currentPassword: 'incorrect' })
    .expect(403);
  await api('delete', 'auth/account', a.token)
    .send({ confirmation: 'DELETE', currentPassword: creds.password })
    .expect(200);
  expect(await Task.countDocuments({ user: a.user.id })).toBe(0);
  expect(await Task.countDocuments({ user: b.user.id })).toBe(1);
  await api('get', 'auth/me', a.token).expect(401);
  await api('get', 'auth/me', b.token).expect(200);
});
test('health and ready use no-store and request IDs, malformed JSON never echoes input', async () => {
  const response = await request(app).get('/api/ready').expect(200);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.headers['x-request-id']).toBeTruthy();
  const bad = await browser('post', 'login')
    .set('Content-Type', 'application/json')
    .send('{"password":"sensitive"')
    .expect(400);
  expect(bad.text).not.toContain('sensitive');
});

test('external AI is denied by default before contacting any provider', async () => {
  const { token } = await registerUser(app, creds);
  const { resetEnvCache } = require('../../src/config/env');
  try {
    process.env.AI_PROVIDER = 'anthropic';
    process.env.ANTHROPIC_API_KEY = 'test-placeholder';
    resetEnvCache();
    await api('post', 'ai/description', token).send({ title: 'Private work' }).expect(403);
  } finally {
    process.env.AI_PROVIDER = 'mock';
    delete process.env.ANTHROPIC_API_KEY;
    resetEnvCache();
  }
});
