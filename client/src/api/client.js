import axios from 'axios';

// Non-secret restore marker only. Authentication lives in a host-only HttpOnly cookie.
localStorage.removeItem('taskflow.token');
export const TOKEN_KEY = 'taskflow.session-present';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: () => localStorage.setItem(TOKEN_KEY, crypto.randomUUID()),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/**
 * Base URL for API calls. In development it's '/api' (proxied by Vite). In
 * production VITE_API_URL points at the backend; a trailing slash or a missing
 * '/api' suffix is tolerated so a small typo doesn't break every request.
 */
export function resolveApiBaseUrl(raw) {
  const url = (raw || '').trim().replace(/\/+$/, '');
  if (!url) return '/api';
  return /\/api$/.test(url) ? url : `${url}/api`;
}

const api = axios.create({
  baseURL: resolveApiBaseUrl(import.meta.env.VITE_API_URL),
  withCredentials: true,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  config.headers['X-TaskFlow'] = 'browser';
  config.sessionMarker = tokenStore.get();
  return config;
});

// When any authenticated request comes back 401 (expired/invalid token),
// clear the matching browser session without touching a later login.
let onUnauthorized = () => {};
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const hadToken = error.config?.sessionMarker && error.config.sessionMarker === tokenStore.get();
    const isAuthAttempt = /\/auth\/(login|register)$/.test(error.config?.url || '');
    if (status === 401 && hadToken && !isAuthAttempt) onUnauthorized();
    return Promise.reject(error);
  },
);

/** Human-readable message from an API/network error. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.error?.message) return error.response.data.error.message;
  if (error?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  if (error?.request && !error?.response) return 'Cannot reach the server. Check your connection and try again.';
  return error?.message || fallback;
}

/** Field errors from a 400 response as { field: message }. */
export function getFieldErrors(error) {
  const details = error?.response?.data?.error?.details;
  if (!Array.isArray(details)) return {};
  return details.reduce((acc, d) => {
    if (d.field && !acc[d.field]) acc[d.field] = d.message;
    return acc;
  }, {});
}

export default api;
