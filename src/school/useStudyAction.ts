import { useEffect, useRef, useState } from 'react';
import { api } from './model';

// Keep a submitted answer private to the mounted account/route. An uncertain delivery is reconciled by reading the server.
export function useStudyAction<T>(viewer: string, refresh: () => Promise<void>) {
  const lock = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(
    () => () => {
      lock.current?.abort();
      lock.current = null;
    },
    [viewer],
  );
  async function run(path: string, body: Record<string, unknown>, done: (data: T) => void) {
    if (lock.current) return;
    const c = new AbortController();
    lock.current = c;
    setBusy(true);
    setError('');
    try {
      const data = await api<T>('/estudo/' + path, body, c.signal, viewer);
      if (!c.signal.aborted) done(data);
    } catch (e) {
      if (!c.signal.aborted) {
        setError(e instanceof Error ? e.message : 'Não foi possível registrar.');
        await refresh();
      }
    } finally {
      if (!c.signal.aborted) {
        lock.current = null;
        setBusy(false);
      }
    }
  }
  return { busy, error, run };
}
