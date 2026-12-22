import AiAccess from '../ai/AiAccess';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CheckCircle2, ListPlus, Sparkles, Trash2 } from 'lucide-react';
import { aiApi, tasksApi } from '../../api';
import { getErrorMessage } from '../../api/client';
import Button from '../ui/Button';
import { ErrorState, Skeleton } from '../ui/States';
import { SuggestionCard } from '../ai/AiAssistant';
import AiModeBadge from '../ai/AiModeBadge';
import { relativeDeadline } from '../../utils/format';

const IDLE = { status: 'idle', value: null, error: '', variant: 0, mock: false };

/**
 * Dashboard panel that suggests an AI breakdown for one of the user's open
 * tasks that has no steps yet. Suggestions stay in this component until the
 * user edits and accepts them; only then is the task updated.
 */
export default function AiPlannerPanel({ onTaskUpdated }) {
  const [tasks, setTasks] = useState([]);
  const [listState, setListState] = useState({ status: 'loading', error: '' });
  const [selectedId, setSelectedId] = useState('');
  const [suggestion, setSuggestion] = useState(IDLE);
  const [saving, setSaving] = useState(false);
  const requestId = useRef(0);

  const loadTasks = useCallback(async () => {
    setListState({ status: 'loading', error: '' });
    try {
      const { tasks: open } = await tasksApi.list({
        status: 'todo,in_progress',
        sortBy: 'deadline',
        order: 'asc',
        limit: 50,
      });
      const candidates = open.filter((t) => !t.subtasks?.length);
      setTasks(candidates);
      setSelectedId((id) => (candidates.some((t) => t.id === id) ? id : candidates[0]?.id || ''));
      setListState({ status: 'ready', error: '' });
    } catch (err) {
      setListState({ status: 'error', error: getErrorMessage(err) });
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadTasks, 0);
    return () => clearTimeout(timer);
  }, [loadTasks]);

  const task = tasks.find((t) => t.id === selectedId);

  function reset() {
    requestId.current += 1;
    setSuggestion(IDLE);
  }

  async function generate(variant) {
    if (!task) return;
    const reqId = ++requestId.current;
    setSuggestion((s) => ({ ...s, status: 'loading', error: '', variant }));
    const input = { title: task.title, variant, count: 5 };
    if (task.description?.trim()) input.description = task.description.trim();
    if (task.category?.trim()) input.category = task.category.trim();
    try {
      const result = await aiApi.subtasks(input);
      if (reqId !== requestId.current) return; // superseded by a newer request or a task change
      setSuggestion({
        status: 'ready',
        value: result.subtasks.map((title, i) => ({ key: `${variant}-${i}`, title })),
        error: '',
        variant,
        mock: result.mock,
      });
    } catch (err) {
      if (reqId !== requestId.current) return;
      setSuggestion((s) => ({
        ...s,
        status: 'error',
        error: getErrorMessage(err, 'AI generation failed. Please retry.'),
      }));
    }
  }

  async function accept() {
    const steps = suggestion.value.map((s) => s.title.trim()).filter(Boolean);
    if (!task || !steps.length) return;
    setSaving(true);
    try {
      await tasksApi.update(task.id, {
        subtasks: steps.map((title) => ({ title, completed: false })),
        aiGenerated: true,
      });
      toast.success(`Added ${steps.length} steps to “${task.title}”`);
      reset();
      await loadTasks();
      onTaskUpdated?.();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const stepCount = suggestion.value?.filter((s) => s.title.trim()).length || 0;

  return (
    <section aria-labelledby="ai-planner-heading" className="card p-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 id="ai-planner-heading" className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Sparkles className="h-4 w-4 text-brand-600" aria-hidden="true" /> AI suggestions
        </h2>
        <AiModeBadge compact />
      </div>
      <AiAccess>
        <p className="mb-4 text-xs text-slate-500">
          Break an open task into actionable steps. Nothing is saved until you review the steps and add them.
        </p>

        {listState.status === 'loading' && (
          <div className="space-y-2" aria-label="Loading tasks for AI suggestions">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-9 w-40" />
          </div>
        )}

        {listState.status === 'error' && (
          <ErrorState title="Couldn't load your open tasks" message={listState.error} onRetry={loadTasks} />
        )}

        {listState.status === 'ready' && tasks.length === 0 && (
          <p className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-600">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            Every open task already has steps. New tasks without steps will show up here.
          </p>
        )}

        {listState.status === 'ready' && task && (
          <>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <label htmlFor="ai-planner-task" className="field-label">
                  Task without steps
                </label>
                <select
                  id="ai-planner-task"
                  className="field-input"
                  value={selectedId}
                  disabled={saving}
                  onChange={(e) => {
                    reset();
                    setSelectedId(e.target.value);
                  }}
                >
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                      {t.deadline ? ` — ${relativeDeadline(t.deadline)}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              {suggestion.status === 'idle' && (
                <Button variant="subtle" onClick={() => generate(0)}>
                  <ListPlus className="h-4 w-4" aria-hidden="true" /> Break into steps
                </Button>
              )}
            </div>

            <div aria-live="polite">
              {suggestion.status !== 'idle' && (
                <SuggestionCard
                  label="Suggested steps"
                  state={suggestion}
                  onRetry={() => generate(suggestion.variant)}
                  onRegenerate={() => generate(suggestion.variant + 1)}
                  onDiscard={reset}
                  onAccept={accept}
                  acceptLabel={saving ? 'Adding…' : `Add ${stepCount} steps to task`}
                  acceptDisabled={saving || stepCount === 0}
                >
                  {suggestion.status === 'ready' && (
                    <ul className="space-y-2">
                      {suggestion.value.map((item, i) => (
                        <li key={item.key} className="flex items-start gap-2">
                          <span className="mt-2 w-5 shrink-0 text-right text-xs text-slate-400" aria-hidden="true">
                            {i + 1}.
                          </span>
                          <textarea
                            rows={1}
                            maxLength={200}
                            className="field-input resize-none py-1.5 leading-snug field-sizing-content"
                            value={item.title}
                            aria-label={`Suggested step ${i + 1}`}
                            disabled={saving}
                            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                            onChange={(e) =>
                              setSuggestion((s) => ({
                                ...s,
                                value: s.value.map((v) =>
                                  v.key === item.key ? { ...v, title: e.target.value } : v,
                                ),
                              }))
                            }
                          />
                          <button
                            type="button"
                            className="mt-1 rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            aria-label={`Remove suggested step ${i + 1}`}
                            disabled={saving}
                            onClick={() =>
                              setSuggestion((s) => ({ ...s, value: s.value.filter((v) => v.key !== item.key) }))
                            }
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </SuggestionCard>
              )}
            </div>

            <p className="mt-3 text-xs text-slate-500">
              You can also generate a description or steps while creating or editing a task on the{' '}
              <Link to="/tasks" className="font-medium text-brand-600 hover:text-brand-700">
                Tasks page
              </Link>
              .
            </p>
          </>
        )}
      </AiAccess>
    </section>
  );
}
