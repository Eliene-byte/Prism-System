import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { extname } from 'node:path';
import type { AddressInfo } from 'node:net';
import { compilePublicPack } from '../../scripts/pack-source.mjs';
import { createSchoolApi } from '../../server/api.mjs';

// One browser origin, two successive publications. B is the real compiled
// app. Keep just its public UI files in the fixture, not 17 duplicate books.
// No mutation of dist/ (the rest of the suite uses it concurrently).
export const oldEntry = '/assets/portal-11111111.js';
export const oldChat = '/assets/chat-11111111.js';
export const oldShell =
  '<!doctype html><html lang="pt-BR"><title>Edição A</title><h1>Portal anterior</h1><label>Exercício em andamento<input></label><script type="module" src="' +
  oldEntry +
  '"></script></html>';
const oldModule = 'export const edicao="anterior";';
const sheet = 'Ficha pública.',
  revised = 'Ficha da nova edição.';
export async function portalRelease(legacy = false) {
  const assets = new Map<string, Buffer>();
  for (const f of [
    ...(await readdir('dist/assets')).map((f) => '/assets/' + f),
    '/prisma.svg',
    '/manifest.webmanifest',
    '/prisma-192.png',
    '/prisma-512.png',
  ])
    assets.set(f, await readFile('dist' + f));
  const b = await readFile('dist/index.html', 'utf8');
  const runtime = await readFile('scripts/public-worker.js', 'utf8');
  const oldFiles = new Map([
    ['/', oldShell],
    [oldEntry, oldModule],
    [oldChat, oldModule],
    ['/folha.txt', sheet],
  ]);
  const current = new Map<string, Buffer | string>(assets);
  current.set('/', b);
  current.set('/folha.txt', sheet);
  const a = compilePublicPack(runtime, oldFiles),
    first = compilePublicPack(runtime, current);
  current.set('/folha.txt', revised);
  const second = compilePublicPack(runtime, current);
  const legacyScript = `const nameOfPack=${JSON.stringify(a.name)},paths=new Set(${JSON.stringify([...oldFiles.keys()])});
    self.addEventListener('install', e => e.waitUntil(caches.open(nameOfPack).then(c => c.addAll([...paths]))));
    self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
    self.addEventListener('fetch', e => { if (paths.has(new URL(e.request.url).pathname)) e.respondWith(caches.match(e.request, {cacheName:nameOfPack}).then(r=>r||fetch(e.request))); });`;
  const scripts = [legacy ? legacyScript : a.script, first.script, second.script];
  const state = { web: 0, worker: 0, status: 200, disconnected: false, brokenFile: false };
  const mime: Record<string, string> = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.png': 'image/png',
    '.webmanifest': 'application/manifest+json',
  };
  // Isolate school sessions as well: UI comparisons must not exhaust the
  // shared preview server's public demo limit or change production limits.
  const school = createSchoolApi({ filename: ':memory:' });
  const server = createServer(async (req, res) => {
    if (state.disconnected) {
      res.destroy();
      return;
    }
    if (await school.handle(req, res)) return;
    const path = new URL(req.url!, 'http://prisma.test').pathname;
    res.setHeader('Cache-Control', 'no-store');
    if (path === '/estudo-worker.js') {
      res.setHeader('Content-Type', 'text/javascript');
      res.end(scripts[state.worker]);
      return;
    }
    if (path === '/' || path === '/index.html') {
      res
        .writeHead(state.status, { 'Content-Type': 'text/html; charset=utf-8' })
        .end(state.status === 200 ? (state.web ? b : oldShell) : 'Resposta HTTP ' + state.status);
      return;
    }
    if (path === '/folha.txt') {
      res.end(
        state.brokenFile
          ? '<html>Deployment in progress</html>'
          : state.worker === 2
            ? revised
            : sheet,
      );
      return;
    }
    if (!state.web && [oldEntry, oldChat].includes(path)) {
      res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(oldModule);
      return;
    }
    const file = assets.get(path);
    if (file) {
      res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream');
      res.end(file);
      return;
    }
    res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    origin: 'http://127.0.0.1:' + (server.address() as AddressInfo).port,
    state,
    oldPack: a.name,
    newPack: first.name,
    nextPack: second.name,
    close: async () => {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      });
      school.close();
    },
  };
}
