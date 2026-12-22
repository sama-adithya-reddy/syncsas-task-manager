import { expect, test } from 'vitest';
import { activity } from './activity';

test('buckets current tasks by local day across a year boundary', () => {
  const now = new Date(2026, 0, 1, 16);
  const yesterday = new Date(2025, 11, 31, 23, 59).toISOString();
  const result = activity(
    [
      { createdAt: yesterday, completedAt: now, status: 'completed' },
      { createdAt: yesterday, completedAt: yesterday, status: 'todo' },
      { createdAt: '2020-02-12', completedAt: null, status: 'in_progress' },
    ],
    2,
    now,
  );
  expect(result).toMatchObject([
    { created: 2, done: 0 },
    { created: 0, done: 1 },
  ]);
});

test('empty periods have no invented activity', () => {
  const rows = activity([], 14);
  expect(rows).toHaveLength(14);
  expect(rows.every((row) => !row.done && !row.created)).toBe(true);
});
