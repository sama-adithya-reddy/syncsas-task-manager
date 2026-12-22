import { Link } from 'react-router-dom';
import { Calendar } from 'lucide-react';
import { PriorityBadge } from '../ui/Badge';
import { formatDate, relativeDeadline, isOverdue } from '../../utils/format';

export default function DeadlineList({ tasks, emptyText }) {
  if (!tasks.length) return <p className="py-6 text-center text-sm text-slate-500">{emptyText}</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {tasks.map((t) => (
        <li key={t.id} className="insight-row">
          <Link
            to={`/tasks?task=${t.id}`}
            className="flex items-center justify-between gap-3 rounded-lg px-1 py-3 hover:bg-slate-50"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-800">{t.title}</p>
              <p
                className={`mt-1 flex items-center gap-1 text-xs ${isOverdue(t) ? 'text-red-600' : 'text-slate-500'}`}
                title={formatDate(t.deadline)}
              >
                <Calendar size={14} className="shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {t.status === 'completed' ? 'Completed' : relativeDeadline(t.deadline) || 'No deadline'} ·{' '}
                  {t.category}
                </span>
              </p>
            </div>
            <PriorityBadge priority={t.priority} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
