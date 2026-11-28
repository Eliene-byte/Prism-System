// Freeze only the public distribution. No runtime request, API response, answer or credential is added.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const dirs = ['assets', 'images', 'materiais'];
const files = [
  'index.html',
  'prisma.svg',
  'manifest.webmanifest',
  'prisma-192.png',
  'prisma-512.png',
  ...dirs.flatMap((dir) =>
    readdirSync(join('dist', dir))
      .sort()
      .map((f) => `${dir}/${f}`),
  ),
];
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync('dist/' + f));
const version = hash.digest('hex').slice(0, 16);
const urls = files.map((f) => (f === 'index.html' ? '/' : '/' + f));
writeFileSync(
  'dist/estudo-worker.js',
  `const prefix='prisma-estudo-publico-',name=prefix+${JSON.stringify(version)},paths=new Set(${JSON.stringify(urls)});self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(name);try{await cache.addAll([...paths].map(path=>new Request(path,{credentials:'omit',cache:'reload'})));}catch(error){await caches.delete(name);throw error;}})()));self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==name)await caches.delete(k);await self.clients.claim();})()));self.addEventListener('fetch',event=>{const r=event.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin||u.search||!paths.has(u.pathname))return;event.respondWith((async()=>{const c=await caches.open(name);return (await c.match(u.pathname))||fetch(r);})());});`,
);
console.log(`Pacote de estudo: ${files.length} arquivos públicos, ${version}.`);
