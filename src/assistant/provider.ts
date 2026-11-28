const base = 'https://oai.aihorde.net/v1';
type Card = {
  id: string;
  owned_by: string;
  context_length: number;
  top_provider: { max_completion_tokens: number };
  x_horde: { workers: number; queued?: number };
  supported_parameters: string[];
};
export type AIMessage = { role: 'user' | 'assistant' | 'system'; content: string };
// Only a definite output limit/empty visible completion or an explicit anonymous
// length allowance refusal can qualify for an already consented compact request.
export class OutputBudgetError extends Error {}
export class ProviderUnavailable extends Error {}
export async function complete(
  messages: AIMessage[],
  signal: AbortSignal,
  options: {
    json?: boolean;
    budget?: 'standard' | 'compact';
    effort?: 'none' | 'low';
    completeAtLimit?: (content: string) => boolean;
    onModel?: (id: string) => void;
    verify?: () => Promise<void>;
  } = {},
) {
  // The Horde chat front's anonymous tier has no currency billing, key or account.
  // It refuses over-allowance requests. Never attach credentials, upgrade, follow
  // redirects, call a default model, or retry a submission in this transport.
  const common: RequestInit = {
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    signal,
  };
  async function json(path: string, init: RequestInit = {}) {
    const res = await fetch(base + path, { ...common, ...init });
    if (!res.ok) {
      if (
        options.budget === 'standard' &&
        res.status === 403 &&
        path === '/chat/completions' &&
        res.headers.get('x-should-retry') !== 'false'
      ) {
        const body = await res.json().catch(() => null);
        if (body?.error?.code === 'KudosUpfront')
          throw new OutputBudgetError(
            'O limite gratuito não comporta esta tentativa. Uma versão compacta pede menos tokens.',
          );
      }
      if (res.status === 429 || res.status === 503)
        throw new ProviderUnavailable(
          'A fila gratuita está ocupada ou sem computador disponível. Tente mais tarde; nenhum serviço pago foi acionado.',
        );
      throw new Error(
        res.status === 401 || res.status === 403
          ? 'O provedor não aceitou esta geração anônima. Nenhum serviço pago foi acionado.'
          : 'A AI Horde não conseguiu concluir o pedido. Tente novamente mais tarde.',
      );
    }
    try {
      return await res.json();
    } catch {
      throw new Error('Resposta ilegível do provedor. Nada foi substituído.');
    }
  }
  const size = messages.reduce((sum, m) => sum + m.content.length, 0);
  if (size > 20000)
    throw new Error('O envio ficou longo demais. Reduza a mensagem ou desmarque o histórico.');
  await options.verify?.();
  signal.throwIfAborted();
  const catalogue = await json('/models');
  const inputTokens = Math.ceil(size / 2) + messages.length * 4 + 16;
  const wanted = options.budget === 'standard' ? 1024 : 512;
  const budget = (c: Card) =>
    Math.floor(
      Math.min(wanted, c.top_provider?.max_completion_tokens, c.context_length - inputTokens),
    );
  const cards: Card[] = Array.isArray(catalogue?.data)
    ? catalogue.data.filter(
        (c: Card) =>
          c?.owned_by === 'aihorde' &&
          typeof c.id === 'string' &&
          c.id.length > 0 &&
          c.id.length <= 180 &&
          c.x_horde?.workers > 0 &&
          Number.isFinite(c.context_length) &&
          Number.isFinite(c.top_provider?.max_completion_tokens) &&
          budget(c) >= 200 &&
          Array.isArray(c.supported_parameters),
      )
    : [];
  const card = cards.sort(
    (a, b) =>
      (options.json
        ? Number(b.supported_parameters.includes('response_format')) -
          Number(a.supported_parameters.includes('response_format'))
        : 0) ||
      (options.budget
        ? Number(b.supported_parameters.includes('reasoning_effort')) -
            Number(a.supported_parameters.includes('reasoning_effort')) || budget(b) - budget(a)
        : 0) ||
      (a.x_horde.queued ?? Infinity) - (b.x_horde.queued ?? Infinity) ||
      b.x_horde.workers - a.x_horde.workers,
  )[0];
  if (!card)
    throw new ProviderUnavailable(
      'Não há modelo de chat gratuito disponível para esta ficha no momento. Nenhum resumo foi enviado.',
    );
  signal.throwIfAborted();
  await options.verify?.();
  signal.throwIfAborted();
  options.onModel?.(card.id);
  const response = await json('/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Title': 'Sistema Prisma' },
    body: JSON.stringify({
      model: card.id,
      messages,
      max_tokens: budget(card),
      temperature: options.json && options.budget === 'standard' ? 0.55 : 0.2,
      horde: { availability_mode: 'fail_fast', trusted_workers: true, include_reasoning: false },
      ...(options.json && card.supported_parameters.includes('response_format')
        ? { response_format: { type: 'json_object' } }
        : {}),
      ...(card.supported_parameters.includes('reasoning_effort')
        ? {
            reasoning_effort:
              options.budget === 'standard' && budget(card) >= 768
                ? (options.effort ?? 'none')
                : 'none',
          }
        : {}),
    }),
  });
  const choice = response?.choices?.[0],
    msg = choice?.message,
    content = msg?.content;
  if (response?.model !== card.id || !choice)
    throw new Error('A resposta não corresponde ao modelo solicitado. Nada foi substituído.');
  if (choice.finish_reason === 'content_filter' || msg?.refusal)
    throw new Error('O provedor não liberou esse conteúdo. Nada foi substituído.');
  if (
    !msg ||
    (msg.role != null && msg.role !== 'assistant') ||
    msg.tool_calls?.length ||
    msg.function_call ||
    !['stop', 'length'].includes(choice.finish_reason)
  )
    throw new Error(
      'O provedor não encerrou com uma resposta de texto válida. Nada foi substituído.',
    );
  if (
    choice.finish_reason === 'length' &&
    !(typeof content === 'string' && content.length <= 6000 && options.completeAtLimit?.(content))
  ) {
    throw new OutputBudgetError(
      'O modelo atingiu o limite de saída antes de devolver uma resposta completa. Seu pedido foi preservado.',
    );
  }
  if (content === null || content === '' || (typeof content === 'string' && !content.trim()))
    throw new OutputBudgetError('O modelo terminou sem texto visível. Seu pedido foi preservado.');
  if (typeof content !== 'string' || content.length > 6000)
    throw new Error('A resposta tem formato ou tamanho incompatível. Nada foi substituído.');
  return { model: card.id, content: content.trim() };
}
export function parseModelJson(content: string): unknown {
  try {
    return JSON.parse(content.replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1'));
  } catch {
    throw new Error('Não foi possível ler a resposta da IA. O conteúdo anterior não mudou.');
  }
}
