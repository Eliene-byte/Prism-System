// All three memory tiers project to this type. Never index a serialized turn:
// sources, UI arguments, miniapp code and form state are not conversation text.
export type Passage = { n: number; ask: string; reply: string };
export const maxAskExcerpt = 180,
  maxReplyExcerpt = 320;
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const stop = new Set(
  (
    'a ao aos as com como da das de do dos e ela ele em essa esse esta este eu era foi foram ha isso ' +
    'ja la me meu minha na nas no nos nossa nosso o os ou para pela pelo por pode poderia qual quais que quem ' +
    'quero sao se sem ser seu sua seus suas serao sendo sobre tambem tem um uma voce'
  ).split(/\s+/),
);
// A few common ways people refer back to decisions in PT-BR. Concept keys
// exist only during ranking and never replace the speaker's original words.
const cues: Record<string, RegExp> = {
  prazo: /\b(prazo|entrega|entregar|data limite|vencimento|vence)\b/,
  custo: /\b(orcamento|custo|custa|gastar|gasto|preco)\b/,
  objetivo: /\b(meta|objetivo|proposito|finalidade)\b/,
  nome: /\b(nome|batiz\w*|apelido|denomin\w*)\b/,
  escolha: /\b(escolh\w*|decid\w*|decisao|optei|optamos)\b/,
};
function tokens(s: string): string[] {
  const v = fold(s);
  const terms = (v.match(/[\p{L}\p{N}]+/gu) || [])
    .filter((t) => !stop.has(t) && t.length <= 64)
    .map((t) => (t.length > 4 ? t.replace(/oes$/, 'ao').replace(/([^s])s$/, '$1') : t));
  for (const [key, cue] of Object.entries(cues)) if (cue.test(v)) terms.push('~' + key);
  return terms;
}
// Prefer explicitly stated goals, choices and corrections to incidental chatter.
function salience(s: string) {
  const v = fold(s);
  return (
    Number(
      /\b(lembre|guarde|anote|objetivo|meta|regra|combinamos|decidi\w*|decisao|escolh\w*|prefer\w*|prefiro|precisa ser|nao pode)\b/.test(
        v,
      ),
    ) *
      3 +
    Number(/\b(correcao|corrigindo|corrija|na verdade|em vez de|passa a ser)\b/.test(v)) * 4 +
    Number(/\d/.test(v))
  );
}

// A verbatim, contiguous window, with omissions marked. Scan overlapping word
// windows so a relevant measurement halfway through a long reply can survive.
function excerpt(raw: string, limit: number, weights?: Map<string, number>) {
  const s = raw.replace(/\s+/gu, ' ').trim();
  if (s.length <= limit) return s;
  const width = limit - 2;
  let best = '',
    top = -Infinity;
  for (let start = 0; start < s.length; ) {
    let end = Math.min(s.length, start + width);
    if (end < s.length && s[end] !== ' ') {
      const space = s.lastIndexOf(' ', end);
      if (space > start + width / 2) end = space;
      else if (/[\uD800-\uDBFF]/.test(s[end - 1])) end--;
    }
    const part = s.slice(start, end).trim();
    let score = salience(part) * 0.15 + Number(!start || /[.!?]/.test(s[start - 2] || ' ')) * 0.08;
    if (weights?.size)
      for (const t of new Set(tokens(part))) {
        const w = weights.get(t);
        if (w) score += 1 + w;
      }
    if (score > top) {
      top = score;
      best = (start ? '…' : '') + part + (end < s.length ? '…' : '');
    }
    if (end === s.length) break;
    const step = start + Math.floor(width / 2),
      space = s.indexOf(' ', step);
    start = space >= 0 && space < end ? space + 1 : step;
    if (/[\uDC00-\uDFFF]/.test(s[start])) start++;
  }
  return best;
}
export const extract = (p: Passage, weights?: Map<string, number>): Passage => ({
  n: p.n,
  ask: excerpt(p.ask, maxAskExcerpt, weights),
  reply: excerpt(p.reply, maxReplyExcerpt, weights),
});

// Hierarchical extractive summary: keep the endpoints and a small set of
// salient, non-redundant exchanges. No paraphrasing, mixing speakers or LLM call.
export function landmarks(notes: Passage[], keep: number): Passage[] {
  if (notes.length <= keep) return notes;
  const docs = notes.map((note) => ({
    note,
    terms: new Set(tokens(note.ask + ' ' + note.reply)),
    weight: salience(note.ask) + 0.5 * salience(note.reply),
  }));
  const picked = [docs[0], docs[docs.length - 1]],
    used = new Set([...picked[0].terms, ...picked[1].terms]);
  while (picked.length < keep) {
    let next,
      high = -Infinity;
    for (const doc of docs) {
      if (picked.includes(doc)) continue;
      let novel = 0;
      for (const term of doc.terms) if (!used.has(term)) novel++;
      const score = doc.weight + (3 * novel) / Math.max(1, doc.terms.size);
      if (score > high) {
        high = score;
        next = doc;
      }
    }
    if (!next) break;
    picked.push(next);
    for (const t of next.terms) used.add(t);
  }
  return picked.map((d) => d.note).sort((a, b) => a.n - b.n);
}

// BM25 over the *authorized suffix* only. Compute document frequencies for
// query terms, not an unbounded vocabulary or an index shared between profiles.
export function retrieve(
  ask: string,
  candidates: Passage[],
  count: number,
): (Passage & { matched: boolean })[] {
  if (!ask.trim() || !candidates.length) return [];
  const q = fold(ask),
    query = new Set(tokens(q)),
    df = new Map<string, number>();
  const addressed = Number(/\btroca\s+(?:n[º°.]?\s*)?(\d+)\b/.exec(q)?.[1]);
  let total = 0;
  const docs = candidates.map((p) => {
    const terms = tokens(p.ask + ' ' + p.reply),
      tf = new Map<string, number>();
    for (const t of terms) if (query.has(t)) tf.set(t, 1 + (tf.get(t) || 0));
    for (const t of tf.keys()) df.set(t, 1 + (df.get(t) || 0));
    total += terms.length;
    return { p, length: terms.length, tf };
  });
  const avg = Math.max(1, total / docs.length),
    weights = new Map<string, number>();
  for (const [term, freq] of df)
    weights.set(
      term,
      Math.log1p((docs.length - freq + 0.5) / (freq + 0.5)) * (term.startsWith('~') ? 0.4 : 1),
    );
  const ranked = docs
    .map(({ p, length, tf }) => {
      let score = p.n === addressed ? 1000 : 0;
      for (const [term, n] of tf)
        score += (weights.get(term)! * n * 2.2) / (n + 1.2 * (0.25 + (0.75 * length) / avg));
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.p.n - a.p.n);
  // A request for an overview has no necessary lexical overlap. Fall back to
  // representative landmarks; unrelated new questions don't inherit random notes.
  const overview =
    /\b(resum\w*|recapitul\w*|retom\w*|relembr\w*|continu\w*|combinamos|inicio|comeco|primeira troca)\b/.test(
      q,
    );
  const pool = ranked.map((x) => x.p);
  if (overview && pool.length < count) {
    const chronological = [...candidates].sort((a, b) => a.n - b.n);
    pool.push(...landmarks(chronological, count));
  }
  const matched = new Set(ranked.map((x) => x.p.n));
  const result: (Passage & { matched: boolean })[] = [],
    seen = new Set<string>();
  for (const p of pool) {
    const note = extract(p, weights),
      signature = note.ask + '\n' + note.reply;
    if (!seen.has(signature)) {
      result.push({ ...note, matched: matched.has(note.n) });
      seen.add(signature);
    }
    if (result.length === count) break;
  }
  return result;
}
