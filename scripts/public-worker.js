/* Build prepends `prefix`, `nameOfPack`, `boot`, `paths`. Opt-in public resources only. */
const previousBundles = prefix + 'bundles-anteriores';
const isBundle = (url) =>
  url.origin === self.location.origin &&
  !url.search &&
  /^\/assets\/[^/]+-[\w-]{8,}\.(?:js|css|svg|woff2|wasm)$/.test(url.pathname);

self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(nameOfPack);
      try {
        await cache.addAll(
          Array.from(
            paths,
            ([path, integrity]) =>
              new Request(path, { credentials: 'omit', cache: 'reload', integrity }),
          ),
        );
        const shell = await cache.match('/');
        const html = shell && (await shell.text());
        if (!html || !boot.every((url) => html.includes(`"${url}"`)))
          throw Error('Edição incompleta.');
        // No tab navigation: the new pack can take over even with another tab
        // open, but only after BOTH its document and its bundles are ready.
        await self.skipWaiting();
      } catch (error) {
        await caches.delete(nameOfPack);
        throw error;
      }
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter(
        (key) => key.startsWith(prefix) && key !== previousBundles && key !== nameOfPack,
      );
      // An open lesson may still import the preceding build's lazy chat chunk
      // after the host has retired it. Keep only its obsolete immutable files,
      // NOT a second copy of the books, old index, API or runtime requests.
      await caches.delete(previousBundles);
      const last = old.at(-1);
      if (last) {
        const source = await caches.open(last);
        try {
          const bundles = (await source.keys()).filter((req) => {
            const url = new URL(req.url);
            return isBundle(url) && !paths.has(url.pathname);
          });
          if (bundles.length) {
            const backup = await caches.open(previousBundles);
            for (const req of bundles) {
              const file = await source.match(req);
              if (file) await backup.put(req, file);
            }
          }
        } catch {
          // A full disk must not block the already complete new release.
          await caches.delete(previousBundles);
        }
      }
      for (const key of old) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
// Only the two public shell navigations revalidate. Never overwrite the frozen
// offline index with a network index whose hashed imports may not be installed.
async function openShell(request) {
  const saved = () => caches.match('/', { cacheName: nameOfPack });
  try {
    const live = await fetch(request, { cache: 'no-cache' });
    return live.status >= 500 ? (await saved()) || live : live;
  } catch (error) {
    const offline = await saved();
    if (offline) return offline;
    throw error;
  }
}
async function fromPack(request, path) {
  const hit = await caches.match(path, { cacheName: nameOfPack });
  if (!hit) return fetch(request);
  const range = request.headers.get('Range');
  if (!range || !/\.(webm|mp3|pdf)$/.test(path)) return hit;
  // Media and PDF clients can request one range from the frozen public file.
  const bytes = await hit.arrayBuffer(),
    size = bytes.byteLength,
    m = /^bytes=(\d*)-(\d*)$/.exec(range);
  const start = m?.[1] ? Number(m[1]) : Math.max(0, size - Number(m?.[2]));
  const end = m?.[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
  if (!m || (!m[1] && !m[2]) || !Number.isSafeInteger(start) || start > end)
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(bytes.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type':
        hit.headers.get('Content-Type') ||
        (path.endsWith('.mp3')
          ? 'audio/mpeg'
          : path.endsWith('.pdf')
            ? 'application/pdf'
            : 'video/webm'),
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
    },
  });
}
self.addEventListener('fetch', (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin || u.search) return;
  if (r.mode === 'navigate' && (u.pathname === '/' || u.pathname === '/index.html'))
    event.respondWith(openShell(r));
  else if (paths.has(u.pathname)) event.respondWith(fromPack(r, u.pathname));
  else if (isBundle(u))
    event.respondWith(
      caches.match(r, { cacheName: previousBundles }).then((hit) => hit || fetch(r)),
    );
});
