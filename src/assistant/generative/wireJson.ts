import type { ToolName } from './kinds';

// Safe for a fresh, manual content-only request, never another automatic POST.
export class InterfaceFormatError extends Error {}

// Only constructed for a finished choice from an authorized model and a known,
// offered tool. Carry its name, never the rejected arguments or the prompt.
export class InterfacePayloadError extends InterfaceFormatError {
  constructor(
    readonly tool: ToolName,
    limit = false,
  ) {
    super(
      (limit
        ? 'O modelo atingiu o limite de saída antes de concluir a interface.'
        : 'Os dados da interface vieram incompletos ou em um formato inválido.') +
        ' Nada foi executado. Seu pedido continua no campo de mensagem.',
    );
  }
}

// These inputs have already passed the per-offer wire length limit. Tolerate
// only presentation differences in a COMPLETE payload: one outer Markdown
// fence, or literal whitespace in an otherwise properly quoted JSON string.
// Never use the partial-JSON preview to infer a missing value, quote or brace.
export function parseInterfaceJson(wire: string): unknown {
  let source = wire.trim();
  if (source.startsWith('```') && source.endsWith('```')) {
    source = source
      .slice(3, -3)
      .replace(/^json(?=[\s{])/i, '')
      .trim();
  }
  try {
    return JSON.parse(source);
  } catch {
    let quoted = false,
      escaped = false,
      normalized = '';
    for (const ch of source) {
      if (quoted && !escaped && (ch === '\n' || ch === '\r' || ch === '\t')) {
        normalized += ch === '\n' ? '\\n' : ch === '\r' ? '\\r' : '\\t';
      } else {
        normalized += ch;
        if (escaped) escaped = false;
        else if (ch === '"') quoted = !quoted;
        else if (quoted && ch === '\\') escaped = true;
      }
    }
    if (normalized !== source) {
      try {
        return JSON.parse(normalized);
      } catch {
        /* Still not a complete JSON value. */
      }
    }
    // Do not expose parser exceptions: some engines include the actual data.
    throw new InterfaceFormatError(
      'Não foi possível ler a resposta da IA. O conteúdo anterior não mudou.',
    );
  }
}
