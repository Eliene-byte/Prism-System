import type { AIMessage } from '../provider';
import type { Turn } from '../turn';
import { compatible, olderPassages, type Memory, type Scope } from './archive';
import { retrieve, type Passage } from './passages';

export function historyPacket(
  ask: string,
  turns: Turn[],
  m: Memory | undefined,
  scope: Scope,
  budget: number,
  recall: boolean,
) {
  const recent: AIMessage[] = [],
    excerpts: { note: Passage; user: string; assistant: string; priority: number }[] = [];
  let chars = 0,
    before = turns.length;
  while (before && recent.length < 6) {
    const t = turns[before - 1];
    if (!compatible(t, scope) || chars + t.ask.length + t.reply.length > Math.min(4000, budget))
      break;
    chars += t.ask.length + t.reply.length;
    recent.unshift({ role: 'user', content: t.ask }, { role: 'assistant', content: t.reply });
    before--;
  }
  // Reserve the literal tail first. Excerpts only use the remaining allowance.
  let room = Math.min(2200, budget - chars);
  if (recall && room > 0 && ask.trim()) {
    const ranked = retrieve(ask, [...olderPassages(turns, m, before, scope)], 4);
    for (const [rank, p] of ranked.entries()) {
      const user = `[Troca ${p.n} · trecho da pergunta] ${p.ask}`,
        assistant = `[Troca ${p.n} · trecho da resposta] ${p.reply}`;
      if (user.length + assistant.length > room) continue;
      room -= user.length + assistant.length;
      excerpts.push({
        note: p,
        user,
        assistant,
        priority: rank === 0 && p.matched ? 10 : 4 - rank,
      });
    }
  }
  excerpts.sort((a, b) => a.note.n - b.note.n);
  const pairs = recent.length / 2;
  return {
    messages: [
      ...excerpts.flatMap((x): AIMessage[] => [
        { role: 'user', content: x.user },
        { role: 'assistant', content: x.assistant },
      ]),
      ...recent,
    ],
    pairs,
    selected: excerpts.map((p) => p.note),
    // Retain the newest literal exchange and strongest match preferentially if
    // the actual model catalogue offers less space than the local preview.
    priorities: [
      ...excerpts.map((p) => p.priority),
      ...Array.from({ length: pairs }, (_, i) => (i === pairs - 1 ? 9 : 4 + i)),
    ],
  };
}
