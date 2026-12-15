const request = require('supertest');
const { createApp } = require('../../src/app');
const { startDb, stopDb } = require('../helpers/db');
const { resetEnvCache } = require('../../src/config/env');

describe('app-level behaviour', () => {
  const app = createApp();
  beforeAll(startDb);
  afterAll(stopDb);

  test('health check reports database and AI status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'ok', database: 'connected', ai: { provider: 'mock', mock: true } });
  });

  test('sets security headers and hides the framework', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('CORS allows the configured origin only', async () => {
    const allowed = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const denied = await request(app).get('/api/health').set('Origin', 'https://evil.example.com');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('unknown routes return a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, error: { code: 'NOT_FOUND' } });
  });
});

describe('rate limiting', () => {
  test('limits repeated login attempts', async () => {
    process.env.AUTH_RATE_LIMIT_MAX = '3';
    resetEnvCache();
    const limited = createApp();
    const attempt = () => request(limited).post('/api/auth/login').send({ email: 'not-an-email' });
    // Validation failures still count towards the limit; the DB isn't touched.
    await attempt();
    await attempt();
    await attempt();
    const res = await attempt();
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    process.env.AUTH_RATE_LIMIT_MAX = '1000';
    resetEnvCache();
  });
});
