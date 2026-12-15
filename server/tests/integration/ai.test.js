const request = require('supertest');
const { createApp } = require('../../src/app');
const Task = require('../../src/models/Task');
const ai = require('../../src/services/ai');
const ApiError = require('../../src/utils/ApiError');
const { startDb, clearDb, stopDb } = require('../helpers/db');
const { registerUser } = require('../helpers/auth');

const app = createApp();

beforeAll(startDb);
afterEach(async () => {
  ai.setProvider(undefined);
  await clearDb();
});
afterAll(stopDb);

const auth = (token) => ({ Authorization: `Bearer ${token}` });

describe('AI endpoints (mock provider)', () => {
  let token;
  beforeEach(async () => {
    ({ token } = await registerUser(app));
  });

  test('status reports mock mode', async () => {
    const res = await request(app).get('/api/ai/status').set(auth(token));
    expect(res.body.data).toEqual({ provider: 'mock', model: 'mock-rule-based-v1', mock: true });
  });

  test('generates a description without saving anything', async () => {
    const res = await request(app).post('/api/ai/description').set(auth(token)).send({ title: 'Prepare investor pitch' });
    expect(res.status).toBe(200);
    expect(res.body.data.description).toContain('Prepare investor pitch');
    expect(res.body.data.mock).toBe(true);
    expect(await Task.countDocuments()).toBe(0);
  });

  test('generates the requested number of subtasks without saving anything', async () => {
    const res = await request(app).post('/api/ai/subtasks').set(auth(token)).send({ title: 'Launch marketing campaign', count: 6 });
    expect(res.status).toBe(200);
    expect(res.body.data.subtasks).toHaveLength(6);
    expect(await Task.countDocuments()).toBe(0);
  });

  test('regenerate (different variant) returns a different suggestion', async () => {
    const a = await request(app).post('/api/ai/subtasks').set(auth(token)).send({ title: 'Study for exam', count: 4, variant: 0 });
    const b = await request(app).post('/api/ai/subtasks').set(auth(token)).send({ title: 'Study for exam', count: 4, variant: 1 });
    expect(a.body.data.subtasks).not.toEqual(b.body.data.subtasks);
  });

  test('validates input', async () => {
    const res = await request(app).post('/api/ai/description').set(auth(token)).send({ title: 'ab' });
    expect(res.status).toBe(400);
    const tooMany = await request(app).post('/api/ai/subtasks').set(auth(token)).send({ title: 'abc', count: 50 });
    expect(tooMany.status).toBe(400);
  });

  test('accepted suggestions are saved only when the user creates the task', async () => {
    const gen = await request(app).post('/api/ai/subtasks').set(auth(token)).send({ title: 'Organize team event', count: 3 });
    const create = await request(app)
      .post('/api/tasks')
      .set(auth(token))
      .send({ title: 'Organize team event', subtasks: gen.body.data.subtasks.map((title) => ({ title })), aiGenerated: true });
    expect(create.status).toBe(201);
    expect(create.body.data.aiGenerated).toBe(true);
    expect(create.body.data.subtasks).toHaveLength(3);
  });

  test('provider failures return a clean error the client can retry', async () => {
    ai.setProvider({
      name: 'broken',
      model: 'x',
      isMock: false,
      generateDescription: async () => {
        throw ApiError.serviceUnavailable('Could not reach the AI provider. Please retry.', 'AI_UNAVAILABLE');
      },
    });
    const res = await request(app).post('/api/ai/description').set(auth(token)).send({ title: 'Something' });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('AI_UNAVAILABLE');
  });
});
