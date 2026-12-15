import { Calendar } from 'lucide-react';
import { PriorityBadge } from '../ui/Badge';
import { formatDate, relativeDeadline } from '../../utils/format';

export default function DeadlineList({ tasks, emptyText, overdue = false }) {
  if (!tasks.length) return <p className="py-6 text-center text-sm text-slate-500">{emptyText}</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {tasks.map((t) => (
        <li key={t.id} className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-800">{t.title}</p>
            <p className={`mt-0.5 flex items-center gap-1 text-xs ${overdue ? 'text-red-600' : 'text-slate-500'}`} title={formatDate(t.deadline)}>
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {relativeDeadline(t.deadline)} · {t.category}
            </p>
          </div>
          <PriorityBadge priority={t.priority} />
        </li>
      ))}
    </ul>
  );
}
