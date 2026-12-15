const request = require('supertest');
const { createApp } = require('../../src/app');
const { startDb, clearDb, stopDb } = require('../helpers/db');
const { registerUser } = require('../helpers/auth');

const app = createApp();

beforeAll(startDb);
afterEach(clearDb);
afterAll(stopDb);

const auth = (token) => ({ Authorization: `Bearer ${token}` });

describe('GET /api/dashboard/stats', () => {
  test('returns zeros for a new user', async () => {
    const { token } = await registerUser(app);
    const res = await request(app).get('/api/dashboard/stats').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      total: 0,
      completed: 0,
      pending: 0,
      inProgress: 0,
      overdue: 0,
      completionRate: 0,
      upcomingDeadlines: [],
    });
  });

  test('computes statistics from the database', async () => {
    const { token } = await registerUser(app);
    const day = 86400000;
    const now = Date.now();
    const tasks = [
      { title: 'A', status: 'completed', category: 'Work' },
      { title: 'B', status: 'completed', category: 'Work', priority: 'high' },
      { title: 'C', status: 'in_progress', deadline: new Date(now + 2 * day).toISOString(), priority: 'high' },
      { title: 'D', status: 'todo', deadline: new Date(now - day).toISOString(), aiGenerated: true },
      { title: 'E', status: 'todo', deadline: new Date(now + 20 * day).toISOString(), priority: 'low' },
      // completed task with a past deadline is not overdue
      { title: 'F', status: 'completed', deadline: new Date(now - 5 * day).toISOString() },
    ];
    for (const t of tasks) {
      // eslint-disable-next-line no-await-in-loop
      await request(app).post('/api/tasks').set(auth(token)).send(t);
    }

    const { body } = await request(app).get('/api/dashboard/stats').set(auth(token));
    const s = body.data;
    expect(s.total).toBe(6);
    expect(s.completed).toBe(3);
    expect(s.inProgress).toBe(1);
    expect(s.todo).toBe(2);
    expect(s.pending).toBe(3);
    expect(s.overdue).toBe(1);
    expect(s.dueThisWeek).toBe(1);
    expect(s.aiGenerated).toBe(1);
    expect(s.completionRate).toBe(50);
    expect(s.statusBreakdown).toEqual({ todo: 2, in_progress: 1, completed: 3 });
    expect(s.openByPriority).toEqual({ low: 1, medium: 1, high: 1 });
    expect(s.upcomingDeadlines.map((t) => t.title)).toEqual(['C', 'E']);
    expect(s.overdueTasks.map((t) => t.title)).toEqual(['D']);
    expect(s.categories[0]).toEqual({ name: 'General', total: 4, completed: 1 });
  });
});
