import { useEffect, useState } from 'react';
import { aiApi } from '../api';

// Shared across components: the AI provider doesn't change while the app runs.
let cache = null;
let inflight = null;

export function useAiStatus() {
  const [status, setStatus] = useState(cache);
  useEffect(() => {
    if (cache) return undefined;
    let active = true;
    inflight = inflight || aiApi.status();
    inflight
      .then((s) => {
        cache = s;
        if (active) setStatus(s);
      })
      .catch(() => {
        inflight = null;
      });
    return () => {
      active = false;
    };
  }, []);
  return status;
}

/** Test helper. */
export function resetAiStatusCache() {
  cache = null;
  inflight = null;
}
