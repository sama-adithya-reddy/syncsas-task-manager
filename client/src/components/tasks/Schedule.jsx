import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { toDateInputValue as day, formatDate, isOverdue } from '../../utils/format';
import Button from '../ui/Button';

export default function Schedule({ tasks, create, renderItem }) {
  const [selected, pick] = useState(() => new Date());
  const year = selected.getFullYear(),
    month = selected.getMonth();
  const first = new Date(year, month, 1);
  const count = new Date(year, month + 1, 0).getDate();
  const byDate = new Map();
  for (const task of tasks) {
    const key = day(task.deadline);
    if (!byDate.has(key)) byDate.set(key, []);
    byDate.get(key).push(task);
  }
  const items = byDate.get(day(selected)) || [];
  return (
    <>
      <section className="card p-2 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-1">
          <h2 className="mr-auto font-semibold">{formatDate(selected, { month: 'long', year: 'numeric' })}</h2>
          <Button variant="secondary" size="sm" onClick={() => pick(new Date())}>
            Today
          </Button>
          {[-1, 1].map((n) => (
            <button
              key={n}
              className="rounded-lg p-2 hover:bg-slate-100"
              aria-label={n === 1 ? 'Next month' : 'Previous month'}
              onClick={() => pick(new Date(year, month + n, 1))}
            >
              {n === 1 ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 text-xs">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((s) => (
            <span key={s} className="p-1 text-center text-slate-500">
              {s}
            </span>
          ))}
          {Array.from({ length: count }, (_, index) => {
            const date = new Date(year, month, index + 1);
            const list = byDate.get(day(date)) || [];
            const active = day(selected) === day(date);
            return (
              <button
                key={day(date)}
                style={index === 0 ? { gridColumnStart: first.getDay() + 1 } : undefined}
                aria-label={formatDate(date) + ', ' + list.length + ' tasks'}
                aria-pressed={active}
                onClick={() => pick(date)}
                className={
                  'flex min-h-14 flex-col items-center gap-1 rounded-lg border py-1 transition-colors hover:border-brand-500 sm:min-h-24 sm:items-start sm:p-2 ' +
                  (active ? 'border-brand-500 bg-brand-50' : 'border-slate-100')
                }
              >
                <span
                  className={
                    'grid size-6 place-items-center rounded-full ' +
                    (day(date) === day(new Date()) ? 'bg-brand-600 text-white' : '')
                  }
                >
                  {index + 1}
                </span>
                <span className="flex w-full justify-center gap-1 sm:flex-col">
                  {list.slice(0, 2).map((t) => (
                    <span
                      key={t.id}
                      className={
                        'size-1.5 truncate rounded-full text-left sm:h-auto sm:w-full sm:rounded sm:px-1 sm:py-0.5 ' +
                        {
                          high: 'bg-rose-500 sm:bg-rose-100 sm:text-rose-900',
                          medium: 'bg-amber-500 sm:bg-amber-100 sm:text-amber-900',
                          low: 'bg-blue-500 sm:bg-blue-100 sm:text-blue-900',
                        }[t.priority]
                      }
                    >
                      <span className="hidden sm:inline">
                        {isOverdue(t) ? '! ' : ''}
                        {t.title}
                      </span>
                    </span>
                  ))}
                </span>
                {list.length > 2 && <span>+{list.length - 2}</span>}
              </button>
            );
          })}
        </div>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{formatDate(selected)}</h2>
        <Button variant="secondary" onClick={() => create(day(selected))}>
          <Plus size={16} /> Add for this day
        </Button>
      </div>
      {items.length ? (
        <ul className="space-y-3">{items.map((task) => renderItem(task))}</ul>
      ) : (
        <p className="text-sm text-slate-500">Nothing due this day.</p>
      )}
    </>
  );
}
