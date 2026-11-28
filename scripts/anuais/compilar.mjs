import catalog from '../../shared/colecao/catalogo.json' with { type: 'json' };
import legacy from '../../shared/colecao/volumes.json' with { type: 'json' };
import areas from '../../shared/colecao/anuais/porticos.json' with { type: 'json' };
import openers from '../../shared/colecao/anuais/aberturas.json' with { type: 'json' };
import closers from '../../shared/colecao/anuais/fechos.json' with { type: 'json' };
import archive from '../../shared/colecao/anuais/arquivo.json' with { type: 'json' };
import wheel from '../../shared/colecao/anuais/rodas.json' with { type: 'json' };
import { plan } from '../../shared/colecao/anuais/plano.mjs';
import { signAlt } from '../../shared/colecao/anuais/figuras.mjs';
import { transfer } from './transferencia.mjs';
import { context } from './folha.mjs';
import language from './portugues.mjs';
import math from './matematica.mjs';
import science from './ciencias.mjs';
import history from './historia.mjs';
import geography from './geografia.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const factories = [language, math, science, history, geography];
export function compile(id) {
  const e = catalog.find((x) => x.id === id),
    idx = plan(id),
    pages = [],
    early = e.stage === 'infantil',
    g = Number(id.split('-')[1]) + (e.stage === 'medio' ? 9 : 0);
  for (const [s, area] of idx.areas.entries())
    for (const ch of area.chapters)
      for (let n = ch.first; n <= ch.last; n++) {
        const j = n - ch.first,
          c = context(g, ch.index - 1, j);
        let page;
        if (early) {
          const w = wheel[id][n - 1];
          page = {
            kind: 'História para ler junto',
            title: w.title,
            lead: w.story,
            text: [],
            signs: w.signs,
            signAlt: signAlt(w.signs),
            invite: w.invite,
            tasks: [],
          };
          if (j === 0 || n === idx.total) {
            const cover = ch.index % 2 === 1;
            page.plate = cover ? e.cover : legacy[id].plate;
          }
        } else {
          const closing = e.stage === 'finais' && n === ch.last;
          if (closing || (j === 0 && (e.stage === 'finais' || ch.index === 1))) {
            const row = closing
              ? closers[id][ch.serial - 1]
              : e.stage === 'finais'
                ? openers[id][ch.serial - 1]
                : areas[id][s];
            const [title, lead, reading, q1, a1, q2, a2, archiveId] = row;
            page = {
              kind: closing ? 'Desafio de síntese' : 'Abertura de capítulo',
              title,
              lead,
              text: [reading],
              tasks: [
                { question: q1, answer: a1 },
                { question: q2, answer: a2 },
              ],
            };
            if (archiveId) {
              const entry = archive[archiveId];
              page.source = {
                label: `Para contextualizar · ${entry.source} (Wikipédia, revisão fixa)`,
                url: entry.url,
              };
            }
          } else page = factories[s](c);
          if (n !== 1 && !closing) page.extension = transfer(s, c);
          if (n === 1) page.plate = e.cover;
          if (n === idx.areas[2].first + 1) {
            page.plate = legacy[id].plate;
            page.look = legacy[id].look;
          }
          // At intervals, move from a worked question to an independent application. Keep both on paper.
          if (j === 0 || j % 5 === 2) {
            page.worked = page.tasks[0];
            page.tasks = page.tasks.slice(1);
          }
        }
        if (n === idx.total) {
          page.project = legacy[id].project;
          delete page.extension;
        }
        if (page.source) {
          page.sources = [page.source];
          delete page.source;
        }
        pages.push({ n, ...page });
      }
  if (pages.length !== idx.total) throw Error(`Paginação divergente: ${id}`);
  return { id, total: idx.total, areas: idx.areas, pages };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = new URL('../../public/leitura/', import.meta.url);
  mkdirSync(root, { recursive: true });
  for (const { id } of catalog) {
    const b = compile(id);
    writeFileSync(new URL(id + '.json', root), JSON.stringify(b));
    console.log(`${id}: ${b.total} fólios`);
  }
}
