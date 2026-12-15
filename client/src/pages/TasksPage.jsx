import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ClipboardList, Plus, SearchX } from 'lucide-react';
import { tasksApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useDebounce } from '../hooks/useDebounce';
import { PAGE_SIZES } from '../utils/constants';
import Button from '../components/ui/Button';
import Pagination from '../components/ui/Pagination';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import TaskFilters from '../components/tasks/TaskFilters';
import TaskItem from '../components/tasks/TaskItem';
import TaskFormModal from '../components/tasks/TaskFormModal';

const DEFAULT_SORT = 'createdAt:desc';

function readFilters(params) {
  return {
    q: params.get('q') || '',
    status: params.get('status') || '',
    priority: params.get('priority') || '',
    category: params.get('category') || '',
    overdue: params.get('overdue') === 'true',
    sort: params.get('sort') || DEFAULT_SORT,
    page: Math.max(1, Number(params.get('page')) || 1),
    limit: PAGE_SIZES.includes(Number(params.get('limit'))) ? Number(params.get('limit')) : PAGE_SIZES[0],
  };
}

function TaskListSkeleton() {
  return (
    <ul className="space-y-3" aria-label="Loading tasks">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="card flex gap-3 p-4">
          <Skeleton className="h-5 w-5 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function TasksPage() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => readFilters(params), [params]);

  const [searchInput, setSearchInput] = useState(filters.q);
  const debouncedSearch = useDebounce(searchInput);

  const [data, setData] = useState({ tasks: [], pagination: null });
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [categories, setCategories] = useState([]);
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [formState, setFormState] = useState({ open: false, task: null });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  // Incremented per list request; responses from superseded requests are ignored
  // so a slow, older response can never overwrite newer filter results.
  const latestRequest = useRef(0);

  // React Router's setSearchParams(prev => ...) derives `prev` from the last
  // *rendered* URL, and navigation renders in a transition. Two quick filter
  // changes would therefore race and the first would be lost. Track the latest
  // requested params ourselves and always build on them.
  const pendingParams = useRef(params);
  useEffect(() => {
    pendingParams.current = params;
  }, [params]);

  const updateParams = useCallback(
    (changes, { resetPage = true } = {}) => {
      const next = new URLSearchParams(pendingParams.current);
      Object.entries(changes).forEach(([k, v]) => {
        if (v === '' || v === null || v === undefined || v === false || (k === 'sort' && v === DEFAULT_SORT)) next.delete(k);
        else next.set(k, String(v));
      });
      if (resetPage) next.delete('page');
      pendingParams.current = next;
      setParams(next, { replace: true });
    },
    [setParams]
  );

  // Push the debounced search box into the URL.
  useEffect(() => {
    if (debouncedSearch.trim() !== filters.q) updateParams({ q: debouncedSearch.trim() });
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  // "New task" shortcut from the dashboard: /tasks?new=1
  useEffect(() => {
    if (params.get('new') === '1') {
      setFormState({ open: true, task: null });
      updateParams({ new: '' }, { resetPage: false });
    }
  }, [params, updateParams]);

  const fetchTasks = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++latestRequest.current;
      if (!silent) setStatus('loading');
      const [sortBy, order] = filters.sort.split(':');
      try {
        const result = await tasksApi.list({
          search: filters.q,
          status: filters.status,
          priority: filters.priority,
          category: filters.category,
          overdue: filters.overdue ? 'true' : '',
          sortBy,
          order,
          page: filters.page,
          limit: filters.limit,
        });
        if (requestId !== latestRequest.current) return;
        // If the current page became empty (e.g. after deleting), step back.
        if (result.tasks.length === 0 && filters.page > 1 && result.pagination.total > 0) {
          updateParams({ page: result.pagination.totalPages }, { resetPage: false });
          return;
        }
        setData(result);
        setStatus('ready');
      } catch (err) {
        if (requestId !== latestRequest.current) return;
        setError(getErrorMessage(err));
        setStatus('error');
      }
    },
    [filters, updateParams]
  );

  const fetchCategories = useCallback(() => {
    tasksApi
      .categories()
      .then(setCategories)
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const setBusy = (id, on) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const replaceTask = (next) => setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === next.id ? next : t)) }));

  // Optimistic: show the change immediately, then reconcile with the server
  // response (or roll back if the request fails).
  async function handleUpdate(task, changes) {
    setBusy(task.id, true);
    replaceTask({ ...task, ...changes });
    try {
      const updated = await tasksApi.update(task.id, changes);
      replaceTask(updated);
      if (changes.status) {
        toast.success(changes.status === 'completed' ? 'Task completed' : 'Status updated');
        // Re-query so filters/sorting stay accurate (e.g. a status filter is active).
        fetchTasks({ silent: true });
      }
    } catch (err) {
      replaceTask(task);
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(task.id, false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await tasksApi.remove(toDelete.id);
      toast.success('Task deleted');
      setToDelete(null);
      fetchTasks({ silent: true });
      fetchCategories();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  function handleSaved() {
    setFormState({ open: false, task: null });
    fetchTasks({ silent: true });
    fetchCategories();
  }

  const hasActiveFilters = Boolean(filters.q || filters.status || filters.priority || filters.category || filters.overdue);
  const clearFilters = () => {
    setSearchInput('');
    updateParams({ q: '', status: '', priority: '', category: '', overdue: '' });
  };

  let content;
  if (status === 'loading') {
    content = <TaskListSkeleton />;
  } else if (status === 'error') {
    content = (
      <div className="card">
        <ErrorState title="Couldn't load your tasks" message={error} onRetry={() => fetchTasks()} />
      </div>
    );
  } else if (data.tasks.length === 0) {
    content = (
      <div className="card">
        {hasActiveFilters ? (
          <EmptyState
            icon={SearchX}
            title="No tasks match your filters"
            description="Try a different search term or clear the filters."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={ClipboardList}
            title="No tasks yet"
            description="Create your first task. The AI assistant can help you write a description and break it into steps."
            action={
              <Button onClick={() => setFormState({ open: true, task: null })}>
                <Plus className="h-4 w-4" aria-hidden="true" /> New task
              </Button>
            }
          />
        )}
      </div>
    );
  } else {
    content = (
      <ul className="space-y-3" aria-label="Tasks">
        {data.tasks.map((task) => (
          <TaskItem
            key={task.id}
            task={task}
            busy={busyIds.has(task.id)}
            onUpdate={handleUpdate}
            onEdit={(t) => setFormState({ open: true, task: t })}
            onDelete={setToDelete}
          />
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tasks</h1>
          <p className="mt-1 text-sm text-slate-500">
            {data.pagination && status === 'ready' ? `${data.pagination.total} ${hasActiveFilters ? 'matching' : 'total'} task${data.pagination.total === 1 ? '' : 's'}` : 'Manage and track your work.'}
          </p>
        </div>
        <Button onClick={() => setFormState({ open: true, task: null })}>
          <Plus className="h-4 w-4" aria-hidden="true" /> New task
        </Button>
      </div>

      <TaskFilters
        filters={filters}
        searchInput={searchInput}
        onSearchInput={setSearchInput}
        onChange={(changes) => updateParams(changes)}
        onClear={clearFilters}
        categories={categories}
        hasActiveFilters={hasActiveFilters}
      />

      {content}

      {status === 'ready' && data.pagination?.total > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Pagination pagination={data.pagination} onPageChange={(page) => updateParams({ page }, { resetPage: false })} />
          <label className="flex items-center gap-2 text-sm text-slate-500">
            Per page
            <select
              value={filters.limit}
              onChange={(e) => updateParams({ limit: Number(e.target.value) === PAGE_SIZES[0] ? '' : e.target.value })}
              className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-sm"
            >
              {PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {formState.open && (
        <TaskFormModal
          open
        task={formState.task}
        categories={categories}
        onClose={() => setFormState({ open: false, task: null })}
        onSaved={handleSaved}
        />
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete task?"
        message={toDelete ? `"${toDelete.title}" and its subtasks will be permanently deleted. This can't be undone.` : ''}
        confirmLabel="Delete task"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
