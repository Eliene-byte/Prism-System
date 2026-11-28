import type { AIMessage } from './provider';
import type { AIMode } from './aiMode';

type Card = {
  id: string;
  context: number;
  output: number;
  workers: number;
  pressure: number;
  reasoning: boolean;
  json: boolean;
  tools: boolean;
};
export type Policy = {
  aiMode: AIMode;
  budget?: 'standard' | 'compact';
  effort?: 'none' | 'low';
  json?: boolean;
  page?: boolean;
  contentOnly?: boolean;
};
// Keep only public routing metadata in memory in the mounted conversation room.
// No prompts, credentials, school records or answers belong in this cache.
export class ChatCatalogue {
  private snapshot?: { cards: Card[]; until: number };
  read() {
    return this.snapshot && Date.now() < this.snapshot.until ? this.snapshot.cards : undefined;
  }
  keep(cards: Card[]) {
    this.snapshot = cards.length ? { cards, until: Date.now() + 20_000 } : undefined;
  }
  clear() {
    this.snapshot = undefined;
  }
}
export function readCards(raw: unknown): Card[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.flatMap((c) => {
    if (
      c?.owned_by !== 'aihorde' ||
      typeof c.id !== 'string' ||
      !c.id.trim() ||
      c.id.length > 180 ||
      seen.has(c.id) ||
      !Number.isFinite(c.context_length) ||
      !Number.isFinite(c.top_provider?.max_completion_tokens) ||
      !Number.isFinite(c.x_horde?.workers) ||
      c.x_horde.workers < 1 ||
      !Array.isArray(c.supported_parameters)
    )
      return [];
    seen.add(c.id);
    return [
      {
        id: c.id,
        context: c.context_length,
        output: c.top_provider.max_completion_tokens,
        workers: c.x_horde.workers,
        pressure:
          Number.isFinite(c.x_horde.queued) && c.x_horde.queued >= 0
            ? c.x_horde.queued / c.x_horde.workers
            : Infinity,
        reasoning: c.supported_parameters.includes('reasoning_effort'),
        json: c.supported_parameters.includes('response_format'),
        tools: c.supported_parameters.includes('tools'),
      },
    ];
  });
}
export function selectRoute(
  cards: Card[],
  input: number,
  p: Policy,
  chat: boolean,
  toolChars = 0,
  jsonChars = 0,
) {
  const fast = p.aiMode === 'rapido',
    pro = p.aiMode === 'pro';
  function outputTarget(structured: boolean) {
    if (!chat) return p.budget === 'standard' && !fast ? 1024 : 512;
    // Before the answer we cannot know which interface will be chosen. Only
    // Pro asks for the extra output room for a larger authored program.
    if (structured) return fast ? 512 : pro ? 2560 : 1024;
    if (fast && p.budget === 'compact') return 200;
    if ((p.page || p.contentOnly) && p.budget !== 'compact') return fast ? 768 : pro ? 3072 : 2048;
    if (fast || p.budget === 'compact') return 256; // One complete idea, up to 45 words.
    if (pro) return 1024;
    return p.effort === 'low' ? 768 : 512; // Room for analysis or source citations when needed.
  }
  const room = (c: Card, chars: number) =>
    Math.min(c.output, c.context - input - Math.ceil(chars / 2));
  const formatTier = (c: Card) => {
    if (toolChars && c.tools && room(c, toolChars) >= 200) return 2;
    if ((jsonChars || p.json) && c.json && room(c, jsonChars) >= 200) return 1;
    return 0;
  };
  const budget = (c: Card) => {
    const tier = formatTier(c);
    return Math.floor(
      Math.min(
        outputTarget(!!tier && chat),
        room(c, tier === 2 ? toolChars : tier === 1 ? jsonChars : 0),
      ),
    );
  };
  // Beyond this tier, a still bigger context need not mean a longer wait for Pro.
  const contextTier = (c: Card) => (chat ? Math.min(c.context, 32768) : c.context);
  const ranked = cards
    .filter((c) => budget(c) >= 200)
    .sort((a, b) => {
      const format = formatTier(b) - formatTier(a),
        capacity = budget(b) - budget(a),
        reason = Number(b.reasoning) - Number(a.reasoning),
        queue = a.pressure - b.pressure || b.workers - a.workers;
      if (format) return format;
      if (fast) return queue || capacity;
      if (pro) return capacity || contextTier(b) - contextTier(a) || reason || queue;
      if (chat) return capacity || (p.effort === 'low' ? reason : 0) || queue || reason;
      return (p.budget ? reason || capacity : 0) || queue;
    });
  const first = ranked[0];
  if (!first) return null;
  const tokens = budget(first);
  // The front can dispatch ONE job to the first available eligible worker in
  // the list. Never race several POSTs, change provider or silently retry.
  const compatible = chat
    ? ranked
        .filter(
          (c) =>
            budget(c) >= tokens &&
            formatTier(c) === formatTier(first) &&
            (!pro || contextTier(c) >= contextTier(first)) &&
            (!(first.reasoning && (pro || p.effort === 'low')) || c.reasoning) &&
            (!fast || c.pressure <= first.pressure + 1),
        )
        .slice(0, 3)
    : [first];
  return {
    ids: compatible.map((c) => c.id),
    tokens,
    tools: formatTier(first) === 2,
    json: formatTier(first) === 1,
    effort: compatible.every((c) => c.reasoning)
      ? p.budget === 'standard' && tokens >= 768
        ? pro && !p.json
          ? 'low'
          : (p.effort ?? 'none')
        : 'none'
      : undefined,
  };
}

export const maxInputChars = 20_000;
// Plan locally, before the single POST. Only pairs explicitly designated by the
// chat planner are optional; system rules, selected evidence and the current
// question (including a synthesis question) cannot be truncated or substituted.
export function fitRoute(
  cards: Card[],
  messages: AIMessage[],
  p: Policy,
  chat: boolean,
  toolChars: number,
  priorities?: number[],
  jsonChars = 0,
) {
  const attempt = (input: AIMessage[]) => {
    const size = input.reduce((n, m) => n + m.content.length, 0);
    if (size > maxInputChars) return null;
    const tokens = Math.ceil(size / 2) + input.length * 4 + 16;
    const route = selectRoute(
      cards,
      tokens,
      p,
      chat,
      toolChars,
      size + jsonChars <= maxInputChars ? jsonChars : Infinity,
    );
    return route && { route, input };
  };
  const full = attempt(messages);
  if (
    (full && !p.page && !p.contentOnly && !toolChars && !jsonChars) ||
    !chat ||
    !priorities?.length ||
    messages.length !== 2 + priorities.length * 2 ||
    messages[0].role !== 'system' ||
    messages.at(-1)?.role !== 'user' ||
    !priorities.every(
      (_, i) => messages[1 + 2 * i].role === 'user' && messages[2 + 2 * i].role === 'assistant',
    )
  )
    return full;
  const selected = new Set<number>();
  const build = () => [
    messages[0],
    ...messages.slice(1, -1).filter((_, i) => selected.has(Math.floor(i / 2))),
    messages.at(-1)!,
  ];
  let best = attempt(build());
  if (!best) return full;
  // Optional history must not displace a feasible interface contract, or
  // consume nearly the entire budget for a page / structured answer.
  // Folio checkpoints have no priorities and never enter this pruning path.
  const visual = !!(toolChars || jsonChars) && (best.route.tools || best.route.json);
  const reserve = p.page || p.contentOnly || visual ? Math.ceil(best.route.tokens * 0.75) : 0;
  const fits = ({ route }: NonNullable<typeof best>) =>
    route.tokens >= reserve && (!visual || route.tools || route.json);
  if (full && fits(full)) return full;
  for (const { i } of priorities
    .map((weight, i) => ({ weight, i }))
    .sort((a, b) => b.weight - a.weight)) {
    selected.add(i);
    const plan = attempt(build());
    if (plan && fits(plan)) best = plan;
    else selected.delete(i);
  }
  return best;
}
