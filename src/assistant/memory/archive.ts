import { organization, type Organization } from './organization';
import { isUUID } from '../../trail/plan';
import { record, words } from '../artifacts';
import { readTurn, validStamp, type ChatTurn, type Turn } from '../turn';
import { extract, landmarks, maxAskExcerpt, maxReplyExcerpt, type Passage } from './passages';

import { archiveChars, pageBytes, pageSize, pack, openPage, type Page } from './pages';
export { openPage, pageSize } from './pages';

export const maxThreads = 12,
  hotLimit = 20;
const maxPages = 24,
  maxSpans = 32,
  notesPerSpan = 6;
export type Scope = {
  kind: 'livre' | 'estudo';
  device: boolean;
  schoolStamp: string;
  fromFile?: true;
};
type Span = Scope & { from: number; to: number; notes: Passage[] };
export type Memory = { v: 1; folded: number; title: string; pages: Page[]; spans: Span[] };
export type Thread = Organization & { id: string; turns: Turn[]; memory?: Memory };
export const turnCount = (t?: Thread) => (t?.memory?.folded || 0) + (t?.turns.length || 0);
export const firstPageTurn = (m: Memory) => m.folded - m.pages.length * pageSize + 1;
export const threadTitle = (t: Thread) => t.label || automaticTitle(t);
export function automaticTitle(t: Thread) {
  if (t.memory) return t.memory.title;
  const s = t.turns[0].ask.trim().replace(/\s+/g, ' ');
  return s.length > 72 ? s.slice(0, 71).trimEnd() + '…' : s;
}
// Creations promise to retain every version. Never silently distill an artifact.
export function studioFull(t: Thread, creating = false) {
  return turnCount(t) >= hotLimit && (creating || t.turns.some((p) => p.kind === 'artefato'));
}
const uint = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x > 0;
const scopeOf = (t: ChatTurn): Scope => ({
  kind: t.kind || 'estudo',
  device: t.device,
  schoolStamp: t.schoolStamp,
  ...(t.fromFile ? { fromFile: true as const } : {}),
});
export function compatible(
  t: Pick<Turn, 'kind' | 'device' | 'schoolStamp' | 'fromFile'>,
  s: Scope,
) {
  return (
    !t.fromFile &&
    (t.kind || 'estudo') === s.kind &&
    (!t.device || s.device) &&
    (!t.schoolStamp || t.schoolStamp === s.schoolStamp)
  );
}

// Binary carry over adjacent, equally sized runs. A span has ONE scope for
// every turn in its range, including those no longer among its landmarks.
// Never merge different provenance. Under fragmentation, forget an entire
// oldest prefix rather than deleting a barrier from the middle of the history.
function distill(spans: Span[], rows: ChatTurn[], first: number) {
  for (const [i, t] of rows.entries()) {
    const n = first + i;
    let span: Span = {
      ...scopeOf(t),
      from: n,
      to: n,
      notes: [extract({ n, ask: t.ask, reply: t.reply })],
    };
    for (;;) {
      const prev = spans.at(-1);
      if (
        !prev ||
        prev.to + 1 !== span.from ||
        prev.to - prev.from !== span.to - span.from ||
        prev.kind !== span.kind ||
        prev.device !== span.device ||
        prev.fromFile !== span.fromFile ||
        prev.schoolStamp !== span.schoolStamp
      )
        break;
      spans.pop();
      span = {
        ...span,
        from: prev.from,
        notes: landmarks([...prev.notes, ...span.notes], notesPerSpan),
      };
    }
    spans.push(span);
    if (spans.length > maxSpans) spans.shift();
  }
}
const memoryOf = (t: Thread): Memory =>
  t.memory ?? { v: 1, folded: 0, title: automaticTitle(t), pages: [], spans: [] };
function retirePage(spans: Span[], page: Page, first: number) {
  const rows = openPage(page);
  if (rows) distill(spans, rows, first);
  else spans.length = 0; // Cannot establish the scope of the missing range.
}
export function appendTurn(t: Thread, turn: Turn): Thread {
  const turns = [...t.turns, turn];
  if (studioFull(t, turn.kind === 'artefato'))
    throw Error(
      'Esta conversa de criação chegou a 20 trocas. Comece outra para manter todas as obras.',
    );
  if (turns.length <= hotLimit) return { ...t, turns };
  const rows = turns.slice(0, pageSize);
  if (!rows.every((r): r is ChatTurn => r.kind !== 'artefato'))
    throw Error('As obras desta conversa não podem ser compactadas.');
  const m = memoryOf(t);
  const pages = [...m.pages],
    next = pack(rows);
  const spans = [...m.spans];
  let first = firstPageTurn(m),
    size = pages.reduce((s, p) => s + p.data.length, 0);
  while (
    pages.length &&
    (!next || pages.length >= maxPages || size + next.data.length > archiveChars)
  ) {
    const oldest = pages.shift()!;
    retirePage(spans, oldest, first);
    size -= oldest.data.length;
    first += pageSize;
  }
  if (next) pages.push(next);
  else distill(spans, rows, m.folded + 1);
  return {
    ...t,
    turns: turns.slice(pageSize),
    memory: { ...m, folded: m.folded + pageSize, pages, spans },
  };
}

// One last, smaller checkpoint if the browser reports quota exhaustion. Keep
// the last three (or more) verbatim. Never touch other threads, teacher works,
// or the richer in-memory copy if the smaller write also fails.
export function compactOnQuota(book: Thread[]): Thread[] | undefined {
  const t = book[0];
  if (!t || !t.turns.every((p): p is ChatTurn => p.kind !== 'artefato')) return;
  const m = memoryOf(t),
    spans = [...m.spans];
  let turns = t.turns,
    folded = m.folded;
  for (const [i, page] of m.pages.entries())
    retirePage(spans, page, firstPageTurn(m) + i * pageSize);
  while (turns.length >= pageSize + 3) {
    distill(spans, turns.slice(0, pageSize), folded + 1);
    turns = turns.slice(pageSize);
    folded += pageSize;
  }
  if (!folded) return;
  const small: Thread = {
    ...t,
    turns,
    memory: {
      ...m,
      folded,
      pages: [],
      spans: spans.map((s) => ({ ...s, notes: landmarks(s.notes, 3) })),
    },
  };
  if (JSON.stringify(small).length < JSON.stringify(t).length) return [small, ...book.slice(1)];
}

function readMemory(v: unknown): Memory | undefined {
  if (
    !record(v) ||
    v.v !== 1 ||
    !uint(v.folded) ||
    v.folded > Number.MAX_SAFE_INTEGER - 2 * hotLimit ||
    v.folded % pageSize ||
    !words(v.title, 72) ||
    !Array.isArray(v.pages) ||
    v.pages.length > maxPages ||
    v.pages.length * pageSize > v.folded ||
    !Array.isArray(v.spans) ||
    v.spans.length > maxSpans
  )
    return;
  const pages: Page[] = [],
    spans: Span[] = [];
  let size = 0;
  for (const p of v.pages) {
    if (
      !record(p) ||
      !uint(p.bytes) ||
      p.bytes > pageBytes ||
      typeof p.data !== 'string' ||
      !p.data.length ||
      (size += p.data.length) > archiveChars ||
      p.data.length % 4 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(p.data)
    )
      return;
    pages.push({ bytes: p.bytes, data: p.data });
  }
  let end = v.folded - pages.length * pageSize;
  for (const s of [...v.spans].reverse()) {
    if (
      !record(s) ||
      (s.kind !== 'livre' && s.kind !== 'estudo') ||
      typeof s.device !== 'boolean' ||
      (s.fromFile !== undefined && s.fromFile !== true) ||
      !validStamp(s.schoolStamp) ||
      !uint(s.from) ||
      s.to !== end ||
      s.from > end ||
      !Array.isArray(s.notes) ||
      !s.notes.length ||
      s.notes.length > notesPerSpan
    )
      return;
    const notes: Passage[] = [];
    let prev = s.from - 1;
    for (const p of s.notes) {
      if (
        !record(p) ||
        !uint(p.n) ||
        p.n <= prev ||
        p.n > end ||
        !words(p.ask, maxAskExcerpt) ||
        !words(p.reply, maxReplyExcerpt)
      )
        return;
      notes.push({ n: p.n, ask: p.ask, reply: p.reply });
      prev = p.n;
    }
    spans.unshift({
      kind: s.kind,
      device: s.device,
      schoolStamp: s.schoolStamp,
      ...(s.fromFile ? { fromFile: true as const } : {}),
      from: s.from,
      to: end,
      notes,
    });
    end = s.from - 1;
  }
  return { v: 1, folded: v.folded, title: v.title, pages, spans };
}
export function restoreThreads(raw: unknown): Thread[] {
  const seen = new Set<string>();
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, maxThreads).flatMap((t): Thread[] => {
    if (
      !record(t) ||
      typeof t.id !== 'string' ||
      !isUUID(t.id) ||
      seen.has(t.id) ||
      !Array.isArray(t.turns) ||
      !t.turns.length ||
      t.turns.length > (t.memory === undefined ? 1024 : hotLimit)
    )
      return [];
    const turns = t.turns.map(readTurn);
    if (!turns.every((v): v is Turn => v !== null)) return [];
    if (turns.length > hotLimit) {
      // Repair a bounded, flat text history as well; legitimate legacy records
      // (up to 20) require no eager compression or write on mount.
      if (turns.some((p) => p.kind === 'artefato')) return [];
      seen.add(t.id);
      return [turns.reduce<Thread>(appendTurn, { id: t.id, turns: [], ...organization(t) })];
    }
    // A malformed/unknown archive cannot invalidate the recent turns.
    const memory = readMemory(t.memory);
    seen.add(t.id);
    return [{ id: t.id, turns, ...organization(t), ...(memory ? { memory } : {}) }];
  });
}

// Chronologically contiguous in all tiers; a gap or an incompatible turn
// terminates the traversal even if its words would perfectly match the query.
export function* olderPassages(
  turns: Turn[],
  m: Memory | undefined,
  before: number,
  s: Scope,
): Generator<Passage> {
  for (let i = before - 1; i >= 0; i--) {
    const t = turns[i];
    if (!compatible(t, s)) return;
    yield { n: (m?.folded || 0) + i + 1, ask: t.ask, reply: t.reply };
  }
  if (!m) return;
  for (let i = m.pages.length - 1; i >= 0; i--) {
    const rows = openPage(m.pages[i]);
    if (!rows) return;
    const first = firstPageTurn(m) + i * pageSize;
    for (let j = rows.length - 1; j >= 0; j--) {
      const t = rows[j];
      if (!compatible(t, s)) return;
      yield { n: first + j, ask: t.ask, reply: t.reply };
    }
  }
  for (let i = m.spans.length - 1; i >= 0; i--) {
    const span = m.spans[i];
    if (!compatible(span, s)) return;
    yield* [...span.notes].reverse();
  }
}
