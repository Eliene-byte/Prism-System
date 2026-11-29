import {
  offered,
  jsonGuide,
  baseJsonGuide,
  authorJsonGuide,
  singleJsonGuide,
  type Offer,
  type ToolName,
} from './generative/kinds';
import {
  InterfaceFormatError,
  InterfacePayloadError,
  parseInterfaceJson,
} from './generative/wireJson';
import { authorArgs, argumentLimit } from './generative/miniLimits';
import type { ToolProgress } from './generative/stream';
import type { View } from './generative/schema';
import type { AIMode } from './aiMode';
import {
  ChatCatalogue,
  readCards,
  fitRoute,
  maxInputChars,
  ranksByTask,
  type Policy,
} from './modelRoute';
import { readChatStream } from './chatStream';
import { analysisChars, ordinaryChars, pageChars } from './output/limits';
import { usefulRoom } from './chatTask';
const base = 'https://oai.aihorde.net/v1';
export type AIMessage = { role: 'user' | 'assistant' | 'system'; content: string };
// Only a definite output limit/empty visible completion or an explicit anonymous
// length allowance refusal can qualify for an already consented compact request.
export class OutputBudgetError extends Error {}
export class ProviderUnavailable extends Error {}
// Some workers return message.content instead of the negotiated JSON wrapper,
// or alongside an unusable call. Never unwrap/salvage an argument fragment.
function independentText(value: unknown, limit = ordinaryChars): value is string {
  if (typeof value !== 'string' || value.length > limit || !value.trim()) return false;
  const s = value.trim();
  return (
    !/^(?:[\[{"}]|(?:`{3,}|~{3,})\s*(?:json\b|[\[{]))/i.test(s) &&
    !/["'](?:tool|props|arguments|tool_calls|function_call|texto)["']\s*:/i.test(s) &&
    !/[{,]\s*["'][\w-]+["']\s*:/.test(s)
  );
}
export async function complete(
  messages: AIMessage[],
  signal: AbortSignal,
  options: Policy & {
    chat?: { catalogue: ChatCatalogue; priorities?: number[]; progress: (s: string) => void };
    interfaces?: boolean;
    retryTool?: ToolName;
    onShape?: (shape: ToolProgress) => void;
    completeAtLimit?: (content: string) => boolean;
    onDispatch?: (space: { tokens: number; target: number }) => void;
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
    longText = !!chat && (options.page || options.contentOnly),
    interfaces = !!(chat && options.interfaces && !longText && options.budget !== 'compact'),
    only = interfaces ? options.retryTool : undefined;
  const descriptors = async () => (await import('./generative/tools')).interfaceTools();
  const mandatory = chat?.priorities?.length ? [messages[0], messages.at(-1)!] : messages;
  if (mandatory.reduce((sum, m) => sum + m.content.length, 0) > maxInputChars)
    throw new Error(
      'O envio ficou longo demais. Reduza a mensagem ou desmarque as fontes opcionais.',
    );
  signal.throwIfAborted();
  const cached = chat?.catalogue.read();
  const fit = async (cards: ReturnType<typeof readCards>) => {
    const plan = (cost: number, guide: string) =>
      fitRoute(
        cards,
        messages,
        options,
        !!chat,
        cost,
        chat?.priorities,
        interfaces ? guide.length : 0,
      );
    // A deliberate retry negotiates only the failed tool. Prefer a JSON-object
    // response to avoid the broken native argument channel. No replayed data,
    // silent second POST, or sending the request to a prose-only worker.
    if (only) {
      const guide = singleJsonGuide(only),
        scope = { only };
      const jsonPlan = plan(0, guide);
      if (jsonPlan?.route.json) return { ...jsonPlan, scope, guide, definitions: undefined };
      if (!cards.some((c) => c.tools)) return null;
      const definitions = (await descriptors()).definitions.filter((d) => d.function.name === only);
      const single = plan(JSON.stringify(definitions).length, guide);
      return single?.route.tools ? { ...single, scope, guide, definitions } : null;
    }
    // No SDK, schema serialization or tool definitions for a prose-only worker.
    const catalogue = interfaces && cards.some((c) => c.tools) ? await descriptors() : undefined;
    const full = plan(catalogue?.chars ?? 0, jsonGuide);
    if (!full) return null;
    let best = {
      ...full,
      scope: 'full' as Offer,
      guide: jsonGuide,
      definitions: catalogue?.definitions,
    };
    const wantsInterface = options.task === 'interface';
    if (
      interfaces &&
      cards.some((c) => c.json || c.tools) &&
      ((!full.route.tools && !full.route.json) ||
        (wantsInterface && full.route.tokens < usefulRoom(full.route.target)))
    ) {
      // Compare smaller offers locally, never by submitting trial jobs. Prefer
      // the full catalog on a tie; don't spend the program's space on schemas.
      for (const [scope, cost, guide, definitions] of [
        ['base', catalogue?.baseChars, baseJsonGuide, catalogue?.base],
        ['author', catalogue?.authorChars, authorJsonGuide, catalogue?.author],
      ] as const) {
        const small = plan(cost ?? 0, guide);
        if (!small || !(small.route.tools || small.route.json)) continue;
        if ((!best.route.tools && !best.route.json) || small.route.tokens > best.route.tokens)
          best = { ...small, scope, guide, definitions };
        if (!wantsInterface || best.route.tokens >= usefulRoom(best.route.target)) break;
      }
    }
    return best;
  };
  let envelope = cached && (await fit(cached));
  // A cached catalog that suited a short reply might have no useful route for
  // the next question. Recheck public metadata once, BEFORE sending any text.
  if (
    !envelope ||
    (options.task &&
      ranksByTask(options) &&
      options.budget !== 'compact' &&
      (envelope.route.tokens < usefulRoom(envelope.route.target) ||
        (options.task === 'interface' &&
          interfaces &&
          !(envelope.route.tools || envelope.route.json))))
  ) {
    await options.verify?.();
    signal.throwIfAborted();
    const cards = readCards((await json(await request('/models')))?.data);
    envelope = await fit(cards);
    if (!envelope) {
      chat?.catalogue.clear();
      throw new ProviderUnavailable(
        only
          ? 'Não há modelo disponível para refazer essa interface agora. Seu pedido não foi enviado.'
          : 'Não há modelo de chat gratuito disponível para esta ficha no momento. Nenhum resumo foi enviado.',
      );
    }
    chat?.catalogue.keep(cards);
  }
  // Both capability loading and the catalogue can yield. Check access after
  // fitting even on a warm catalogue, immediately before the single POST.
  signal.throwIfAborted();
  await options.verify?.();
  signal.throwIfAborted();
  options.onDispatch?.(envelope.route);
  const { route, input, scope, guide, definitions } = envelope;
  const ids = route.ids;
  const structuredJson = interfaces && route.json;
  const analysis = !!chat && options.task === 'analysis' && options.budget === 'standard';
  const proseLimit = longText ? pageChars : analysis ? analysisChars : ordinaryChars;
  // A longer explanation does not raise the wire/schema limits of a tool.
  const textLimit = structuredJson ? authorArgs + 80 : proseLimit;
  const res = await request('/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Title': 'Sistema Prisma' },
    body: JSON.stringify({
      ...(ids.length === 1 ? { model: ids[0] } : { models: ids }),
      messages: structuredJson
        ? [
            {
              ...input[0],
              content: guide + input[0].content,
            },
            ...input.slice(1),
          ]
        : input,
      max_tokens: route.tokens,
      temperature: options.json && options.budget === 'standard' ? 0.55 : 0.2,
      horde: { availability_mode: 'fail_fast', trusted_workers: true, include_reasoning: false },
      ...(chat ? { stream: true } : {}),
      ...(route.tools && definitions
        ? {
            tools: definitions,
            parallel_tool_calls: false,
          }
        : {}),
      ...(route.json ? { response_format: { type: 'json_object' } } : {}),
      ...(route.effort ? { reasoning_effort: route.effort } : {}),
    }),
  });
  const adapter =
    interfaces && (route.tools || route.json) ? await import('./generative/stream') : undefined;
  signal.throwIfAborted();
  const response =
    chat && res.headers.get('content-type')?.split(';')[0].trim() === 'text/event-stream'
      ? await readChatStream(
          res,
          signal,
          chat.progress,
          route.tools ? adapter?.toolStream(options.onShape, scope) : undefined,
          structuredJson ? adapter?.projectStructure(options.onShape, scope) : undefined,
          textLimit,
        )
      : await json(res);
  const choice = response?.choices?.[0],
    msg = choice?.message,
    content = msg?.content;
  if (
    !Array.isArray(response?.choices) ||
    !ids.includes(response?.model) ||
    !choice ||
    ((longText || interfaces) && response.choices.length !== 1)
  )
    throw new Error('A resposta não corresponde ao modelo solicitado. Nada foi substituído.');
  const nativeFinish =
    typeof choice.native_finish_reason === 'string'
      ? choice.native_finish_reason.toLowerCase()
      : '';
  if (
    choice.finish_reason === 'content_filter' ||
    nativeFinish === 'content_filter' ||
    msg?.refusal
  )
    throw new Error('O provedor não liberou esse conteúdo. Nada foi substituído.');
  // The Horde can include the backend's native finish alongside the generic
  // finish reason. An explicit cut never authorizes even parseable tool data.
  const cut =
    choice.finish_reason === 'length' ||
    ((route.tools || structuredJson || longText || analysis) &&
      ['length', 'max_tokens'].includes(nativeFinish));
  const plainAlternative = () =>
    independentText(content, proseLimit)
      ? { aiMode: options.aiMode, content: content.trim() }
      : undefined;
  if (route.tools && definitions && Array.isArray(msg?.tool_calls) && msg.tool_calls.length) {
    const call = msg.tool_calls[0];
    if (
      response.choices.length !== 1 ||
      msg.tool_calls.length !== 1 ||
      msg.function_call ||
      (msg.role != null && msg.role !== 'assistant') ||
      !['tool_calls', 'length'].includes(choice.finish_reason) ||
      !adapter?.validCallId(call?.id) ||
      call.type !== 'function' ||
      !offered(call.function?.name, scope) ||
      typeof call.function.arguments !== 'string' ||
      call.function.arguments.length > argumentLimit(call.function.name) ||
      (content != null && (typeof content !== 'string' || content.length > 6000))
    )
      throw Error('A ferramenta recebida não corresponde ao pedido. Nada foi executado.');
    if (cut) throw new InterfacePayloadError(call.function.name, true);
    let args: unknown;
    try {
      args = parseInterfaceJson(call.function.arguments);
    } catch {
      const text = plainAlternative();
      if (text) return text;
      throw new InterfacePayloadError(call.function.name);
    }
    const { decodeView } = await import('./generative/tools');
    try {
      const view = await decodeView(call.function.name, args);
      return { aiMode: options.aiMode, content: view.props.resumo, view };
    } catch (error) {
      if (error instanceof InterfaceFormatError) {
        const text = plainAlternative();
        if (text) return text;
      }
      throw error;
    }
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
    cut &&
    !(typeof content === 'string' && content.length <= 6000 && options.completeAtLimit?.(content))
  ) {
    if (only && structuredJson) throw new InterfacePayloadError(only, true);
    throw new OutputBudgetError(
      'O modelo atingiu o limite de saída antes de devolver uma resposta completa. Seu pedido foi preservado.',
    );
  }
  if (content === null || content === '' || (typeof content === 'string' && !content.trim()))
    throw new OutputBudgetError('O modelo terminou sem texto visível. Seu pedido foi preservado.');
  if (typeof content !== 'string' || content.length > textLimit)
    throw new Error('A resposta tem formato ou tamanho incompatível. Nada foi substituído.');
  if (structuredJson) {
    let raw: unknown;
    try {
      raw = parseInterfaceJson(content);
    } catch (error) {
      const text = plainAlternative();
      if (text) return text;
      if (only) throw new InterfacePayloadError(only);
      throw error;
    }
    if (independentText(raw, proseLimit)) return { aiMode: options.aiMode, content: raw.trim() };
    if (
      raw &&
      typeof raw === 'object' &&
      'texto' in raw &&
      Object.keys(raw).length === 1 &&
      typeof raw.texto === 'string' &&
      raw.texto.length <= proseLimit &&
      raw.texto.trim()
    )
      return { aiMode: options.aiMode, content: raw.texto.trim() };
    if (
      !raw ||
      typeof raw !== 'object' ||
      !('tool' in raw) ||
      !('props' in raw) ||
      !offered(raw.tool, scope) ||
      Object.keys(raw).length !== 2
    )
      throw new InterfaceFormatError(
        'A interface recebida não corresponde ao formato solicitado. Nada foi executado.',
      );
    const view = await (await import('./generative/tools')).decodeView(raw.tool, raw.props);
    return { aiMode: options.aiMode, content: view.props.resumo, view };
  }
  return { aiMode: options.aiMode, content: options.contentOnly ? content : content.trim() };
}
export function parseModelJson(content: string): unknown {
  try {
    return JSON.parse(content.replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1'));
  } catch {
    throw new Error('Não foi possível ler a resposta da IA. O conteúdo anterior não mudou.');
  }
}
