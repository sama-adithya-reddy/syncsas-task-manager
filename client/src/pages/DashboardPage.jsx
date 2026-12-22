import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../hooks/useWorkspace';
import { ActivityChart, Categories, FocusList } from '../components/dashboard/Insights';
import { Link, useLocation } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ClipboardList, Layers, Plus, Sparkles, Timer } from 'lucide-react';
import { dashboardApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { greeting } from '../utils/format';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import StatTile from '../components/dashboard/StatTile';
import StatusBreakdown from '../components/dashboard/StatusBreakdown';
import DeadlineList from '../components/dashboard/DeadlineList';
import AiPlannerPanel from '../components/dashboard/AiPlannerPanel';

function Panel({ title, action, children, className = '' }) {
  return (
    <section className={`card min-w-0 p-5 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card space-y-3 p-5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-12" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-56 lg:col-span-1" />
        <Skeleton className="h-56 lg:col-span-2" />
      </div>
    </div>
  );
}

const newTaskLink = (
  <Link
    to="/tasks?new=1"
    className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
  >
    <Plus className="h-4 w-4" aria-hidden="true" /> New task
  </Link>
);

export default function DashboardPage() {
  const { user } = useAuth();
  const workspace = useWorkspace();
  const { pathname } = useLocation();
  const home = pathname === '/dashboard' || pathname === '/';
  const categories = pathname === '/categories';
  const [stats, setStats] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      setStats(await dashboardApi.stats());
      setStatus('ready');
    } catch (err) {
      setError(getErrorMessage(err));
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  // Background refresh after a change made on this page; keeps the current view on failure.
  const refresh = useCallback(async () => {
    try {
      setStats(await dashboardApi.stats());
    } catch {
      /* the next full load will surface the error */
    }
  }, []);

  const [date] = useState(() => new Date());
  const firstName = user?.name?.split(' ')[0] || '';

  return (
    <div className="space-y-6">
      <div className="insight-header flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {home ? greeting() + ', ' + firstName : categories ? 'Categories' : 'Analytics'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
            {stats && stats.total > 0 && ` · ${stats.pending} open · ${stats.dueThisWeek} due in the next 7 days`}
          </p>
        </div>
        {newTaskLink}
      </div>

      {status === 'loading' && <DashboardSkeleton />}

      {status === 'error' && (
        <div className="card">
          <ErrorState title="Couldn't load your dashboard" message={error} onRetry={load} />
        </div>
      )}

      {status === 'ready' && stats.total === 0 && (
        <div className="card insight-empty">
          <EmptyState
            icon={ClipboardList}
            title="Your dashboard is empty"
            description="Create a task to start tracking progress. Statistics here are calculated from your own tasks."
            action={
              <Link
                to="/tasks?new=1"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Create your first task
              </Link>
            }
          />
        </div>
      )}

      {status === 'ready' && stats.total > 0 && (
        <>
          {!categories && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatTile
                label="Total tasks"
                value={stats.total}
                icon={Layers}
                accent="bg-brand-50 text-brand-600"
                hint={`${stats.pending} open`}
                to="/tasks"
              />
              <StatTile
                label="Completed"
                value={stats.completed}
                icon={CheckCircle2}
                accent="bg-emerald-50 text-emerald-600"
                hint={`${stats.completionRate}% of all tasks`}
                to="/tasks?status=completed"
              />
              <StatTile
                label="In progress"
                value={stats.inProgress}
                icon={Timer}
                accent="bg-blue-50 text-blue-600"
                hint={`${stats.todo} still to start`}
                to="/tasks?status=in_progress"
              />
              <StatTile
                label="Overdue"
                value={stats.overdue}
                icon={AlertTriangle}
                accent="bg-red-50 text-red-600"
                hint={stats.overdue ? 'Review deadlines' : 'All caught up'}
                to="/tasks?overdue=true&sort=deadline:asc"
              />
            </div>
          )}

          {workspace.error ? (
            <ErrorState message={workspace.error} onRetry={workspace.refresh} />
          ) : workspace.loading && !workspace.tasks.length ? (
            <Skeleton className="h-60" />
          ) : categories ? (
            <Categories tasks={workspace.tasks} />
          ) : (
            <>
              <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
                <ActivityChart tasks={workspace.tasks} />
                <Panel
                  title="Overall progress"
                  action={
                    <Link className="text-xs font-medium text-brand-600" to="/tasks?status=todo,in_progress">
                      View open tasks
                    </Link>
                  }
                >
                  <div className="mb-5 flex items-center gap-5">
                    <div
                      role="progressbar"
                      aria-label="Completion"
                      aria-valuenow={stats.completionRate}
                      className="insight-dial relative grid size-24 sm:size-28 shrink-0 place-items-center text-xl sm:text-2xl tabular-nums font-semibold text-slate-900"
                    >
                      <svg
                        viewBox="0 0 100 100"
                        aria-hidden="true"
                        className="absolute inset-0 -rotate-90"
                        fill="none"
                        strokeWidth="9"
                      >
                        <circle cx="50" cy="50" r="44" className="stroke-slate-100" />
                        <circle
                          cx="50"
                          cy="50"
                          r="44"
                          pathLength="100"
                          strokeDasharray="100"
                          strokeDashoffset={100 - stats.completionRate}
                          strokeLinecap={stats.completionRate ? "round" : "butt"}
                          className="insight-ring stroke-emerald-600"
                        />
                      </svg>
                      {stats.completionRate}%
                    </div>
                    <div className="text-sm text-slate-600">
                      <p className="font-semibold text-slate-900">
                        {stats.completed} of {stats.total} done
                      </p>
                      <p className="mt-1">
                        {stats.overdue
                          ? 'Reschedule overdue work first.'
                          : stats.pending
                            ? 'Start with the nearest deadline.'
                            : 'All tasks complete.'}
                      </p>
                    </div>
                  </div>
                  <StatusBreakdown breakdown={stats.statusBreakdown} total={stats.total} />
                </Panel>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {home && <FocusList tasks={workspace.tasks} />}
                <Panel title="Open tasks by priority">
                  {['high', 'medium', 'low'].map((key) => (
                    <Link
                      key={key}
                      to={`/tasks?priority=${key}&status=todo,in_progress`}
                      className="flex items-center gap-3 rounded-lg py-3 text-sm capitalize text-slate-700 hover:bg-slate-50"
                    >
                      <span className="w-16">{key}</span>
                      <span className="h-2 flex-1 rounded-full bg-slate-100">
                        <span
                          className="insight-progress block h-full rounded-full bg-brand-600"
                          style={{ width: (100 * stats.openByPriority[key]) / (stats.pending || 1) + '%' }}
                        />
                      </span>
                      {stats.openByPriority[key]}
                    </Link>
                  ))}
                  {stats.aiGenerated > 0 && (
                    <p className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                      <Sparkles size={15} /> Planned with AI · {stats.aiGenerated}
                    </p>
                  )}
                </Panel>
                {!home && <Categories tasks={workspace.tasks} />}
              </div>
            </>
          )}
          {!categories && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel
                title="Upcoming deadlines"
                action={
                  <Link className="text-xs font-medium text-brand-600" to="/tasks?sort=deadline:asc">
                    View all
                  </Link>
                }
              >
                <DeadlineList tasks={stats.upcomingDeadlines} emptyText="No upcoming deadlines." />
              </Panel>
              <Panel
                title="Overdue"
                action={
                  <Link className="text-xs font-medium text-brand-600" to="/tasks?overdue=true&sort=deadline:asc">
                    View all
                  </Link>
                }
              >
                <DeadlineList tasks={stats.overdueTasks} emptyText="You're all caught up." />
              </Panel>
            </div>
          )}
          {home && <AiPlannerPanel onTaskUpdated={() => Promise.all([refresh(), workspace.refresh()])} />}
          {home && !workspace.error && workspace.tasks.length > 0 && <Categories tasks={workspace.tasks} />}
        </>
      )}
    </div>
  );
}
