import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './model';

// One visible, authenticated poll per resource. Abort requests on route/account changes.
export function useSchoolFeed<T>(path: string, viewer: string | null, interval = 5000) {
  const [result, set] = useState<{ path: string; data?: T; error?: string }>({
    path,
  });
  const controller = useRef<AbortController | null>(null),
    mounted = useRef(false);
  const refresh = useCallback(async () => {
    if (!viewer || !mounted.current || document.hidden) return;
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    try {
      const data = await api<T>(path, undefined, c.signal, viewer);
      if (!c.signal.aborted) set({ path, data });
    } catch (e) {
      if (!c.signal.aborted)
        set((old) => ({
          path,
          data:
            old.path === path && ![401, 403, 404].includes((e as { status: number }).status)
              ? old.data
              : undefined,
          error: e instanceof Error ? e.message : 'Sem conexão com a escola.',
        }));
    } finally {
      if (controller.current === c) controller.current = null;
    }
  }, [path, viewer]);
  useEffect(() => {
    if (!viewer) return;
    mounted.current = true;
    void refresh();
    const wake = () => {
      if (!document.hidden) void refresh();
    };
    const timer = window.setInterval(() => {
      if (!document.hidden && !controller.current) void refresh();
    }, interval);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    window.addEventListener('prisma:sync-escola', wake);
    return () => {
      mounted.current = false;
      controller.current?.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('focus', wake);
      window.removeEventListener('prisma:sync-escola', wake);
    };
  }, [refresh, interval, viewer]);
  const accept = useCallback(
    (data: T) => {
      controller.current?.abort();
      if (mounted.current) set({ path, data });
    },
    [path],
  );
  return {
    accept,
    data: result.path === path ? result.data : undefined,
    error: result.path === path ? result.error : undefined,
    refresh,
  };
}
