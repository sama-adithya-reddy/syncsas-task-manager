import { useState } from 'react';
import {
  Calendar,
  ChevronDown,
  Circle,
  CircleCheck,
  ListTodo,
  Pencil,
  Sparkles,
  Tag,
  Trash2,
  Timer,
} from 'lucide-react';
import { PriorityBadge } from '../ui/Badge';
import { STATUSES } from '../../utils/constants';
import { formatDate, isOverdue, relativeDeadline } from '../../utils/format';

/**
 * One task row. All changes are reported up (onUpdate/onEdit/onDelete) so the
 * page owns the API calls and list state.
 */
export default function TaskItem({ task, handle, onOpen, onUpdate, onEdit, onDelete, busy = false }) {
  const [expanded, setExpanded] = useState(false);
  const overdue = isOverdue(task);
  const completed = task.status === 'completed';
  const doneSubtasks = task.subtasks.filter((s) => s.completed).length;
  const subtasksId = `subtasks-${task.id}`;

  const toggleComplete = () => onUpdate(task, { status: completed ? 'todo' : 'completed' });
  const toggleSubtask = (sub) =>
    onUpdate(task, {
      subtasks: task.subtasks.map((s) => ({
        id: s.id,
        title: s.title,
        completed: s.id === sub.id ? !s.completed : s.completed,
      })),
    });

  return (
    <li
      data-task-id={task.id}
      className={`tf-item group card p-3 transition-shadow hover:shadow-md ${busy ? 'opacity-90' : ''}`}
      aria-busy={busy || undefined}
    >
      <div className="flex items-start gap-3">
        {handle}
        <button
          type="button"
          onClick={toggleComplete}
          disabled={busy}
          className={`mt-0.5 shrink-0 rounded-full ${completed ? 'text-emerald-500' : 'text-slate-300 hover:text-brand-500'}`}
          aria-label={completed ? `Mark "${task.title}" as not completed` : `Mark "${task.title}" as completed`}
        >
          {completed ? (
            <CircleCheck className="tf-complete h-5.5 w-5.5" aria-hidden="true" />
          ) : (
            <Circle className="h-5.5 w-5.5" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
            <div className="min-w-0">
              <h3
                className={`break-words text-sm font-semibold ${completed ? 'text-slate-600 line-through' : 'text-slate-900'}`}
              >
                <button className="text-left hover:text-brand-600" disabled={busy} onClick={onOpen}>
                  {task.title}
                </button>
              </h3>
              {task.description && (
                <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">
                  {task.description.replace(/\s+/g, ' ')}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1">
              <label className="sr-only" htmlFor={`status-${task.id}`}>
                Status for {task.title}
              </label>
              <select
                id={`status-${task.id}`}
                value={task.status}
                disabled={busy}
                onChange={(e) => onUpdate(task, { status: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:border-slate-300 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => onEdit(task)}
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-700"
                aria-label={`Edit "${task.title}"`}
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onDelete(task)}
                className="rounded-lg p-2 text-slate-600 hover:bg-red-50 hover:text-red-600"
                aria-label={`Delete "${task.title}"`}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-500">
            <PriorityBadge priority={task.priority} />
            {task.status === 'in_progress' && (
              <span className="inline-flex items-center gap-1 font-medium text-blue-700">
                <Timer className="h-3.5 w-3.5" aria-hidden="true" /> In progress
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Tag className="h-3.5 w-3.5" aria-hidden="true" /> {task.category}
            </span>
            {task.deadline && (
              <span
                className={`inline-flex items-center gap-1 ${overdue ? 'font-medium text-red-600' : ''}`}
                title={formatDate(task.deadline, {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {overdue ? `Overdue · ${relativeDeadline(task.deadline)}` : relativeDeadline(task.deadline)}
              </span>
            )}
            {task.aiGenerated && (
              <span className="inline-flex items-center gap-1 text-violet-600">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> AI-assisted
              </span>
            )}
            {task.subtasks.length > 0 && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                aria-controls={subtasksId}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-slate-100 hover:text-slate-700"
              >
                <ListTodo className="h-3.5 w-3.5" aria-hidden="true" />
                {doneSubtasks}/{task.subtasks.length} subtasks ·{' '}
                {Math.round((doneSubtasks / task.subtasks.length) * 100)}%
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>

          {task.subtasks.length > 0 && (
            <div className="mt-2 h-1 w-full max-w-48 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${(doneSubtasks / task.subtasks.length) * 100}%` }}
              />
            </div>
          )}

          {expanded && (
            <ul id={subtasksId} className="mt-3 space-y-1.5 border-l-2 border-slate-100 pl-3">
              {task.subtasks.map((s) => (
                <li key={s.id}>
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={s.completed}
                      disabled={busy}
                      onChange={() => toggleSubtask(s)}
                      className="h-4 w-4 rounded accent-brand-600"
                    />
                    <span className={s.completed ? 'text-slate-600 line-through' : 'text-slate-700'}>
                      {s.title}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
}
