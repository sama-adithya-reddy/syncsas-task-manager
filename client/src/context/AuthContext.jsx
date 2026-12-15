import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { authApi } from '../api';
import { setUnauthorizedHandler, tokenStore } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // 'loading' while restoring a saved session, then 'authenticated' | 'unauthenticated'
  const [status, setStatus] = useState(() => (tokenStore.get() ? 'loading' : 'unauthenticated'));

  const clearSession = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setStatus('unauthenticated');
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

  const startSession = useCallback(({ user: u, token }) => {
    tokenStore.set(token);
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
      // Logging out is client-side for stateless JWTs; ignore network errors.
    }
    clearSession();
  }, [clearSession]);

  const value = useMemo(() => ({ user, status, login, register, logout }), [user, status, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
