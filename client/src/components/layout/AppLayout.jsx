import api, { getErrorMessage } from '../../api/client';
import toast from 'react-hot-toast';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  PanelLeft,
  CalendarDays,
  CalendarClock,
  Sun,
  Moon,
  Bell,
  Search,
  ChartColumn,
  Tags,
  Settings,
  Plus,
  Columns3,
  CalendarCheck,
  Check,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../hooks/useWorkspace';
import { isOverdue, relativeDeadline } from '../../utils/format';
import Logo from '../ui/Logo';
import Modal from '../ui/Modal';
import AiModeBadge from '../ai/AiModeBadge';

const links = [
  ['/dashboard', 'Dashboard', LayoutDashboard],
  ['/tasks', 'My Tasks', ListChecks],
  ['/today', 'Today', CalendarCheck],
  ['/upcoming', 'Upcoming', CalendarClock],
  ['/calendar', 'Calendar', CalendarDays],
  ['/analytics', 'Analytics', ChartColumn],
  ['/categories', 'Categories', Tags],
  ['/settings', 'Settings', Settings],
];

function usePreference(key, fallback) {
  const [value, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  });
  function save(next) {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Session only */
    }
  }
  return [value, save];
}

function Palette({ tasks, go, toggle, loading, error }) {
  const [query, setQuery] = useState('');
  const [active, select] = useState(0);
  const search = query.trim().toLowerCase();
  const commands = [
    ...links,
    ['/tasks?new=1', 'Create task', Plus],
    ['/tasks?view=board', 'Board', Columns3],
    ['theme', 'Toggle theme', Moon],
  ];
  const matches = [
    ...commands.filter(([, label]) => label.toLowerCase().includes(search)),
    ...tasks
      .filter((t) => (t.title + ' ' + (t.description || '')).toLowerCase().includes(search))
      .map((t) => ['/tasks?task=' + t.id, t.title, ListChecks]),
  ].slice(0, 15);
  const run = (path) => (path === 'theme' ? toggle() : go(path));
  function keys(e) {
    if (!matches.length) return;
    if (e.key === 'Enter') {
      // Focus returns to the opener on close. Don't activate it with the same key.
      e.preventDefault();
      run((matches[active] || matches[0])[0]);
    }
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      const next = (active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
      select(next);
      document.getElementById('match-' + next)?.scrollIntoView({ block: 'nearest' });
    }
  }
  return (
    <>
      <input
        data-autofocus
        aria-label="Search tasks and commands"
        className="field-input mb-3"
        placeholder="Search tasks and commands"
        value={query}
        onKeyDown={keys}
        onChange={(e) => {
          setQuery(e.target.value);
          select(0);
        }}
      />
      {error ? <p>Tasks unavailable</p> : loading ? <p>Loading tasks…</p> : !matches.length && <p>No matches</p>}
      {matches.map(([path, label, Icon], i) => (
        <button
          key={path}
          id={'match-' + i}
          className={'nav-row ' + (active === i ? 'selected' : '')}
          onClick={() => run(path)}
        >
          <Icon size={17} />
          <span className="truncate">{label}</span>
        </button>
      ))}
    </>
  );
}

export default function AppLayout() {
  const { user, logout, setUser } = useAuth();
  const { tasks, loading, error } = useWorkspace();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [panel, open] = useState('');
  const theme = user.preferences?.theme ?? 'system';
  const compact = user.preferences?.compact ?? false;
  const writes = useRef(Promise.resolve());
  const session = useRef(null);
  useLayoutEffect(() => {
    session.current = new AbortController();
    return () => session.current.abort();
  }, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('tf.theme', JSON.stringify(theme));
    } catch {
      /* Device storage unavailable */
    }
  }, [theme]);
  // Keep partial writes in order so a slow response cannot overwrite a newer choice.
  function updateProfile(changes) {
    const { signal } = session.current;
    writes.current = writes.current.then(async () => {
      if (signal.aborted) return false;
      try {
        const response = await api.patch('/auth/profile', changes, { signal });
        if (signal.aborted) return false;
        setUser(response.data.data.user);
        return true;
      } catch (error) {
        if (!signal.aborted) toast.error(getErrorMessage(error));
        return false;
      }
    });
    return writes.current;
  }
  const changeWidth = (compact) => updateProfile({ preferences: { compact } });
  const [read, mark] = usePreference('tf.read.' + user.id, []);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    function shortcut(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!document.querySelector('[role=dialog]')) open('Search');
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', shortcut);
    };
  }, []);
  function changeTheme(next) {
    return updateProfile({ preferences: { theme: next } });
  }
  function toggle() {
    changeTheme(getComputedStyle(document.documentElement).colorScheme === 'dark' ? 'light' : 'dark');
    open('');
  }
  function go(path) {
    open('');
    navigate(path);
  }
  const end = new Date(now);
  end.setDate(end.getDate() + 3);
  end.setHours(23, 59, 59, 999);
  const due = tasks
    .filter((t) => t.status !== 'completed' && t.deadline && new Date(t.deadline) <= end)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const key = (t) => t.id + t.deadline + relativeDeadline(t.deadline, now) + isOverdue(t, now);
  const alerts = due.filter((t) => !read.includes(key(t)));
  const counts = {
    '/today': due.filter((t) => relativeDeadline(t.deadline, now) === 'Today').length,
    '/tasks': tasks.length,
  };
  const avatar = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();
  const profile = (
    <div className="min-w-0 flex-1 text-left">
      <p className="truncate text-sm font-semibold">{user.name}</p>
      <p className="truncate text-xs text-slate-500">{user.email}</p>
    </div>
  );
  const nav = (small) => (
    <div className="flex h-full flex-col gap-4">
      <div className="flex h-16 shrink-0 items-center justify-between px-2">
        {!small && <Logo />}
        {panel !== 'Navigation' && (
          <button
            className="tool hidden lg:grid"
            aria-label="Toggle sidebar"
            onClick={() => changeWidth(!compact)}
          >
            <PanelLeft size={18} />
          </button>
        )}
      </div>
      <nav aria-label="Main" className="flex-1 space-y-1">
        {links.map(([path, label, Icon]) => (
          <div key={path}>
            {['/dashboard', '/analytics'].includes(path) && !small && (
              <p className="px-3 pt-4 pb-2 text-[11px] font-semibold tracking-widest text-slate-500 uppercase">
                {path === '/dashboard' ? 'Workspace' : 'Organize'}
              </p>
            )}
            <Link
              to={path}
              title={label}
              aria-label={label}
              aria-current={pathname === path ? 'page' : undefined}
              onClick={() => open('')}
              className="nav-row"
            >
              <Icon size={18} />
              {!small && (
                <>
                  {label}
                  {!loading && !error && counts[path] != null && (
                    <span className="ml-auto text-xs">{counts[path]}</span>
                  )}
                </>
              )}
            </Link>
          </div>
        ))}
      </nav>
      {!small && <AiModeBadge />}
      <div className="flex items-center gap-2 border-t border-slate-200 py-4">
        {!small && profile}
        <button className="tool" aria-label="Log out" title="Log out" onClick={logout}>
          <LogOut size={18} />
        </button>
      </div>
    </div>
  );
  return (
    <>
      <aside
        className={
          'fixed inset-y-0 left-0 hidden overflow-y-auto border-r border-slate-200 bg-white px-3 transition-[width] lg:block ' +
          (compact ? 'w-18' : 'w-60')
        }
      >
        {nav(compact)}
      </aside>
      <div className={'transition-[padding] ' + (compact ? 'lg:pl-18' : 'lg:pl-60')}>
        <header className="sticky top-0 z-30 flex h-16 items-center gap-1 border-b border-slate-200 bg-white px-2 sm:gap-3 sm:px-6">
          <button className="tool lg:hidden" aria-label="Open navigation" onClick={() => open('Navigation')}>
            <Menu size={19} />
          </button>
          <span className="mr-auto truncate text-sm font-semibold">
            {links.find(([path]) => path === pathname)?.[1]}
          </span>
          <button
            className="tool sm:w-60 sm:justify-start sm:gap-3 sm:border sm:border-slate-200 sm:bg-slate-50 sm:px-3"
            aria-label="Search"
            onClick={() => open('Search')}
          >
            <Search size={17} />
            <span className="hidden text-sm sm:inline">Search tasks</span>
            <kbd className="ml-auto hidden text-xs sm:inline">Ctrl K</kbd>
          </button>
          <Link className="tool" to="/tasks?new=1" aria-label="Quick create task" title="Quick create task">
            <Plus size={20} />
          </Link>
          <button className="tool" aria-label="Toggle theme" title="Toggle theme" onClick={toggle}>
            <Sun className="sun" size={18} />
            <Moon className="moon" size={18} />
          </button>
          <button
            className="tool relative"
            aria-label={'Notifications, ' + alerts.length + ' unread'}
            onClick={() => open('Notifications')}
          >
            <Bell size={18} />
            {alerts.length > 0 && (
              <span className="absolute top-0 right-0 rounded-full bg-brand-600 px-1 text-[10px] text-white">
                {alerts.length}
              </span>
            )}
          </button>
          <button
            className="size-9 shrink-0 rounded-full bg-brand-100 text-xs font-semibold text-brand-700"
            aria-label="Profile"
            onClick={() => open('Profile')}
          >
            {avatar}
          </button>
        </header>
        <main key={pathname} className="enter mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet context={{ theme, changeTheme, compact, changeWidth, updateProfile }} />
        </main>
      </div>
      <Modal
        open={!!panel}
        title={panel}
        onClose={() => open('')}
        size={panel === 'Navigation' ? 'navigation' : panel === 'Notifications' ? 'drawer' : 'md'}
      >
        {panel === 'Navigation' && nav(false)}
        {panel === 'Search' && <Palette {...{ tasks, go, toggle, loading, error }} />}
        {panel === 'Profile' && (
          <>
            {profile}
            <button className="nav-row mt-4" onClick={() => go('/settings')}>
              Settings
            </button>
            <button className="nav-row" onClick={logout}>
              Log out
            </button>
          </>
        )}
        {panel === 'Notifications' && (
          <>
            {!alerts.length && (
              <p>
                {error ? 'Unable to load deadlines' : loading ? 'Checking deadlines…' : 'You’re all caught up.'}
              </p>
            )}
            {alerts.map((t) => (
              <div className="flex items-center border-b border-slate-100 py-2" key={t.id}>
                <button className="min-w-0 flex-1 text-left text-sm" onClick={() => go('/tasks?task=' + t.id)}>
                  <span className="block truncate font-semibold">{t.title}</span>
                  {isOverdue(t, now) ? 'Overdue · ' : ''}
                  {relativeDeadline(t.deadline, now)}
                </button>
                <button
                  className="tool"
                  aria-label={'Dismiss ' + t.title}
                  onClick={() => mark([...read.slice(-499), key(t)])}
                >
                  <Check size={17} />
                </button>
              </div>
            ))}
          </>
        )}
      </Modal>
    </>
  );
}
