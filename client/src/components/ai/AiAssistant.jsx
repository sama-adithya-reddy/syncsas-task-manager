import AiAccess from '../ai/AiAccess';
import { useEffect, useRef, useState } from 'react';
import { Check, ListPlus, RefreshCw, Sparkles, Trash2, Wand2, X, AlertCircle } from 'lucide-react';
import { aiApi } from '../../api';
import { getErrorMessage } from '../../api/client';
import Button from '../ui/Button';
import { Skeleton } from '../ui/States';
import './assistant.css';
import AiModeBadge from './AiModeBadge';

const IDLE = { status: 'idle', value: null, error: '', variant: 0, mock: false };

/**
 * AI suggestions for the task currently being edited. Suggestions live only in
 * this component's state until the user accepts them, and accepting only
 * changes the form: the task is saved when the user submits the form.
 */
export default function AiAssistant({ title, description, category, onAcceptDescription, onAcceptSubtasks }) {
  const [desc, setDesc] = useState(IDLE);
  const [subs, setSubs] = useState(IDLE);
  const [accepted, setAccepted] = useState(0);
  const requestIds = useRef({ desc: 0, subs: 0 });

  const controllers = useRef({});
  useEffect(
    () => () => {
      Object.values(controllers.current).forEach((c) => c.abort());
    },
    [],
  );
  const canGenerate = title.trim().length >= 3;

  async function run(kind, variant) {
    const setState = kind === 'desc' ? setDesc : setSubs;
    controllers.current[kind]?.abort();
    const controller = (controllers.current[kind] = new AbortController());
    const reqId = ++requestIds.current[kind];
    setState((s) => ({ ...s, status: 'loading', error: '', variant }));
    const input = { title: title.trim(), variant };
    if (description?.trim()) input.description = description.trim();
    if (category?.trim()) input.category = category.trim();
    try {
      const result =
        kind === 'desc'
          ? await aiApi.description(input, controller.signal)
          : await aiApi.subtasks({ ...input, count: 5 }, controller.signal);
      if (reqId !== requestIds.current[kind]) return; // a newer request superseded this one
      setState({
        status: 'ready',
        value:
          kind === 'desc'
            ? result.description
            : result.subtasks.map((t, i) => ({ key: `${variant}-${i}`, title: t })),
        error: '',
        variant,
        mock: result.mock,
      });
    } catch (err) {
      if (reqId !== requestIds.current[kind]) return;
      setState((s) => ({
        ...s,
        status: 'error',
        error: getErrorMessage(err, 'AI generation failed. Please retry.'),
      }));
    }
  }

  const discard = (kind) => {
    controllers.current[kind]?.abort();
    requestIds.current[kind] += 1;
    (kind === 'desc' ? setDesc : setSubs)(IDLE);
  };

  function acceptDescription() {
    const text = desc.value.trim();
    if (!text) return;
    if (
      description?.trim() &&
      text !== description &&
      !window.confirm('Replace your current description with this suggestion?')
    )
      return;
    onAcceptDescription(text);
    setAccepted((n) => n + 1);
    setDesc(IDLE);
  }

  function acceptSubtasks() {
    const list = subs.value.map((s) => s.title.trim()).filter(Boolean);
    if (!list.length) return;
    onAcceptSubtasks(list);
    setAccepted((n) => n + 1);
    setSubs(IDLE);
  }

  return (
    <section
      aria-labelledby="ai-assistant-heading"
      className="rounded-xl border border-brand-100 bg-gradient-to-b from-brand-50/70 to-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="ai-assistant-heading" className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span key={accepted} className="relative grid size-5 place-items-center" aria-hidden="true">
            <Sparkles className="size-4 text-brand-600" />
            {accepted > 0 && (
              <Check className="ai-accepted absolute inset-0 size-5 rounded-full bg-emerald-600 p-0.5 text-white" />
            )}
          </span>
          AI assistant
        </h3>
        <AiModeBadge compact />
      </div>
      <AiAccess>
        <p className="mt-1 text-xs text-slate-500">
          {canGenerate
            ? 'Suggestions are only added to the form when you accept them, and saved when you save the task.'
            : 'Enter a task title (3+ characters) to get suggestions.'}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="subtle"
            onClick={() => run('desc', desc.status === 'ready' ? desc.variant + 1 : 0)}
            disabled={!canGenerate || desc.status === 'loading'}
          >
            <Wand2 className="h-4 w-4" aria-hidden="true" /> Generate description
          </Button>
          <Button
            size="sm"
            variant="subtle"
            onClick={() => run('subs', subs.status === 'ready' ? subs.variant + 1 : 0)}
            disabled={!canGenerate || subs.status === 'loading'}
          >
            <ListPlus className="h-4 w-4" aria-hidden="true" /> Break into subtasks
          </Button>
        </div>

        <div aria-live="polite">
          {desc.status !== 'idle' && (
            <SuggestionCard
              label="Suggested description"
              state={desc}
              onRetry={() => run('desc', desc.variant)}
              onRegenerate={() => run('desc', desc.variant + 1)}
              onDiscard={() => discard('desc')}
              onAccept={acceptDescription}
              acceptLabel="Use description"
            >
              {desc.status === 'ready' && (
                <>
                  <label htmlFor="ai-desc-edit" className="sr-only">
                    Edit suggested description
                  </label>
                  <textarea
                    id="ai-desc-edit"
                    className="field-input min-h-36 resize-y text-sm"
                    value={desc.value}
                    onChange={(e) => setDesc((s) => ({ ...s, value: e.target.value }))}
                  />
                </>
              )}
            </SuggestionCard>
          )}

          {subs.status !== 'idle' && (
            <SuggestionCard
              label="Suggested subtasks"
              state={subs}
              onRetry={() => run('subs', subs.variant)}
              onRegenerate={() => run('subs', subs.variant + 1)}
              onDiscard={() => discard('subs')}
              onAccept={acceptSubtasks}
              acceptLabel={`Add ${subs.value?.filter((s) => s.title.trim()).length || 0} subtasks`}
              acceptDisabled={!subs.value?.some((s) => s.title.trim())}
            >
              {subs.status === 'ready' && (
                <ul className="space-y-2">
                  {subs.value.map((item, i) => (
                    <li key={item.key} className="flex items-start gap-2">
                      <span className="mt-2 w-5 shrink-0 text-right text-xs text-slate-400" aria-hidden="true">
                        {i + 1}.
                      </span>
                      <textarea
                        rows={2}
                        maxLength={200}
                        className="field-input resize-none py-1.5 leading-snug field-sizing-content"
                        value={item.title}
                        aria-label={`Suggested subtask ${i + 1}`}
                        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                        onChange={(e) =>
                          setSubs((s) => ({
                            ...s,
                            value: s.value.map((v) => (v.key === item.key ? { ...v, title: e.target.value } : v)),
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="mt-1 rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Remove suggested subtask ${i + 1}`}
                        onClick={() =>
                          setSubs((s) => ({ ...s, value: s.value.filter((v) => v.key !== item.key) }))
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
      </AiAccess>
    </section>
  );
}

export function SuggestionCard({
  label,
  state,
  children,
  onRetry,
  onRegenerate,
  onDiscard,
  onAccept,
  acceptLabel,
  acceptDisabled,
}) {
  return (
    <div
      className="ai-proposal mt-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
      data-phase={state.status}
      data-testid={`suggestion-${label}`}
    >
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        {state.status === 'ready' && state.mock && (
          <span className="text-[11px] font-medium text-amber-700">Mock suggestion</span>
        )}
      </div>

      {state.status === 'loading' && (
        <div className="space-y-2" role="status" aria-label="Generating suggestion">
          <Skeleton className="h-3.5 w-11/12" />
          <Skeleton className="h-3.5 w-4/5" />
          <Skeleton className="h-3.5 w-2/3" />
          <Button size="sm" variant="ghost" onClick={onDiscard}>
            Cancel generation
          </Button>
        </div>
      )}

      {state.status === 'error' && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-md bg-red-50 p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="flex items-start gap-2 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {state.error}
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
            </Button>
            <Button size="sm" variant="ghost" onClick={onDiscard}>
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {children}

      {state.status === 'ready' && (
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={onDiscard}>
            <X className="h-3.5 w-3.5" aria-hidden="true" /> Discard
          </Button>
          <Button size="sm" variant="secondary" onClick={onRegenerate}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Regenerate
          </Button>
          <Button size="sm" onClick={onAccept} disabled={acceptDisabled}>
            <Check className="h-3.5 w-3.5" aria-hidden="true" /> {acceptLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
