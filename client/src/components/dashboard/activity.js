import { toDateInputValue } from '../../utils/format';
export function activity(tasks, days, now = new Date()) {
  const buckets = new Map();
  for (let offset = days - 1; offset >= 0; offset--) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    buckets.set(toDateInputValue(date), { date, created: 0, done: 0 });
  }
  for (const task of tasks) {
    const start = buckets.get(toDateInputValue(task.createdAt));
    const end = buckets.get(toDateInputValue(task.completedAt));
    if (start) start.created++;
    if (end && task.status === 'completed') end.done++;
  }
  return [...buckets.values()];
}
