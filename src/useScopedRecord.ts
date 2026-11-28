import { useEffect, useRef, useState } from 'react';

// The enclosing workspace remounts on identity change. Do not write on first
// render. A second tab's changes are read before applying a local edit.
export function useScopedRecord<T>(
  drafts: Map<string, unknown>,
  key: string,
  kind: 'localStorage' | 'sessionStorage',
  restore: (v: unknown) => T,
) {
  const read = () => restore(JSON.parse(window[kind].getItem(key) || 'null'));
  const [value, setValue] = useState<T>(() => {
    if (drafts.has(key)) return restore(drafts.get(key));
    try {
      return read();
    } catch {
      return restore(null);
    }
  });
  const current = useRef(value);
  const [persistent, setPersistent] = useState(!drafts.has(key));
  useEffect(() => {
    const refresh = (e: StorageEvent) => {
      if (!drafts.has(key) && (e.key === key || e.key === null))
        try {
          const next = read();
          current.current = next;
          setValue(next);
          setPersistent(true);
        } catch {
          setPersistent(false);
        }
    };
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [key, kind, restore, drafts]);
  function update(f: (old: T) => T, compactOnQuota?: (next: T) => T | undefined) {
    let prev = current.current;
    if (!drafts.has(key))
      try {
        prev = read();
      } catch {
        /* use session copy */
      }
    let next = f(prev);
    const save = (v: T) => window[kind].setItem(key, JSON.stringify(v));
    try {
      try {
        save(next);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'QuotaExceededError')) throw error;
        const smaller = compactOnQuota?.(next);
        if (smaller === undefined) throw error;
        save(smaller);
        next = smaller;
      }
      drafts.delete(key);
      setPersistent(true);
    } catch {
      drafts.set(key, next);
      setPersistent(false);
    }
    current.current = next;
    setValue(next);
    return next;
  }
  return { value, update, persistent };
}
