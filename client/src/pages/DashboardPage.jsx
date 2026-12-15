import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, CircleDashed, ClipboardList, Layers, Plus, Sparkles, Timer } from 'lucide-react';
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
    <section className={`card p-5 ${className}`}>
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
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[0, 1, 2, 3, 4].map((i) => (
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
  <Link to="/tasks?new=1" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-sm hover:bg-brand-700">
    <Plus className="h-4 w-4" aria-hidden="true" /> New task
  </Link>
);

export default function DashboardPage() {
  const { user } = useAuth();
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
    load();
  }, [load]);

  // Background refresh after a change made on this page; keeps the current view on failure.
  const refresh = useCallback(async () => {
    try {
      setStats(await dashboardApi.stats());
    } catch {
      /* the next full load will surface the error */
    }
  }, []);

  const firstName = user?.name?.split(' ')[0] || '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {greeting()}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">Here&apos;s where your work stands today.</p>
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
        <div className="card">
          <EmptyState
            icon={ClipboardList}
            title="Your dashboard is empty"
            description="Create a task to start tracking progress. Statistics here are calculated from your own tasks."
            action={
              <Link to="/tasks?new=1" className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50">
                <Plus className="h-4 w-4" aria-hidden="true" /> Create your first task
              </Link>
            }
          />
        </div>
      )}

      {status === 'ready' && stats.total > 0 && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatTile label="Total tasks" value={stats.total} icon={Layers} accent="bg-brand-50 text-brand-600" to="/tasks" />
            <StatTile label="Completed" value={stats.completed} icon={CheckCircle2} accent="bg-emerald-50 text-emerald-600" to="/tasks?status=completed" />
            <StatTile label="In progress" value={stats.inProgress} icon={Timer} accent="bg-blue-50 text-blue-600" to="/tasks?status=in_progress" />
            <StatTile label="Pending" value={stats.pending} icon={CircleDashed} accent="bg-amber-50 text-amber-700" hint="To do + in progress" to="/tasks?status=todo,in_progress" />
            <StatTile
              label="Overdue"
              className="col-span-2 lg:col-span-1"
              value={stats.overdue}
              icon={AlertTriangle}
              accent={stats.overdue ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500'}
              hint={stats.overdue ? 'Past deadline, not completed' : 'Nothing overdue'}
              to="/tasks?overdue=true&sort=deadline:asc"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Panel title="Completion">
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-semibold tabular-nums tracking-tight text-slate-900">{stats.completionRate}%</span>
                <span className="text-sm text-slate-500">complete</span>
              </div>
              <div
                className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-label="Completion"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={stats.completionRate}
              >
                <div className="h-full rounded-full bg-emerald-600 transition-[width]" style={{ width: `${stats.completionRate}%` }} />
              </div>
              <p className="mt-3 text-sm text-slate-500">
                {stats.completed} of {stats.total} tasks done
                {stats.dueThisWeek > 0 && ` · ${stats.dueThisWeek} due in the next 7 days`}
              </p>
              {stats.aiGenerated > 0 && (
                <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
                  <Sparkles className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" /> {stats.aiGenerated} task{stats.aiGenerated === 1 ? '' : 's'} planned with AI
                </p>
              )}
            </Panel>

            <Panel title="Status breakdown" className="lg:col-span-2">
              <StatusBreakdown breakdown={stats.statusBreakdown} total={stats.total} />
              <div className="mt-6 border-t border-slate-100 pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Open tasks by priority</h3>
                <dl className="mt-2 grid grid-cols-3 gap-3">
                  {[
                    ['high', 'High'],
                    ['medium', 'Medium'],
                    ['low', 'Low'],
                  ].map(([key, label]) => (
                    <Link key={key} to={`/tasks?priority=${key}`} className="rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">
                      <dt className="text-xs text-slate-500">{label}</dt>
                      <dd className="text-lg font-semibold tabular-nums text-slate-900">{stats.openByPriority[key]}</dd>
                    </Link>
                  ))}
                </dl>
              </div>
            </Panel>
          </div>

          <AiPlannerPanel onTaskUpdated={refresh} />

          <div className="grid gap-4 lg:grid-cols-3">
            <Panel
              title="Upcoming deadlines"
              action={
                <Link to="/tasks?sort=deadline:asc" className="text-xs font-medium text-brand-600 hover:text-brand-700">
                  View all
                </Link>
              }
            >
              <DeadlineList tasks={stats.upcomingDeadlines} emptyText="No upcoming deadlines." />
            </Panel>
            <Panel
              title="Overdue"
              action={
                stats.overdue > 0 && (
                  <Link to="/tasks?overdue=true&sort=deadline:asc" className="text-xs font-medium text-brand-600 hover:text-brand-700">
                    View all ({stats.overdue})
                  </Link>
                )
              }
            >
              <DeadlineList tasks={stats.overdueTasks} emptyText="You're all caught up." overdue />
            </Panel>
            <Panel title="Top categories">
              <ul className="space-y-3">
                {stats.categories.map((c) => {
                  const pct = c.total ? Math.round((c.completed / c.total) * 100) : 0;
                  return (
                    <li key={c.name}>
                      <Link to={`/tasks?category=${encodeURIComponent(c.name)}`} className="block rounded-md hover:bg-slate-50">
                        <div className="flex items-center justify-between text-sm">
                          <span className="truncate font-medium text-slate-700">{c.name}</span>
                          <span className="shrink-0 tabular-nums text-slate-500">
                            {c.completed}/{c.total}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                          <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
