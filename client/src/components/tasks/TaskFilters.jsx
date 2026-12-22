import { Search, X } from 'lucide-react';
import { PRIORITIES, SORT_OPTIONS, STATUSES } from '../../utils/constants';

const selectCls =
  'h-10 min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-3 pr-8 text-sm text-slate-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20';

/**
 * Controlled filter bar. `filters` holds the raw UI values; `onChange` receives
 * a partial update. The search box is debounced by the parent.
 */
export default function TaskFilters({
  filters,
  searchInput,
  onSearchInput,
  onChange,
  onClear,
  categories,
  hasActiveFilters,
}) {
  return (
    <div className="card p-3" role="search">
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-44 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="task-search" className="sr-only">
            Search tasks
          </label>
          <input
            id="task-search"
            type="search"
            value={searchInput}
            onChange={(e) => onSearchInput(e.target.value)}
            placeholder="Search tasks…"
            maxLength={100}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm shadow-sm placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex lg:flex-wrap">
          <label className="sr-only" htmlFor="filter-status">
            Filter by status
          </label>
          <select
            id="filter-status"
            className={selectCls}
            value={filters.status}
            onChange={(e) => onChange({ status: e.target.value })}
          >
            <option value="">All statuses</option>
            <option value="todo,in_progress">Pending (not completed)</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="filter-priority">
            Filter by priority
          </label>
          <select
            id="filter-priority"
            className={selectCls}
            value={filters.priority}
            onChange={(e) => onChange({ priority: e.target.value })}
          >
            <option value="">All priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="filter-category">
            Filter by category
          </label>
          <select
            id="filter-category"
            className={selectCls}
            value={filters.category}
            onChange={(e) => onChange({ category: e.target.value })}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="sort-by">
            Sort tasks
          </label>
          <select
            id="sort-by"
            className={selectCls}
            value={filters.sort}
            onChange={(e) => onChange({ sort: e.target.value })}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <label className="mt-3 inline-flex items-center gap-2 text-xs text-slate-600">
        <input
          type="checkbox"
          className="accent-brand-600"
          checked={filters.overdue}
          onChange={(e) => onChange({ overdue: e.target.checked })}
        />
        Overdue only
      </label>
      {hasActiveFilters && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-sm">
          {['priority', 'status', 'category', 'overdue', 'q']
            .filter((k) => filters[k])
            .map((k) => {
              const label =
                k === 'overdue'
                  ? 'Overdue'
                  : (k === 'q' ? 'Search' : k) +
                    ' · ' +
                    (k === 'status'
                      ? STATUSES.find((s) => s.value === filters[k])?.label || 'Pending'
                      : filters[k]);
              return (
                <button
                  key={k}
                  type="button"
                  aria-label={'Remove ' + label}
                  className="flex max-w-full items-center gap-2 rounded-lg bg-brand-50 px-3 py-1 text-xs text-brand-700 hover:bg-brand-100"
                  onClick={() => {
                    if (k === 'q') onSearchInput('');
                    onChange({ [k]: '' });
                  }}
                >
                  <span className="truncate">{label}</span>
                  <X size={14} aria-hidden="true" />
                </button>
              );
            })}
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" /> Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
