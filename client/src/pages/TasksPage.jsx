import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Board from '../components/tasks/Board';
import Schedule from '../components/tasks/Schedule';
import Modal from '../components/ui/Modal';
import { useWorkspace } from '../hooks/useWorkspace';
import { toDateInputValue as day, formatDate } from '../utils/format';
import { useLocation, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ClipboardList, Columns3, List, Plus, SearchX } from 'lucide-react';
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
  const { pathname } = useLocation();
  const { refresh, tasks: workspaceTasks } = useWorkspace();
  const details = workspaceTasks.find((t) => t.id === params.get('task'));
  const calendar = pathname === '/calendar';
  const [selected, pick] = useState(() => new Date());
  const monthStart = calendar ? new Date(selected.getFullYear(), selected.getMonth(), 1).toISOString() : undefined;
  const monthEnd = calendar
    ? new Date(selected.getFullYear(), selected.getMonth() + 1, 1).toISOString()
    : undefined;
  const board = params.get('view') === 'board';
  const merged = board || pathname !== '/tasks';
  const [today, setToday] = useState(() => day(new Date()));
  useEffect(() => {
    const timer = setInterval(() => setToday(day(new Date())), 15000);
    return () => clearInterval(timer);
  }, []);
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
        if (v === '' || v === null || v === undefined || v === false || (k === 'sort' && v === DEFAULT_SORT))
          next.delete(k);
        else next.set(k, String(v));
      });
      if (resetPage) next.delete('page');
      pendingParams.current = next;
      setParams(next, { replace: true });
    },
    [setParams],
  );

  // Push the debounced search box into the URL.
  useEffect(() => {
    if (debouncedSearch.trim() !== filters.q) updateParams({ q: debouncedSearch.trim() });
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const quickCreate = params.get('new') === '1';
  function closeForm() {
    if (quickCreate) updateParams({ new: '' }, { resetPage: false });
    setFormState({ open: false, task: null });
  }

  const fetchTasks = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++latestRequest.current;
      if (!silent) setStatus('loading');
      const [sortBy, order] = filters.sort.split(':');
      try {
        const query = {
          ...(calendar ? { from: monthStart, before: monthEnd } : {}),
          search: filters.q,
          status: filters.status,
          priority: filters.priority,
          category: filters.category,
          overdue: filters.overdue ? 'true' : '',
          sortBy,
          order,
          page: filters.page,
          limit: merged ? 100 : filters.limit,
        };
        if (merged) query.page = 1;
        const result = await tasksApi.list(query);
        if (merged) {
          const tasks = [...result.tasks];
          for (let i = 2; i <= result.pagination.totalPages; i++) {
            if (requestId !== latestRequest.current) return;
            tasks.push(...(await tasksApi.list({ ...query, page: i })).tasks);
          }
          result.tasks = tasks.filter((t) => {
            if (pathname === '/today') return day(t.deadline) === today;
            if (pathname === '/upcoming') return day(t.deadline) > today && t.status !== 'completed';
            return !calendar || t.deadline;
          });
          result.pagination = { ...result.pagination, total: result.tasks.length };
        }
        if (requestId !== latestRequest.current) return;
        // If the current page became empty (e.g. after deleting), step back.
        if (!merged && result.tasks.length === 0 && filters.page > 1 && result.pagination.total > 0) {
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
    [filters, updateParams, merged, pathname, calendar, today, monthStart, monthEnd],
  );

  const fetchCategories = useCallback(() => {
    tasksApi
      .categories()
      .then(setCategories)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(fetchTasks, 0);
    return () => {
      clearTimeout(timer);
    };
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

  const replaceTask = (next) =>
    setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === next.id ? next : t)) }));

  // Optimistic: show the change immediately, then reconcile with the server
  // response (or roll back if the request fails).
  async function handleUpdate(task, changes) {
    setBusy(task.id, true);
    replaceTask({ ...task, ...changes });
    try {
      const updated = await tasksApi.update(task.id, changes);
      replaceTask(updated);
      refresh();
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
      refresh();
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
    refresh();
    closeForm();
    fetchTasks({ silent: true });
    fetchCategories();
  }

  const hasActiveFilters = Boolean(
    filters.q || filters.status || filters.priority || filters.category || filters.overdue,
  );
  const clearFilters = () => {
    setSearchInput('');
    updateParams({ q: '', status: '', priority: '', category: '', overdue: '' });
  };

  const create = (date) => setFormState({ open: true, task: null, date });
  const edit = (task) => setFormState({ open: true, task });
  const renderItem = (task, handle) => (
    <TaskItem
      key={task.id}
      task={task}
      handle={handle}
      busy={busyIds.has(task.id)}
      onOpen={() => updateParams({ task: task.id }, { resetPage: false })}
      onUpdate={handleUpdate}
      onEdit={edit}
      onDelete={setToDelete}
    />
  );
  let content;
  if (status === 'loading') {
    content = <TaskListSkeleton />;
  } else if (status === 'error') {
    content = (
      <div className="card">
        <ErrorState title="Couldn't load your tasks" message={error} onRetry={() => fetchTasks()} />
      </div>
    );
  } else if (calendar) {
    content = (
      <Schedule selected={selected} pick={pick} tasks={data.tasks} renderItem={renderItem} create={create} />
    );
  } else if (board && data.tasks.length) {
    content = <Board tasks={data.tasks} busy={busyIds} move={handleUpdate} renderItem={renderItem} />;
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
            title={
              pathname === '/today'
                ? 'Nothing due today'
                : pathname === '/upcoming'
                  ? 'No upcoming tasks'
                  : 'No tasks yet'
            }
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
        {data.tasks.map((task) => renderItem(task))}
      </ul>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {{ '/today': 'Today', '/upcoming': 'Upcoming', '/calendar': 'Calendar' }[pathname] || 'My tasks'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {data.pagination && status === 'ready'
              ? `${data.pagination.total} ${hasActiveFilters ? 'matching' : 'total'} task${data.pagination.total === 1 ? '' : 's'}`
              : 'Manage and track your work.'}
          </p>
        </div>
        <Button onClick={() => setFormState({ open: true, task: null })}>
          <Plus className="h-4 w-4" aria-hidden="true" /> New task
        </Button>
      </div>

      {!calendar && (
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          {[
            [false, List, 'List'],
            [true, Columns3, 'Board'],
          ].map(([value, Icon, label]) => (
            <button
              key={label}
              aria-pressed={value === board}
              className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-slate-600 aria-pressed:bg-brand-50 aria-pressed:text-brand-700"
              onClick={() => updateParams({ view: value ? 'board' : '' })}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
      )}
      <TaskFilters
        filters={filters}
        searchInput={searchInput}
        onSearchInput={setSearchInput}
        onChange={(changes) => updateParams(changes)}
        onClear={clearFilters}
        categories={categories}
        hasActiveFilters={hasActiveFilters}
      />

      {details && (
        <Modal
          open
          size="drawer"
          title="Task details"
          onClose={() => updateParams({ task: '' }, { resetPage: false })}
          footer={
            <Button
              onClick={() => {
                updateParams({ task: '' }, { resetPage: false });
                edit(details);
              }}
            >
              Edit task
            </Button>
          }
        >
          <h3 className="mb-3 text-xl font-semibold break-words">{details.title}</h3>
          <p className="text-sm text-slate-500 break-words">
            {details.category} · {details.priority} priority · {details.status.replace('_', ' ')} ·{' '}
            {formatDate(details.deadline) || 'No deadline'}
          </p>
          <p className="my-6 whitespace-pre-wrap break-words">{details.description}</p>
          {details.subtasks.map((s) => (
            <p key={s.id} className="mb-2 break-words">
              {s.completed ? 'Done' : 'To do'} · {s.title}
            </p>
          ))}
        </Modal>
      )}
      {content}

      {!merged && status === 'ready' && data.pagination?.total > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Pagination
            pagination={data.pagination}
            onPageChange={(page) => updateParams({ page }, { resetPage: false })}
          />
          <label className="flex items-center gap-2 text-sm text-slate-500">
            Per page
            <select
              value={filters.limit}
              onChange={(e) =>
                updateParams({ limit: Number(e.target.value) === PAGE_SIZES[0] ? '' : e.target.value })
              }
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

      {(quickCreate || formState.open) && (
        <TaskFormModal
          open
          task={formState.task}
          initialDate={formState.date || (pathname === '/today' ? today : '')}
          categories={categories}
          onClose={closeForm}
          onSaved={handleSaved}
        />
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete task?"
        message={
          toDelete ? `"${toDelete.title}" and its subtasks will be permanently deleted. This can't be undone.` : ''
        }
        confirmLabel="Delete task"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
