// Freeze only the public distribution. No runtime request, API response, answer or credential is added.
import { compilePublicPack } from './pack-source.mjs';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import manifest from '../shared/acervo.json' with { type: 'json' };
import books from '../shared/colecao/catalogo.json' with { type: 'json' };
import plates from '../shared/colecao/pranchas.json' with { type: 'json' };
const dirs = ['assets', 'images', 'materiais'];
const files = [
  'index.html',
  'prisma.svg',
  'manifest.webmanifest',
  'licencas/icones-chat.txt',
  'licencas/pdfjs.txt',
  'licencas/voz.txt',
  'licencas/tabelas.txt',
  'prisma-192.png',
  'prisma-512.png',
  ...books.flatMap((b) => [`livros/${b.id}.pdf`, `leitura/${b.id}.json`]),
  ...Object.keys(plates).map((k) => `pranchas/${k}.webp`),
  ...['boas-vindas', 'parear', 'contar', 'padrao', 'ritmo', 'tente', 'conseguiu'].map(
    (k) => `vozes/${k}.mp3`,
  ),
  ...manifest
    .filter((g) => g.recursos.filme)
    .flatMap((g) => ['webm', 'webp', 'vtt'].map((ext) => `filmes/${g.recursos.caderno}.${ext}`)),
  ...dirs.flatMap((dir) =>
    readdirSync(join('dist', dir))
      .sort()
      .map((f) => `${dir}/${f}`),
  ),
];
const runtime = readFileSync(new URL('./public-worker.js', import.meta.url), 'utf8');
function* contents() {
  for (const f of files) yield [f === 'index.html' ? '/' : '/' + f, readFileSync('dist/' + f)];
}
const { script, version } = compilePublicPack(runtime, contents());
writeFileSync('dist/estudo-worker.js', script);
console.log(`Pacote de estudo: ${files.length} arquivos públicos, ${version}.`);
