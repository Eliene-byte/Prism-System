import { ChatCatalogue, readCards, selectRoute, type Policy } from './modelRoute';
import { readChatStream } from './chatStream';
const base = 'https://oai.aihorde.net/v1';
export type AIMessage = { role: 'user' | 'assistant' | 'system'; content: string };
// Only a definite output limit/empty visible completion or an explicit anonymous
// length allowance refusal can qualify for an already consented compact request.
export class OutputBudgetError extends Error {}
export class ProviderUnavailable extends Error {}
export async function complete(
  messages: AIMessage[],
  signal: AbortSignal,
  options: Policy & {
    chat?: { catalogue: ChatCatalogue; progress: (s: string) => void };
    completeAtLimit?: (content: string) => boolean;
    onDispatch?: () => void;
    verify?: () => Promise<void>;
  },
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
  async function request(path: string, init: RequestInit = {}) {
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
    return res;
  }
  async function json(res: Response) {
    try {
      return await res.json();
    } catch {
      throw new Error('Resposta ilegível do provedor. Nada foi substituído.');
    }
  }
  const size = messages.reduce((sum, m) => sum + m.content.length, 0);
  if (size > 20000)
    throw new Error('O envio ficou longo demais. Reduza a mensagem ou desmarque o histórico.');
  const chat = options.chat;
  await options.verify?.();
  signal.throwIfAborted();
  const cached = chat?.catalogue.read();
  const input = Math.ceil(size / 2) + messages.length * 4 + 16;
  let route = cached && selectRoute(cached, input, options, true);
  if (!route) {
    // A longer follow-up can outgrow all cached cards. Refresh the public list
    // once if needed; no prompt has left the browser at this point.
    const cards = readCards((await json(await request('/models')))?.data);
    route = selectRoute(cards, input, options, !!chat);
    if (!route) {
      chat?.catalogue.clear();
      throw new ProviderUnavailable(
        'Não há modelo de chat gratuito disponível para esta ficha no momento. Nenhum resumo foi enviado.',
      );
    }
    chat?.catalogue.keep(cards);
    // The catalogue request is a network boundary: verify again immediately
    // before sending. With a warm catalogue we just performed this check.
    signal.throwIfAborted();
    await options.verify?.();
  }
  signal.throwIfAborted();
  options.onDispatch?.();
  const ids = route.ids;
  const res = await request('/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Title': 'Sistema Prisma' },
    body: JSON.stringify({
      ...(ids.length === 1 ? { model: ids[0] } : { models: ids }),
      messages,
      max_tokens: route.tokens,
      temperature: options.json && options.budget === 'standard' ? 0.55 : 0.2,
      horde: { availability_mode: 'fail_fast', trusted_workers: true, include_reasoning: false },
      ...(chat ? { stream: true } : {}),
      ...(route.json ? { response_format: { type: 'json_object' } } : {}),
      ...(route.effort ? { reasoning_effort: route.effort } : {}),
    }),
  });
  const response =
    chat && res.headers.get('content-type')?.split(';')[0].trim() === 'text/event-stream'
      ? await readChatStream(res, signal, chat.progress)
      : await json(res);
  const choice = response?.choices?.[0],
    msg = choice?.message,
    content = msg?.content;
  if (!ids.includes(response?.model) || !choice)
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
  return { aiMode: options.aiMode, content: content.trim() };
}
export function parseModelJson(content: string): unknown {
  try {
    return JSON.parse(content.replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1'));
  } catch {
    throw new Error('Não foi possível ler a resposta da IA. O conteúdo anterior não mudou.');
  }
}
