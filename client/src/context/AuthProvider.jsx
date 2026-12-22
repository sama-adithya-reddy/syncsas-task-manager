import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { authApi } from '../api';
import { setUnauthorizedHandler, tokenStore } from '../api/client';

import { AuthContext } from './AuthContext';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // 'loading' while restoring a saved session, then 'authenticated' | 'unauthenticated'
  const [status, setStatus] = useState(() => (tokenStore.get() ? 'loading' : 'unauthenticated'));

  const clearSession = useCallback(() => {
    toast.dismiss?.();
    tokenStore.clear();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  useEffect(() => {
    function switched(event) {
      if (event.key === 'taskflow.session-present') window.location.reload();
    }
    window.addEventListener('storage', switched);
    return () => window.removeEventListener('storage', switched);
  }, []);
  // Restore an existing session on first load.
  useEffect(() => {
    if (!tokenStore.get()) return undefined;
    let cancelled = false;
    authApi
      .me()
      .then(({ user: me }) => {
        if (cancelled) return;
        setUser(me);
        setStatus('authenticated');
      })
      .catch(() => {
        if (!cancelled) clearSession();
      });
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  // Expired/invalid token on any request -> sign out.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (tokenStore.get()) {
        clearSession();
        toast.error('Your session has expired. Please log in again.', { id: 'session-expired' });
      }
    });
    return () => setUnauthorizedHandler(() => {});
  }, [clearSession]);

  const startSession = useCallback(({ user: u }) => {
    tokenStore.set();
    setUser(u);
    setStatus('authenticated');
    return u;
  }, []);

  const login = useCallback(async (credentials) => startSession(await authApi.login(credentials)), [startSession]);
  const register = useCallback(async (details) => startSession(await authApi.register(details)), [startSession]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      toast.error('Could not confirm server logout. Retry before leaving this device.');
      return;
    }
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, setUser, clearSession, status, login, register, logout }),
    [user, clearSession, status, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
