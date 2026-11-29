import type { AIMessage } from './provider';
import type { AIMode } from './aiMode';
import { chatTasks, usefulRoom, type ChatTask } from './chatTask';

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
  task?: ChatTask;
};
type Route = {
  ids: string[];
  target: number;
  tokens: number;
  tools: boolean;
  json: boolean;
  effort?: 'none' | 'low' | 'medium';
};
// Auto keeps the opportunity for a visual answer in open conversation, but
// doesn't sacrifice a difficult explanation merely to send a tool schema.
export const ranksByTask = (p: Policy) => p.aiMode !== 'auto' || p.task === 'analysis';
const depth = (effort: Route['effort']) => (effort === 'medium' ? 2 : effort === 'low' ? 1 : 0);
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
      c.id.includes(':') || // The chat front rejects variant IDs, even in a list.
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
const room = (c: Card, input: number, extraChars: number) =>
  Math.floor(Math.min(c.output, c.context - input - Math.ceil(extraChars / 2)));
const wait = (a: Card, b: Card) => a.pressure - b.pressure || b.workers - a.workers;

// A card can fit the answer in text or JSON even when its native tool schema
// would consume too much of the window. Rank (model, wire format) together.
function matchTask(
  cards: Card[],
  input: number,
  mode: AIMode,
  task: ChatTask,
  compact: boolean,
  toolChars: number,
  jsonChars: number,
): Route | null {
  const target = compact ? (mode === 'rapido' ? 200 : 256) : chatTasks[task][mode];
  const wantsInterface = !compact && task === 'interface';
  type Option = { card: Card; tier: number; tokens: number; effort: Route['effort'] };
  const options: Option[] = [];
  for (const card of cards) {
    const offer = (tier: number, cost: number) => {
      const tokens = Math.min(target, room(card, input, cost));
      if (tokens < 200) return;
      // Reasoning shares max_tokens with the visible answer. Only request it
      // for analysis and with room left for the explanation or citations.
      let effort: Route['effort'] = card.reasoning ? 'none' : undefined;
      if (
        card.reasoning &&
        !compact &&
        task === 'analysis' &&
        tokens >= (mode === 'rapido' ? 768 : 1024)
      )
        effort = mode === 'pro' && tokens >= chatTasks.analysis.pro ? 'medium' : 'low';
      options.push({ card, tier, tokens, effort });
    };
    offer(0, 0);
    if (!compact && card.json && jsonChars) offer(1, jsonChars);
    if (!compact && card.tools && toolChars) offer(2, toolChars);
  }
  const useful = usefulRoom(target);
  const compare = (a: Option, b: Option) => {
    const channel = wantsInterface ? Number(b.tier > 0) - Number(a.tier > 0) : 0;
    const space = b.tokens - a.tokens;
    const analysis = depth(b.effort) - depth(a.effort);
    // Don't send a schema just to return a definition. In open conversation,
    // retain the option of a tool when it fits just as well.
    const plain =
      task === 'brief' || (task === 'analysis' && Math.max(a.tokens, b.tokens) < useful);
    const format = plain ? a.tier - b.tier : b.tier - a.tier;
    // Rápido needn't wait for the last few tokens. But when neither option
    // reaches the useful range, take the strongest fallback, not the first idle one.
    const enough = Math.min(a.tokens, b.tokens) >= useful;
    if (channel) return channel;
    if (mode === 'auto') {
      // Prefer a useful answer over reasoning on a cramped worker. Inside
      // that range favor analysis support; on a small pool use the best fit.
      const band = Number(b.tokens >= useful) - Number(a.tokens >= useful);
      return (
        band || (enough ? analysis || space : space || analysis) || wait(a.card, b.card) || format
      );
    }
    if (mode === 'rapido' && enough) return analysis || wait(a.card, b.card) || space || format;
    return (
      (mode === 'pro' ? analysis || space : space || analysis) || wait(a.card, b.card) || format
    );
  };
  options.sort(compare);
  const first = options[0];
  if (!first) return null;
  // Any listed model may serve. No near-misses and no mixed effort settings:
  // e.g. don't silently lose `none` by including a card without that control.
  const peers = options.filter((o) => compare(first, o) === 0 && o.effort === first.effort);
  return {
    ids: peers.slice(0, 3).map((o) => o.card.id),
    target,
    tokens: first.tokens,
    tools: first.tier === 2,
    json: first.tier === 1,
    effort: first.effort,
  };
}

export function selectRoute(
  cards: Card[],
  input: number,
  p: Policy,
  chat: boolean,
  toolChars = 0,
  jsonChars = 0,
): Route | null {
  if (chat && ranksByTask(p)) {
    const task =
      p.task ??
      (p.page
        ? 'page'
        : p.contentOnly
          ? 'document'
          : p.effort === 'low'
            ? 'analysis'
            : 'conversation');
    return matchTask(cards, input, p.aiMode, task, p.budget === 'compact', toolChars, jsonChars);
  }
  // Ordinary Auto turns can still return a spontaneous interactive view.
  // Non-conversational tools retain their own budgets and policy.
  const fast = p.aiMode === 'rapido',
    pro = p.aiMode === 'pro';
  function outputTarget(structured: boolean) {
    if (!chat) return p.budget === 'standard' && !fast ? 1024 : 512;
    if (structured) return chatTasks.interface.auto;
    if (p.budget === 'compact') return 256;
    if (p.page) return chatTasks.page.auto;
    if (p.contentOnly) return chatTasks[p.task ?? 'document'].auto;
    return chatTasks[p.task ?? 'conversation'].auto;
  }
  const formatTier = (c: Card) => {
    if (toolChars && c.tools && room(c, input, toolChars) >= 200) return 2;
    if ((jsonChars || p.json) && c.json && room(c, input, jsonChars) >= 200) return 1;
    return 0;
  };
  const budget = (c: Card) => {
    const tier = formatTier(c);
    return Math.floor(
      Math.min(
        outputTarget(!!tier && chat),
        room(c, input, tier === 2 ? toolChars : tier === 1 ? jsonChars : 0),
      ),
    );
  };
  const ranked = cards
    .filter((c) => budget(c) >= 200)
    .sort((a, b) => {
      const format = formatTier(b) - formatTier(a),
        capacity = budget(b) - budget(a),
        reason = Number(b.reasoning) - Number(a.reasoning),
        queue = wait(a, b);
      if (format) return format;
      if (fast) return queue || capacity;
      if (pro) return capacity || b.context - a.context || reason || queue;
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
            (!(first.reasoning && p.effort === 'low') || c.reasoning),
        )
        .slice(0, 3)
    : [first];
  return {
    ids: compatible.map((c) => c.id),
    target: outputTarget(!!formatTier(first) && chat),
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
  const adaptive = chat && ranksByTask(p);
  if (
    (full && !adaptive && !p.page && !p.contentOnly && !toolChars && !jsonChars) ||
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
  const base = best.route;
  const visual = (base.tools || base.json) && (!adaptive || p.task === 'interface');
  // For a per-question route, keep the output and useful analysis capability
  // attainable without optional turns. Surplus context and queue differences
  // alone aren't reasons to discard a relevant exchange.
  const reserve =
    adaptive && p.aiMode === 'pro'
      ? base.tokens
      : adaptive && p.aiMode === 'rapido'
        ? Math.min(base.tokens, usefulRoom(base.target))
        : adaptive || p.page || p.contentOnly || visual
          ? usefulRoom(base.tokens)
          : 0;
  const fits = ({ route }: NonNullable<typeof best>) =>
    route.tokens >= reserve &&
    (!visual || route.tools || route.json) &&
    (!adaptive || depth(route.effort) >= depth(base.effort));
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
