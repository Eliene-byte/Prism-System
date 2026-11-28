import { openPage, type Thread } from '../memory/archive';
import type { ChatTurn } from '../turn';
import { isLeaf } from './folio';

export type ReadingCopy = { pages: ChatTurn[]; index: number };
// For local reading/export only, never a source for continuation prompts.
// Summarized ranges are not silently represented as complete originals.
export function readingCopy(t: ChatTurn, thread?: Thread): ReadingCopy {
  if (!isLeaf(t) || !thread) return { pages: [t], index: 0 };
  const originals = new Map<number, ChatTurn>();
  for (const p of thread.memory?.pages ?? [])
    for (const row of openPage(p) ?? []) {
      if (isLeaf(row) && row.folio.series === t.folio.series) originals.set(row.folio.part, row);
    }
  for (const row of thread.turns)
    if (isLeaf(row) && row.folio.series === t.folio.series) originals.set(row.folio.part, row);
  originals.set(t.folio.part, t);
  const pages = [...originals.entries()].sort(([a], [b]) => a - b).map(([, row]) => row);
  return { pages, index: pages.indexOf(t) };
}
export function originalMarkdown(pages: ChatTurn[]) {
  return (
    pages
      .map((t) => {
        const refs = t.readings?.sources.map((s, i) => `[${i + 1}] ${s.title}: ${s.url}`) ?? [];
        return [
          ...(t.folio ? [`Parte ${t.folio.part}`, ''] : []),
          t.reply,
          ...(refs.length ? ['', 'Fontes consultadas:', ...refs] : []),
        ].join('\n');
      })
      .join('\n\n---\n\n') + '\n'
  );
}
export function downloadMarkdown(pages: ChatTurn[]) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(
      new Blob([originalMarkdown(pages)], { type: 'text/markdown;charset=utf-8' }),
    );
  try {
    a.href = url;
    a.download =
      pages.length > 1
        ? 'prisma-partes-disponiveis.md'
        : `prisma-${pages[0].folio ? `parte-${pages[0].folio.part}` : 'resposta'}.md`;
    document.body.append(a);
    a.click();
  } finally {
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}
