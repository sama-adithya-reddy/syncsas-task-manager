const { registerSchema } = require('../../src/validators/auth.validators');
const { createTaskSchema, updateTaskSchema, listTasksQuerySchema } = require('../../src/validators/task.validators');
const escapeRegex = require('../../src/utils/escapeRegex');

describe('auth validators', () => {
  test('normalises email and requires a strong-enough password', () => {
    const ok = registerSchema.safeParse({ name: ' Ada ', email: ' ADA@Example.com ', password: 'abc12345' });
    expect(ok.success).toBe(true);
    expect(ok.data).toMatchObject({ name: 'Ada', email: 'ada@example.com' });

    expect(registerSchema.safeParse({ name: 'Ada', email: 'a@b.co', password: 'short1' }).success).toBe(false);
    expect(registerSchema.safeParse({ name: 'Ada', email: 'a@b.co', password: 'nonumbers' }).success).toBe(false);
    expect(registerSchema.safeParse({ name: 'Ada', email: 'not-an-email', password: 'abc12345' }).success).toBe(false);
    // bcrypt ignores bytes after 72, so longer passwords are rejected
    expect(registerSchema.safeParse({ name: 'Ada', email: 'a@b.co', password: `a1${'x'.repeat(70)}` }).success).toBe(true);
    expect(registerSchema.safeParse({ name: 'Ada', email: 'a@b.co', password: `a1${'x'.repeat(71)}` }).success).toBe(false);
    expect(registerSchema.safeParse({ name: 'Ada', email: 'a@b.co', password: `a1${'é'.repeat(36)}` }).success).toBe(false);
  });
});

describe('task validators', () => {
  test('rejects a client-supplied user field', () => {
    const res = createTaskSchema.safeParse({ title: 'T', user: '507f1f77bcf86cd799439011' });
    expect(res.success).toBe(false);
  });

  test('parses deadlines and allows clearing them', () => {
    expect(createTaskSchema.parse({ title: 'T', deadline: '2030-01-01' }).deadline).toBeInstanceOf(Date);
    expect(updateTaskSchema.parse({ deadline: null }).deadline).toBeNull();
    expect(createTaskSchema.safeParse({ title: 'T', deadline: 'not a date' }).success).toBe(false);
  });

  test('rejects an empty update', () => {
    expect(updateTaskSchema.safeParse({}).success).toBe(false);
  });

  test('list query has defaults and validates enums', () => {
    expect(listTasksQuerySchema.parse({})).toMatchObject({ page: 1, limit: 10, sortBy: 'createdAt', order: 'desc' });
    expect(listTasksQuerySchema.parse({ status: 'todo,completed' }).status).toEqual(['todo', 'completed']);
    expect(listTasksQuerySchema.safeParse({ status: 'done' }).success).toBe(false);
    expect(listTasksQuerySchema.safeParse({ limit: '500' }).success).toBe(false);
  });
});

describe('escapeRegex', () => {
  test('escapes regex metacharacters', () => {
    const re = new RegExp(escapeRegex('a.b*(c)'));
    expect(re.test('a.b*(c)')).toBe(true);
    expect(re.test('axbbbc')).toBe(false);
  });
});
