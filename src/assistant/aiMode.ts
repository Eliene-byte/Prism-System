// These are study preferences, not provider IDs or paid subscriptions.
export const aiModes = {
  auto: {
    label: 'Auto',
    hint: 'No chat, reserva mais espaço para problemas em etapas e mantém as perguntas simples breves.',
  },
  rapido: {
    label: 'Rápido',
    hint: 'No chat, busca a menor fila entre os modelos que comportam a pergunta.',
  },
  pro: {
    label: 'Pro',
    hint: 'No chat, prioriza os recursos úteis à pergunta: análise, ferramentas ou espaço para escrever.',
  },
};
export type AIMode = keyof typeof aiModes;
export const isAIMode = (v: unknown): v is AIMode =>
  typeof v === 'string' && Object.hasOwn(aiModes, v);
export const readAIMode = (v: unknown): AIMode => (isAIMode(v) ? v : 'auto');
// The previous edition stored the provider ID. It proves the turn had a model,
// but was always selected automatically. Discard the ID when reading old data.
export function modeOfRecord(mode: unknown, legacy: unknown): AIMode | null {
  if (isAIMode(mode)) return mode;
  return mode === undefined &&
    typeof legacy === 'string' &&
    legacy.trim().length > 0 &&
    legacy.length <= 180
    ? 'auto'
    : null;
}
