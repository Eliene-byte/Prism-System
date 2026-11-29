import { useSyncExternalStore } from 'react';
const query = '(max-width: 560px)';
const subscribe = (change: () => void) => {
  const mq = matchMedia(query);
  mq.addEventListener('change', change);
  return () => mq.removeEventListener('change', change);
};
// Render exactly one mode selector. On phones it moves to the header so the
// prompt and touch targets retain their width, including at 200% zoom.
export const useNarrowChat = () =>
  useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => false,
  );
