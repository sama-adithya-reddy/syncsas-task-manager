import { activity } from './activity';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Folder } from 'lucide-react';
import { formatDate, toDateInputValue } from '../../utils/format';
import DeadlineList from './DeadlineList';
import './insights.css';

export function ActivityChart({ tasks }) {
  const [days, setDays] = useState(7);
  const rows = activity(tasks, days);
  const peak = Math.max(1, ...rows.map((r) => Math.max(r.created, r.done)));
  return (
    <section className="card min-w-0 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900">Task activity</h2>
        <select
          aria-label="Activity period"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-700"
        >
          {[7, 14].map((d) => (
            <option key={d} value={d}>
              Last {d} days
            </option>
          ))}
        </select>
      </div>
      <div className="mt-2 flex gap-4 text-xs text-slate-600">
        <span>
          <i className="mr-2 inline-block size-2 rounded-sm bg-brand-600" />
          Created
        </span>
        <span>
          <i className="mr-2 inline-block size-2 rounded-sm bg-emerald-600" />
          Completed
        </span>
      </div>
      <ol className="mt-5 flex h-36 border-b border-slate-200 bg-[linear-gradient(to_bottom,var(--color-slate-100)_1px,transparent_1px)] bg-[size:100%_25%]">
        {rows.map(({ date, created, done }, i) => {
          const summary = `${formatDate(date)} · ${created} created, ${done} completed`;
          return (
            <li
              key={date.getTime()}
              className="group relative flex flex-1 items-end justify-center gap-[5%] rounded-t-md hover:bg-slate-50 focus:bg-slate-50"
              tabIndex={0}
              aria-label={summary}
            >
              {[created, done].map((n, j) => (
                <span
                  key={j}
                  className={`insight-bar relative w-[34%] max-w-6 rounded-t-sm ${j ? 'bg-emerald-600' : 'bg-brand-600'}`}
                  style={{ height: (80 * n) / peak + '%', animationDelay: i * 16 + 'ms' }}
                  aria-hidden="true"
                >
                  {n > 0 && days === 7 && (
                    <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-medium text-slate-700">
                      {n}
                    </span>
                  )}
                </span>
              ))}
              <span aria-hidden="true" className="absolute -bottom-6 text-xs text-slate-500">
                {formatDate(date, days === 7 ? { weekday: 'short' } : { day: 'numeric' })}
              </span>
              <span
                aria-hidden="true"
                className={`absolute top-0 z-10 hidden w-36 rounded-lg bg-slate-900 p-2 text-xs text-white group-hover:block group-focus:block ${i < days / 2 ? 'left-0' : 'right-0'}`}
              >
                {summary}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-10 text-xs text-slate-500">Based on existing tasks and their latest completion dates.</p>
    </section>
  );
}

export function FocusList({ tasks }) {
  const [filter, setFilter] = useState('Today');
  const [today] = useState(() => toDateInputValue(new Date()));
  const open = tasks.filter((t) => t.status !== 'completed');
  const groups = {
    Today: open.filter((t) => toDateInputValue(t.deadline) === today),
    'High priority': open.filter((t) => t.priority === 'high'),
    Recent: [...tasks].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)),
  };
  return (
    <section className="card min-w-0 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-slate-900">Focus list</h2>
        <div className="flex flex-wrap rounded-lg bg-slate-100 p-1">
          {Object.keys(groups).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className="rounded-md px-2 py-2 text-xs font-medium text-slate-600 transition-colors aria-pressed:bg-white aria-pressed:text-brand-700 aria-pressed:shadow-sm"
            >
              {key}
            </button>
          ))}
        </div>
      </div>
      <DeadlineList
        tasks={groups[filter].slice(0, 5)}
        emptyText={filter === 'Today' ? 'No open tasks due today.' : 'No tasks in this group.'}
      />
    </section>
  );
}

export function Categories({ tasks }) {
  const counts = new Map();
  for (const task of tasks) {
    const row = counts.get(task.category) || { total: 0, done: 0 };
    row.total++;
    if (task.status === 'completed') row.done++;
    counts.set(task.category, row);
  }
  return (
    <section className="card min-w-0 p-5">
      <h2 className="mb-3 font-semibold text-slate-900">Completion by category</h2>
      <ul className="divide-y divide-slate-100">
        {[...counts]
          .sort((a, b) => b[1].total - a[1].total)
          .map(([name, { done, total }]) => (
            <li key={name}>
              <Link
                to={`/tasks?category=${encodeURIComponent(name)}`}
                className="block rounded-lg p-2 hover:bg-slate-50"
              >
                <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <Folder size={16} className="shrink-0 text-brand-600" />
                  <span className="truncate">{name}</span>
                  <span className="ml-auto text-xs tabular-nums text-slate-500">
                    {done}/{total}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="insight-progress h-full rounded-full bg-brand-600"
                    style={{ width: (100 * done) / total + '%' }}
                  />
                </div>
              </Link>
            </li>
          ))}
      </ul>
    </section>
  );
}
