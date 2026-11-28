/* Build prepends `prefix`, `nameOfPack`, `paths`. Opt-in public resources only. */
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(nameOfPack);
      try {
        await cache.addAll(
          [...paths].map((path) => new Request(path, { credentials: 'omit', cache: 'reload' })),
        );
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
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== nameOfPack) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
async function fromPack(request, path) {
  const cache = await caches.open(nameOfPack),
    hit = await cache.match(path);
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
  if (r.method === 'GET' && u.origin === self.location.origin && !u.search && paths.has(u.pathname))
    event.respondWith(fromPack(r, u.pathname));
});
