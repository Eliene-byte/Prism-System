import type { AIMode } from '../assistant/aiMode';
import { stageSkills } from '../learning/curriculum';
import type { Evidence } from './evidence';
import { entriesFor, goals, validateBlocks, type Settings } from './plan';

import { complete, parseModelJson } from '../assistant/provider';
const system =
  'Você organiza estudos em português. Analise todos os indícios e a meta. Ausência de resposta não é erro. Leitura, montagem, entrega e treino pessoal não são notas escolares. Priorize revisões disponíveis, apoios e focos das devolutivas. Sem evidência, proponha exploração. Para a etapa escolhida, decida a ordem de TODAS as habilidades ofertadas, a estratégia inicial e como revisar cada uma. Responda apenas em JSON: {"blocos":[{"habilidade":"ID","entrada":"ESTRATÉGIA PERMITIDA","revisao":"recordar ou transferir"}]}. Use cada ID exatamente uma vez. Não escreva texto livre.';
export function studyPayload(settings: Settings, evidence: Evidence) {
  return {
    etapa: settings.stage,
    objetivo: goals[settings.goal],
    minutos_por_sessao: settings.minutes,
    intervalo_em_dias: settings.interval,
    habilidades: stageSkills(settings.stage).map((s) => ({
      id: s.id,
      titulo: s.title,
      caderno: s.lesson,
      entradas: entriesFor(s),
    })),
    indicios: evidence,
  };
}
export type Payload = ReturnType<typeof studyPayload>;
export async function generateBlocks(
  payload: Payload,
  signal: AbortSignal,
  aiMode: AIMode,
  onDispatch: () => void,
  verify?: () => Promise<void>,
) {
  const { content } = await complete(
    [
      { role: 'system', content: system },
      { role: 'user', content: JSON.stringify(payload) },
    ],
    signal,
    { json: true, aiMode, onDispatch, verify },
  );
  const value = parseModelJson(content) as { blocos?: unknown } | null;
  return { aiMode, blocks: validateBlocks(value?.blocos, payload.etapa) };
}
