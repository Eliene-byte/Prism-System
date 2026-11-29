// Looking for an existing registration does NOT opt a visitor into the offline download.
export const packScript = '/estudo-worker.js';
export const packPrefix = 'prisma-estudo-publico-';
// A few retired hashed chunks can coexist with the current complete pack.
export const isEditionCache = (name: string) =>
  name.startsWith(packPrefix) && /^[a-f0-9]{16}$/.test(name.slice(packPrefix.length));
export const ownsPack = (r?: ServiceWorkerRegistration) =>
  r?.active?.scriptURL === new URL(packScript, location.origin).href;

export function followPackUpdates() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  const check = async () => {
    if (!navigator.onLine) return;
    try {
      const r = await navigator.serviceWorker.getRegistration('/');
      if (r && ownsPack(r) && !r.installing) await r.update();
    } catch {
      // Offline, storage denied, or an incomplete deployment: leave the usable pack alone.
    }
  };
  if (document.readyState === 'complete') void check();
  else window.addEventListener('load', check, { once: true });
  window.addEventListener('online', check);
}
