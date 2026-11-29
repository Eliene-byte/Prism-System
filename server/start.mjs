import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, sep, extname } from 'node:path';
import { createSchoolApi } from './api.mjs';
const root = resolve('dist');
if (!existsSync(resolve(root, 'index.html')))
  throw new Error('Execute npm run build antes de iniciar.');
const api = createSchoolApi(),
  mime = {
    '.html': 'text/html; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.webmanifest': 'application/manifest+json',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.wasm': 'application/wasm',
    '.gz': 'application/gzip',
    '.webm': 'video/webm',
    '.mp3': 'audio/mpeg',
    '.vtt': 'text/vtt; charset=utf-8',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
    '.pdf': 'application/pdf',
    '.zip': 'application/zip',
  };
const app = createServer(async (req, res) => {
  if (await api.handle(req, res)) return;
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405).end();
    return;
  }
  try {
    let pathname = decodeURIComponent(new URL(req.url, 'http://prisma.invalid').pathname);
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + sep)) throw Error();
    const stat = statSync(file);
    if (!stat.isFile()) throw Error();
    res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Cache-Control',
      pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    );
    if (['.webm', '.mp3', '.pdf'].includes(extname(file))) {
      const size = stat.size;
      res.setHeader('Accept-Ranges', 'bytes');
      const range = req.headers.range;
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        const start = match?.[1] ? Number(match[1]) : Math.max(0, size - Number(match?.[2]));
        const end = match?.[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
        if (!match || (!match[1] && !match[2]) || start > end || start >= size) {
          res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end();
          return;
        }
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${size}`,
          'Content-Length': end - start + 1,
        });
        if (req.method === 'HEAD') res.end();
        else
          createReadStream(file, { start, end })
            .on('error', () => res.destroy())
            .pipe(res);
        return;
      }
    }
    res.setHeader('Content-Length', stat.size);
    if (req.method === 'HEAD') res.end();
    else
      createReadStream(file)
        .on('error', () => res.destroy())
        .pipe(res);
  } catch {
    res.writeHead(404).end('Não encontrado.');
  }
});
app.listen(Number(process.env.PORT || 5173), '0.0.0.0', () =>
  console.log('Sistema Prisma disponível na porta', app.address().port),
);
process.on('SIGTERM', () =>
  app.close(() => {
    api.close();
    process.exit(0);
  }),
);
