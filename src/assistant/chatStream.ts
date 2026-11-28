import { ordinaryChars } from './output/limits';
import type { toolStream } from './generative/stream';
// Horde SSE has keepalive comments while queued. Only report provider-supplied
// progress here. Partial content may still be filtered, diverge, lack citations
// or belong to a revoked session; it NEVER reaches the UI or history.
const invalid = () =>
  new Error(
    'A transmissão foi interrompida ou veio em um formato inesperado. Sua mensagem foi preservada.',
  );
export async function readChatStream(
  res: Response,
  signal: AbortSignal,
  progress: (p: string) => void,
  tools?: ReturnType<typeof toolStream>,
  jsonProgress?: (content: string) => Promise<void>,
  maxContent = ordinaryChars,
) {
  if (!res.body) throw invalid();
  const reader = res.body.getReader(),
    decoder = new TextDecoder();
  let fragment = '',
    data: string[] = [],
    content = '',
    model: unknown,
    sourceModel: string | undefined,
    finish: string | undefined,
    nativeFinish: string | undefined,
    done = false,
    bytes = 0,
    reported = '';
  const report = (s: string) => {
    if (s !== reported) {
      reported = s;
      progress(s);
    }
  };
  async function event() {
    if (!data.length) return;
    const text = data.join('\n');
    data = [];
    if (text === '[DONE]') {
      if (!finish) throw invalid();
      done = true;
      return;
    }
    let chunk;
    try {
      chunk = JSON.parse(text);
    } catch {
      throw invalid();
    }
    if (chunk?.error)
      throw new Error('A IA não concluiu a resposta. O trecho incompleto foi descartado.');
    if (chunk?.model != null) {
      if (typeof chunk.model !== 'string') throw invalid();
      if (sourceModel !== undefined && sourceModel !== chunk.model)
        throw new Error(
          'A transmissão não corresponde ao modelo solicitado. Nada foi substituído.',
        );
      sourceModel = chunk.model;
    }
    const choices = chunk?.choices;
    if (!Array.isArray(choices)) throw invalid();
    if (!choices.length && finish) return; // Optional usage event, not another choice.
    if (choices.length !== 1 || finish) throw invalid();
    const c = choices[0],
      d = c?.delta;
    if (
      !d ||
      typeof d !== 'object' ||
      (c.index != null && c.index !== 0) ||
      (d.role != null && d.role !== 'assistant') ||
      (d.tool_calls != null && !Array.isArray(d.tool_calls)) ||
      d.function_call ||
      d.refusal
    )
      throw invalid();
    if (d.tool_calls?.length) {
      if (!tools) throw invalid();
      await tools.append(d.tool_calls);
      signal.throwIfAborted();
      report('Montando a interface na conversa…');
    }
    if (d.content != null) {
      if (typeof d.content !== 'string' || content.length + d.content.length > maxContent)
        throw invalid();
      content += d.content;
      if (d.content) {
        await jsonProgress?.(content);
        report(jsonProgress ? 'Recebendo a resposta…' : 'A IA está escrevendo a resposta…');
      }
    }
    if (c.finish_reason != null) {
      if (typeof c.finish_reason !== 'string') throw invalid();
      finish = c.finish_reason;
      if (typeof c.native_finish_reason === 'string') nativeFinish = c.native_finish_reason;
      model = chunk.model;
    }
  }
  async function line(s: string) {
    if (!s) {
      await event();
      return;
    }
    if (s.startsWith(':') && !finish && !content) {
      const wait = /\bwait_time=(\d{1,3})\b/.exec(s);
      if (wait && +wait[1] > 0)
        report(`Na fila da IA · espera estimada pelo serviço: ${Number(wait[1])} s.`);
    } else if (s.startsWith('data:')) data.push(s.slice(5).trimStart());
  }
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    while (!done) {
      signal.throwIfAborted();
      const piece = await reader.read();
      signal.throwIfAborted();
      if (piece.done) {
        fragment += decoder.decode();
        if (fragment) await line(fragment.replace(/\r$/, ''));
        await event();
        break;
      }
      bytes += piece.value.byteLength;
      if (bytes > 2_000_000) throw invalid();
      const lines = (fragment + decoder.decode(piece.value, { stream: true })).split('\n');
      fragment = lines.pop()!;
      if (fragment.length > 65_536) throw invalid();
      for (const l of lines) {
        await line(l.replace(/\r$/, ''));
        if (done) break;
      }
    }
    if (!done || !finish) throw invalid();
    const calls = tools?.close();
    return {
      model,
      choices: [
        {
          finish_reason: finish,
          ...(nativeFinish ? { native_finish_reason: nativeFinish } : {}),
          message: { role: 'assistant', content, ...(calls ? { tool_calls: calls } : {}) },
        },
      ],
    };
  } finally {
    signal.removeEventListener('abort', cancel);
    cancel();
    reader.releaseLock();
  }
}
