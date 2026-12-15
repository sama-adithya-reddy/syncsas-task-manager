const DAY = 24 * 60 * 60 * 1000;

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function formatDate(value, opts = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!value) return '';
  return new Date(value).toLocaleDateString(undefined, opts);
}

/** "Today", "Tomorrow", "In 3 days", "2 days overdue", or a date. */
export function relativeDeadline(value, now = new Date()) {
  if (!value) return '';
  const diffDays = Math.round((startOfDay(new Date(value)) - startOfDay(now)) / DAY);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';
  if (diffDays > 1 && diffDays <= 7) return `In ${diffDays} days`;
  if (diffDays < -1 && diffDays >= -30) return `${-diffDays} days ago`;
  return formatDate(value);
}

export function isOverdue(task, now = new Date()) {
  return Boolean(task.deadline) && task.status !== 'completed' && new Date(task.deadline) < now;
}

/** ISO deadline -> value for <input type="date"> in local time. */
export function toDateInputValue(value) {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** <input type="date"> value -> ISO string at the end of that local day (or null). */
export function fromDateInputValue(value) {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59).toISOString();
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}
