import { useState, useEffect } from 'react';
import api from '../api/client';

export function useEmailSupport() {
  const [status, setStatus] = useState('checking');
  useEffect(() => {
    const controller = new AbortController();
    api
      .get('/auth/options', { signal: controller.signal })
      .then(({ data }) => setStatus(data.data.emailEnabled ? 'enabled' : 'disabled'))
      .catch(() => {
        if (!controller.signal.aborted) setStatus('offline');
      });
    return () => controller.abort();
  }, []);
  return status;
}
