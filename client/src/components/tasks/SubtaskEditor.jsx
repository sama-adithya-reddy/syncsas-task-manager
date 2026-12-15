import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

let tempId = 0;
export const newSubtask = (title) => ({ key: `new-${(tempId += 1)}`, title, completed: false });

/** Editable checklist used inside the task form. */
export default function SubtaskEditor({ subtasks, onChange }) {
  const [draft, setDraft] = useState('');

  function add() {
    const title = draft.trim();
    if (!title) return;
    onChange([...subtasks, newSubtask(title)]);
    setDraft('');
  }

  const patch = (key, changes) => onChange(subtasks.map((s) => (s.key === key ? { ...s, ...changes } : s)));
  const done = subtasks.filter((s) => s.completed).length;

  return (
    <fieldset>
      <legend className="field-label flex w-full items-center justify-between">
        <span>Subtasks</span>
        {subtasks.length > 0 && (
          <span className="text-xs font-normal text-slate-500">
            {done}/{subtasks.length} done
          </span>
        )}
      </legend>
      {subtasks.length > 0 && (
        <ul className="mb-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
          {subtasks.map((s, i) => (
            <li key={s.key} className="flex items-center gap-2 px-3 py-2">
              <input
                type="checkbox"
                checked={s.completed}
                onChange={(e) => patch(s.key, { completed: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 accent-brand-600"
                aria-label={`Mark subtask ${i + 1} complete`}
              />
              <input
                value={s.title}
                onChange={(e) => patch(s.key, { title: e.target.value })}
                maxLength={200}
                aria-label={`Subtask ${i + 1} title`}
                className={`min-w-0 flex-1 rounded border-0 bg-transparent px-1 py-0.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${s.completed ? 'text-slate-400 line-through' : 'text-slate-800'}`}
              />
              <button
                type="button"
                onClick={() => onChange(subtasks.filter((x) => x.key !== s.key))}
                className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                aria-label={`Remove subtask ${i + 1}`}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          maxLength={200}
          placeholder="Add a subtask and press Enter"
          aria-label="New subtask title"
          className="field-input"
        />
        <button
          type="button"
          onClick={add}
          disabled={!draft.trim()}
          className="inline-flex h-[38px] w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          aria-label="Add subtask"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </fieldset>
  );
}
