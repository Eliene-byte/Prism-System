import { useEffect, useReducer, useState } from 'react';
import { dayKey, emptyAtlas, evolve, restore } from './engine';

const baseKey = 'sistema-prisma:atlas:v1';
function load(key: string) {
  try {
    return restore(JSON.parse(localStorage.getItem(key) || 'null'));
  } catch {
    return emptyAtlas();
  }
}
export function useAtlas(scope = '') {
  const key = scope ? `${baseKey}:${scope}` : baseKey;
  const [state, dispatch] = useReducer(evolve, key, load);
  const [persistent, setPersistent] = useState(true),
    [today, setToday] = useState(dayKey);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      setPersistent(true);
    } catch {
      setPersistent(false);
    }
  }, [state, key]);
  useEffect(() => {
    const refresh = () => setToday(dayKey());
    const next = new Date();
    next.setHours(24, 0, 0, 100);
    const timer = window.setTimeout(refresh, next.getTime() - Date.now());
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [today]);
  return { state, dispatch, persistent, today };
}
export type AtlasState = ReturnType<typeof useAtlas>;
