import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { tasksApi } from '../api';
import { useAuth } from '../context/AuthContext';

const empty = { tasks: [], loading: false, error: null, refresh: async () => {} };
const Workspace = createContext(empty);

export function useWorkspace() {
  return useContext(Workspace);
}

export async function loadTasks(signal) {
  const unique = new Map();
  for (let page = 1; ; page++) {
    signal.throwIfAborted();
    const { tasks, pagination } = await tasksApi.list({ page, limit: 100 }, signal);
    for (const task of tasks) unique.set(task.id, task);
    if (page >= pagination.totalPages || !tasks.length) return [...unique.values()];
  }
}

// Remount on identity changes so no previous account's snapshot can render.
export function WorkspaceProvider({ children }) {
  const { user } = useAuth();
  return user ? createElement(Session, { key: user.id }, children) : children;
}

function Session({ children }) {
  const [state, setState] = useState({ ...empty, loading: true });
  const [active] = useState(() => {
    let current;
    return {
      cancel: () => current?.abort(),
      start() {
        current?.abort();
        current = new AbortController();
        return current;
      },
    };
  });
  const refresh = useCallback(async () => {
    const request = active.start();
    setState((previous) => ({ ...previous, loading: true, error: null }));
    try {
      const tasks = await loadTasks(request.signal);
      if (!request.signal.aborted) setState({ tasks, loading: false, error: null });
    } catch {
      if (!request.signal.aborted) setState({ ...empty, error: 'Could not load your workspace.' });
    }
  }, [active]);

  useEffect(() => {
    const timer = setTimeout(refresh, 0);
    window.addEventListener('focus', refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      active.cancel();
    };
  }, [active, refresh]);
  const value = useMemo(() => ({ ...state, refresh }), [state, refresh]);
  return createElement(Workspace.Provider, { value }, children);
}
