const request = require('supertest');
const { createApp } = require('../../src/app');
const Task = require('../../src/models/Task');
const { startDb, clearDb, stopDb } = require('../helpers/db');
const { registerUser } = require('../helpers/auth');

const app = createApp();

beforeAll(startDb);
afterEach(clearDb);
afterAll(stopDb);

const auth = (token) => ({ Authorization: `Bearer ${token}` });

async function createTask(token, body) {
  const res = await request(app).post('/api/tasks').set(auth(token)).send(body);
  if (res.status !== 201) throw new Error(`create failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data;
}

describe('task CRUD', () => {
  test('creates, reads, updates and deletes a task', async () => {
    const { token, user } = await registerUser(app);

    const created = await createTask(token, {
      title: 'Write report',
      description: 'Quarterly numbers',
      priority: 'high',
      category: 'Work',
      deadline: '2030-05-01T12:00:00.000Z',
      subtasks: [{ title: 'Collect data' }],
    });
    expect(created).toMatchObject({
      title: 'Write report',
      status: 'todo',
      priority: 'high',
      category: 'Work',
      user: user.id,
      aiGenerated: false,
      completedAt: null,
    });
    expect(created.subtasks[0]).toMatchObject({ title: 'Collect data', completed: false, id: expect.any(String) });

    const fetched = await request(app).get(`/api/tasks/${created.id}`).set(auth(token));
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.title).toBe('Write report');

    const updated = await request(app)
      .patch(`/api/tasks/${created.id}`)
      .set(auth(token))
      .send({ title: 'Write Q3 report', status: 'in_progress', subtasks: [{ id: created.subtasks[0].id, title: 'Collect data', completed: true }] });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ title: 'Write Q3 report', status: 'in_progress' });
    expect(updated.body.data.subtasks[0]).toMatchObject({ id: created.subtasks[0].id, completed: true });

    const del = await request(app).delete(`/api/tasks/${created.id}`).set(auth(token));
    expect(del.status).toBe(200);
    const after = await request(app).get(`/api/tasks/${created.id}`).set(auth(token));
    expect(after.status).toBe(404);
  });

  test('sets completedAt when completed and clears it when reopened', async () => {
    const { token } = await registerUser(app);
    const task = await createTask(token, { title: 'Ship it' });

    const done = await request(app).patch(`/api/tasks/${task.id}`).set(auth(token)).send({ status: 'completed' });
    expect(done.body.data.completedAt).toEqual(expect.any(String));

    const reopened = await request(app).patch(`/api/tasks/${task.id}`).set(auth(token)).send({ status: 'todo' });
    expect(reopened.body.data.completedAt).toBeNull();
  });

  test('can clear a deadline', async () => {
    const { token } = await registerUser(app);
    const task = await createTask(token, { title: 'x', deadline: '2030-01-01' });
    const res = await request(app).patch(`/api/tasks/${task.id}`).set(auth(token)).send({ deadline: null });
    expect(res.body.data.deadline).toBeNull();
  });

  test('validates input', async () => {
    const { token } = await registerUser(app);
    const noTitle = await request(app).post('/api/tasks').set(auth(token)).send({ title: '  ' });
    expect(noTitle.status).toBe(400);
    const badStatus = await request(app).post('/api/tasks').set(auth(token)).send({ title: 'x', status: 'done' });
    expect(badStatus.status).toBe(400);
    const tooLong = await request(app).post('/api/tasks').set(auth(token)).send({ title: 'x'.repeat(201) });
    expect(tooLong.status).toBe(400);
  });

  test('requires authentication for every task route', async () => {
    const id = '507f1f77bcf86cd799439011';
    const responses = await Promise.all([
      request(app).get('/api/tasks'),
      request(app).post('/api/tasks').send({ title: 'x' }),
      request(app).get(`/api/tasks/${id}`),
      request(app).patch(`/api/tasks/${id}`).send({ title: 'y' }),
      request(app).delete(`/api/tasks/${id}`),
      request(app).get('/api/dashboard/stats'),
      request(app).post('/api/ai/description').send({ title: 'abc' }),
    ]);
    responses.forEach((res) => expect(res.status).toBe(401));
  });
});

describe('ownership isolation', () => {
  let alice;
  let bob;
  let aliceTask;

  beforeEach(async () => {
    alice = await registerUser(app, { name: 'Alice' });
    bob = await registerUser(app, { name: 'Bob' });
    aliceTask = await createTask(alice.token, { title: 'Alice secret plan', category: 'Private' });
  });

  test("another user cannot read, update or delete someone else's task (404)", async () => {
    const read = await request(app).get(`/api/tasks/${aliceTask.id}`).set(auth(bob.token));
    const update = await request(app).patch(`/api/tasks/${aliceTask.id}`).set(auth(bob.token)).send({ title: 'pwned' });
    const del = await request(app).delete(`/api/tasks/${aliceTask.id}`).set(auth(bob.token));

    expect(read.status).toBe(404);
    expect(update.status).toBe(404);
    expect(del.status).toBe(404);

    const stillThere = await Task.findById(aliceTask.id);
    expect(stillThere.title).toBe('Alice secret plan');
  });

  test("lists, search, categories and stats never include another user's tasks", async () => {
    const list = await request(app).get('/api/tasks?search=secret').set(auth(bob.token));
    expect(list.body.data).toHaveLength(0);
    expect(list.body.meta.pagination.total).toBe(0);

    const cats = await request(app).get('/api/tasks/categories').set(auth(bob.token));
    expect(cats.body.data).toEqual([]);

    const stats = await request(app).get('/api/dashboard/stats').set(auth(bob.token));
    expect(stats.body.data.total).toBe(0);
  });

  test('a client-supplied user id is rejected and cannot reassign ownership', async () => {
    const create = await request(app).post('/api/tasks').set(auth(bob.token)).send({ title: 'x', user: alice.user.id });
    expect(create.status).toBe(400);

    const update = await request(app).patch(`/api/tasks/${aliceTask.id}`).set(auth(alice.token)).send({ user: bob.user.id });
    expect(update.status).toBe(400);
    const doc = await Task.findById(aliceTask.id);
    expect(doc.user.toString()).toBe(alice.user.id);
  });

  test('malformed and unknown ids return 404', async () => {
    const malformed = await request(app).get('/api/tasks/not-an-id').set(auth(alice.token));
    const unknown = await request(app).get('/api/tasks/507f1f77bcf86cd799439011').set(auth(alice.token));
    expect(malformed.status).toBe(404);
    expect(unknown.status).toBe(404);
  });
});

describe('search, filter, sort and pagination', () => {
  let token;

  beforeEach(async () => {
    ({ token } = await registerUser(app));
    const now = Date.now();
    const day = 86400000;
    await createTask(token, { title: 'Design landing page', category: 'Design', priority: 'high', status: 'in_progress', deadline: new Date(now + 3 * day).toISOString() });
    await createTask(token, { title: 'Fix login bug', category: 'Engineering', priority: 'high', deadline: new Date(now - 2 * day).toISOString() });
    await createTask(token, { title: 'Write blog post', category: 'Marketing', priority: 'low', description: 'About the new landing page' });
    await createTask(token, { title: 'Refactor API', category: 'Engineering', priority: 'medium', status: 'completed', deadline: new Date(now - day).toISOString() });
    await createTask(token, { title: 'Plan sprint (Q3)', category: 'engineering', priority: 'medium', deadline: new Date(now + 10 * day).toISOString() });
  });

  const list = (qs) => request(app).get(`/api/tasks${qs}`).set(auth(token));

  test('searches title and description case-insensitively', async () => {
    const res = await list('?search=LANDING');
    expect(res.body.data.map((t) => t.title).sort()).toEqual(['Design landing page', 'Write blog post']);
  });

  test('treats regex characters in search literally', async () => {
    const res = await list(`?search=${encodeURIComponent('(Q3)')}`);
    expect(res.body.data.map((t) => t.title)).toEqual(['Plan sprint (Q3)']);
    const star = await list(`?search=${encodeURIComponent('.*')}`);
    expect(star.body.data).toHaveLength(0);
  });

  test('filters by status, priority and category', async () => {
    expect((await list('?status=completed')).body.data.map((t) => t.title)).toEqual(['Refactor API']);
    expect((await list('?status=todo,in_progress')).body.data).toHaveLength(4);
    expect((await list('?priority=high')).body.data).toHaveLength(2);
    // Category match is case-insensitive and exact.
    expect((await list('?category=Engineering')).body.data).toHaveLength(3);
    expect((await list('?category=Engineering&priority=medium&status=todo')).body.data.map((t) => t.title)).toEqual(['Plan sprint (Q3)']);
  });

  test('filters overdue tasks (past deadline, not completed)', async () => {
    const res = await list('?overdue=true');
    expect(res.body.data.map((t) => t.title)).toEqual(['Fix login bug']);
  });

  test('sorts by deadline ascending with undated tasks last', async () => {
    const res = await list('?sortBy=deadline&order=asc');
    expect(res.body.data.map((t) => t.title)).toEqual([
      'Fix login bug',
      'Refactor API',
      'Design landing page',
      'Plan sprint (Q3)',
      'Write blog post',
    ]);
  });

  test('sorts by deadline descending with undated tasks still last', async () => {
    const res = await list('?sortBy=deadline&order=desc');
    expect(res.body.data.map((t) => t.title).at(-1)).toBe('Write blog post');
    expect(res.body.data[0].title).toBe('Plan sprint (Q3)');
  });

  test('sorts by creation date', async () => {
    const newest = await list('?sortBy=createdAt&order=desc');
    expect(newest.body.data[0].title).toBe('Plan sprint (Q3)');
    const oldest = await list('?sortBy=createdAt&order=asc');
    expect(oldest.body.data[0].title).toBe('Design landing page');
  });

  test('sorts by priority', async () => {
    const res = await list('?sortBy=priority&order=desc');
    expect(res.body.data.slice(0, 2).every((t) => t.priority === 'high')).toBe(true);
    expect(res.body.data.at(-1).priority).toBe('low');
  });

  test('paginates with metadata', async () => {
    const p1 = await list('?limit=2&page=1&sortBy=createdAt&order=asc');
    expect(p1.body.data).toHaveLength(2);
    expect(p1.body.meta.pagination).toEqual({ page: 1, limit: 2, total: 5, totalPages: 3, hasNextPage: true, hasPrevPage: false });

    const p3 = await list('?limit=2&page=3&sortBy=createdAt&order=asc');
    expect(p3.body.data).toHaveLength(1);
    expect(p3.body.meta.pagination.hasNextPage).toBe(false);

    const ids = new Set([...p1.body.data, ...(await list('?limit=2&page=2&sortBy=createdAt&order=asc')).body.data, ...p3.body.data].map((t) => t.id));
    expect(ids.size).toBe(5);
  });

  test('ignores or rejects operator injection in query strings', async () => {
    const injected = await list('?search[$ne]=x&category[$regex]=.*');
    // Express 5's simple query parser keeps these as literal keys; they never reach Mongo as operators.
    expect([200, 400]).toContain(injected.status);
    if (injected.status === 200) expect(injected.body.meta.pagination.total).toBe(5);
    const arr = await list('?category=Design&category=Marketing');
    expect(arr.status).toBe(400);
  });

  test('rejects invalid query parameters', async () => {
    expect((await list('?page=0')).status).toBe(400);
    expect((await list('?sortBy=hack')).status).toBe(400);
    expect((await list('?priority=urgent')).status).toBe(400);
  });

  test('lists distinct categories', async () => {
    const res = await request(app).get('/api/tasks/categories').set(auth(token));
    expect(res.body.data).toEqual(['Design', 'engineering', 'Engineering', 'Marketing']);
  });
});
