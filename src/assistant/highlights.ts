import type { Source } from './research';

// A small, optional editorial layer. The model chooses passages, never CSS,
// HTML or offsets. Only verified ranges in the accepted answer are retained.
export const highlightLabels = {
  ideia: 'Ideia-chave',
  exemplo: 'Exemplo',
  passo: 'Próximo passo',
  alerta: 'Atenção',
} as const;
export type Tone = keyof typeof highlightLabels;
export type Highlight = { tone: Tone; start: number; end: number };
const limit = 4,
  maxPhrase = 96;
export const highlightInstruction =
  ' Se útil, termine a prosa com até 4 linhas “::grifo ideia: trecho exato”. ideia=amarelo, exemplo=azul, passo=verde, alerta=coral.';
const isTone = (s: unknown): s is Tone =>
  typeof s === 'string' && Object.hasOwn(highlightLabels, s);
const newBlock = /\n[\t ]*\r?\n|\n[\t ]*(?:[-*+]|\d{1,9}[.)])[\t ]+/;

// The same bounds apply to a restored (possibly malformed) local record. An
// invalid highlight must never invalidate the underlying answer or its history.
export function readHighlights(raw: unknown, text: string): Highlight[] | undefined {
  if (!Array.isArray(raw) || !raw.length) return;
  const found: Highlight[] = [];
  for (const r of raw.slice(0, 16)) {
    if (!r || !isTone(r.tone) || !Number.isSafeInteger(r.start) || !Number.isSafeInteger(r.end))
      continue;
    const { start, end, tone } = r;
    if (start < 0 || end > text.length || end <= start || end - start > maxPhrase) continue;
    const phrase = text.slice(start, end);
    if (
      !phrase.trim() ||
      /^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/u.test(phrase) ||
      /[\r\n\u0000-\u001f<>`$]|\[\d+\]|https?:\/\/|www\./i.test(phrase) ||
      !/[\p{L}\p{N}]/u.test(phrase)
    )
      continue;
    found.push({ tone, start, end });
  }
  const marks: Highlight[] = [];
  let room = Math.floor(text.trim().length / 3);
  for (const r of found.sort((a, b) => a.start - b.start)) {
    const last = marks.at(-1);
    if (last && (r.start < last.end || !newBlock.test(text.slice(last.end, r.start)))) continue;
    if (r.end - r.start > room) continue;
    marks.push(r);
    room -= r.end - r.start;
    if (marks.length === limit) break;
  }
  return marks.length ? marks : undefined;
}

// Only reserved lines at the end, with or without a blank separator. Leave
// mentions in the body and fenced verbatim examples untouched.
export function highlightFooter(raw: string) {
  const none = { text: raw, notes: [] as string[] };
  if (!raw.includes('::grifo ')) return none;
  const match = /(?:^|\r?\n)(::grifo [^\r\n]*(?:\r?\n::grifo [^\r\n]*)*)$/.exec(raw.trimEnd());
  if (!match) return none;
  const text = raw.slice(0, match.index).replace(/\r?\n[ \t]*$/, '');
  let fence = '';
  for (const line of text.split(/\r?\n/)) {
    const delimiter = /^ {0,3}(`{3,}|~{3,}|\$\$)(.*)$/.exec(line);
    if (!delimiter) continue;
    const [, mark, tail] = delimiter;
    if (fence) {
      if (mark[0] === fence[0] && mark.length >= fence.length && !tail.trim()) fence = '';
    } else if (mark !== '$$' || !tail.trim()) fence = mark;
  }
  return fence ? none : { text, notes: match[1].split(/\r?\n/, 16) };
}
export function locateHighlights(text: string, notes: string[]): Highlight[] | undefined {
  const ranges = [];
  for (const note of notes.slice(0, 16)) {
    const m = /^::grifo (\w+):[ \t]*(.+)$/u.exec(note);
    if (!m || !isTone(m[1])) continue;
    const phrase = m[2].trim();
    if (!phrase || phrase.length > maxPhrase) continue;
    const start = text.indexOf(phrase);
    if (start < 0 || start !== text.lastIndexOf(phrase)) continue; // never guess which occurrence
    ranges.push({ tone: m[1], start, end: start + phrase.length });
  }
  return readHighlights(ranges, text);
}

// A proofreader can change both spelling and length. Verify the selection in
// the model's original first, then carry its boundaries into the final text.
// Don't move the ink from a quoted spelling to a similar word elsewhere.
export function reviewedHighlights(
  original: string,
  notes: string[],
  text: string,
  review: (s: string) => string,
): Highlight[] | undefined {
  const marks = locateHighlights(original, notes);
  if (!marks || text === original) return marks;
  const aligned = marks.flatMap(({ start, end, tone }) => {
    const before = review(original.slice(0, start)),
      through = review(original.slice(0, end));
    if (!through.startsWith(before) || !text.startsWith(through)) return [];
    const value = through.slice(before.length),
      literal = original.slice(start, end);
    if (
      (value !== literal && value !== review(literal)) ||
      text.lastIndexOf(value) !== text.indexOf(value)
    )
      return [];
    return [{ tone, start: before.length, end: through.length }];
  });
  return readHighlights(aligned, text);
}

export type ProseRun = { value: string; tone?: Tone; source?: Source };
// Work in source offsets: the same word in a later list, code sample, or URL
// cannot accidentally inherit a mark. Citation links remain separate runs.
export function proseRuns(value: string, offset: number, marks?: Highlight[], sources?: Source[]) {
  const runs: ProseRun[] = [];
  for (const piece of sources ? value.split(/(\[[123]\])/g) : [value]) {
    if (!piece) continue;
    const source = /^\[[123]\]$/.test(piece) ? sources?.[Number(piece[1]) - 1] : undefined;
    let pos = 0;
    if (!source && offset >= 0 && marks) {
      for (const m of marks) {
        if (m.start < offset || m.end > offset + piece.length) continue;
        const a = m.start - offset,
          b = m.end - offset;
        if (a > pos) runs.push({ value: piece.slice(pos, a) });
        runs.push({ value: piece.slice(a, b), tone: m.tone });
        pos = b;
      }
    }
    if (pos < piece.length) runs.push({ value: piece.slice(pos), source });
    if (offset >= 0) offset += piece.length;
  }
  return runs;
}
