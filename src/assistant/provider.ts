import type { Offer } from './generative/tools';
import type { ToolProgress } from './generative/stream';
import type { View } from './generative/schema';
import type { AIMode } from './aiMode';
import { ChatCatalogue, readCards, fitRoute, maxInputChars, type Policy } from './modelRoute';
import { readChatStream } from './chatStream';
import { ordinaryChars, pageChars } from './output/limits';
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
    chat?: { catalogue: ChatCatalogue; priorities?: number[]; progress: (s: string) => void };
    offer?: Offer;
    onShape?: (shape: ToolProgress) => void;
    completeAtLimit?: (content: string) => boolean;
    onDispatch?: () => void;
    verify?: () => Promise<void>;
  },
): Promise<{ aiMode: AIMode; content: string; view?: View }> {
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
  const chat = options.chat,
    offer = chat && options.offer,
    toolChars = offer ? JSON.stringify(offer.definition).length : 0;
  const textLimit = chat && options.page && !offer ? pageChars : ordinaryChars;
  const mandatory = chat?.priorities?.length ? [messages[0], messages.at(-1)!] : messages;
  if (mandatory.reduce((sum, m) => sum + m.content.length, offer ? 160 : 0) > maxInputChars)
    throw new Error(
      'O envio ficou longo demais. Reduza a mensagem ou desmarque as fontes opcionais.',
    );
  await options.verify?.();
  signal.throwIfAborted();
  const cached = chat?.catalogue.read();
  const fit = (cards: ReturnType<typeof readCards>) =>
    fitRoute(cards, messages, options, !!chat, toolChars, chat?.priorities);
  let envelope = cached && fit(cached);
  if (!envelope) {
    // A longer follow-up can outgrow all cached cards. Refresh the public list
    // once if needed; no prompt has left the browser at this point.
    const cards = readCards((await json(await request('/models')))?.data);
    envelope = fit(cards);
    if (!envelope) {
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
  const { route, input } = envelope;
  const ids = route.ids;
  const res = await request('/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Title': 'Sistema Prisma' },
    body: JSON.stringify({
      ...(ids.length === 1 ? { model: ids[0] } : { models: ids }),
      messages: offer
        ? [
            {
              ...input[0],
              content:
                input[0].content +
                (route.tools
                  ? `\nNeste envio, a ferramenta ${offer.name} está disponível.`
                  : route.json
                    ? '\nNeste envio, use o formato JSON de argumentos descrito acima.'
                    : '\nNeste envio, o modelo não oferece ferramentas nem JSON: responda apenas em texto comum.'),
            },
            ...input.slice(1),
          ]
        : input,
      max_tokens: route.tokens,
      temperature: options.json && options.budget === 'standard' ? 0.55 : 0.2,
      horde: { availability_mode: 'fail_fast', trusted_workers: true, include_reasoning: false },
      ...(chat ? { stream: true } : {}),
      ...(route.tools && offer ? { tools: [offer.definition] } : {}),
      ...(route.json ? { response_format: { type: 'json_object' } } : {}),
      ...(route.effort ? { reasoning_effort: route.effort } : {}),
    }),
  });
  const adapter =
    offer && (route.tools || route.json) ? await import('./generative/stream') : undefined;
  signal.throwIfAborted();
  const response =
    chat && res.headers.get('content-type')?.split(';')[0].trim() === 'text/event-stream'
      ? await readChatStream(
          res,
          signal,
          chat.progress,
          offer && route.tools ? adapter?.toolStream(offer.name, options.onShape) : undefined,
          offer && route.json ? adapter?.projectStructure(offer.name, options.onShape) : undefined,
          textLimit,
        )
      : await json(res);
  const choice = response?.choices?.[0],
    msg = choice?.message,
    content = msg?.content;
  if (!ids.includes(response?.model) || !choice || (options.page && response.choices.length !== 1))
    throw new Error('A resposta não corresponde ao modelo solicitado. Nada foi substituído.');
  if (choice.finish_reason === 'content_filter' || msg?.refusal)
    throw new Error('O provedor não liberou esse conteúdo. Nada foi substituído.');
  if (offer && route.tools && Array.isArray(msg?.tool_calls) && msg.tool_calls.length) {
    const call = msg.tool_calls[0];
    if (
      response.choices.length !== 1 ||
      msg.tool_calls.length !== 1 ||
      msg.function_call ||
      (msg.role != null && msg.role !== 'assistant') ||
      !['tool_calls', 'length'].includes(choice.finish_reason) ||
      !adapter?.validCallId(call?.id) ||
      call.type !== 'function' ||
      call.function?.name !== offer.name ||
      typeof call.function.arguments !== 'string' ||
      call.function.arguments.length > 6000 ||
      (content != null && (typeof content !== 'string' || content.length > 6000))
    )
      throw Error('A ferramenta recebida não corresponde ao pedido. Nada foi executado.');
    if (choice.finish_reason === 'length')
      throw new OutputBudgetError(
        'O modelo atingiu o limite de saída antes de concluir a interface. Seu pedido foi preservado.',
      );
    let args: unknown;
    try {
      args = JSON.parse(call.function.arguments);
    } catch {
      throw Error('A ferramenta recebeu argumentos JSON incompletos. Nada foi executado.');
    }
    const view = await offer.decode(args);
    return { aiMode: options.aiMode, content: view.props.resumo, view };
  }
  if (
    !msg ||
    (msg.role != null && msg.role !== 'assistant') ||
    (msg.tool_calls != null && (!Array.isArray(msg.tool_calls) || msg.tool_calls.length)) ||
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
  if (typeof content !== 'string' || content.length > textLimit)
    throw new Error('A resposta tem formato ou tamanho incompatível. Nada foi substituído.');
  if (offer && route.json) {
    const raw = parseModelJson(content);
    if (
      raw &&
      typeof raw === 'object' &&
      'texto' in raw &&
      Object.keys(raw).length === 1 &&
      typeof raw.texto === 'string' &&
      raw.texto.trim()
    )
      return { aiMode: options.aiMode, content: raw.texto.trim() };
    const view = await offer.decode(raw);
    return { aiMode: options.aiMode, content: view.props.resumo, view };
  }
  return { aiMode: options.aiMode, content: content.trim() };
}
export function parseModelJson(content: string): unknown {
  try {
    return JSON.parse(content.replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1'));
  } catch {
    throw new Error('Não foi possível ler a resposta da IA. O conteúdo anterior não mudou.');
  }
}
