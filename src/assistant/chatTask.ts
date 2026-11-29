import type { Inquiry } from './inquiry';
import { requestedContent } from './output/content';

// Output goals, not model ratings or minimum admission requirements. These are
// deliberately bounded: the anonymous service can refuse a large allowance.
export const chatTasks = {
  brief: { label: 'resposta breve', auto: 512, rapido: 256, pro: 512 },
  conversation: { label: 'explicação', auto: 512, rapido: 512, pro: 1024 },
  analysis: { label: 'análise ou síntese', auto: 2048, rapido: 1024, pro: 3072 },
  interface: { label: 'recurso interativo', auto: 1024, rapido: 1536, pro: 3072 },
  page: { label: 'seção do caderno', auto: 2048, rapido: 768, pro: 3072 },
  document: { label: 'texto ou arquivo completo', auto: 2048, rapido: 3072, pro: 4096 },
} as const;
export type ChatTask = keyof typeof chatTasks;
export const usefulRoom = (target: number) => Math.ceil(target * 0.75);

const normalized = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export const prefersBriefText = (ask: string) =>
  /\b(?:em (?:uma|1) (?:unica )?(?:frase|linha)|resposta (?:curta|breve)|so uma pista|(?:so|apenas|somente) o (?:resultado|numero))\b/.test(
    normalized(ask),
  );

// One relevant check, rather than a long rubric on every turn. Only the current
// question sets the focus; never interpolate matches as system instructions.
const checks = {
  decision:
    'Compare pelo mesmo critério. Se houver uma escolha, recomende com base nos dados e diga quando ela mudaria.',
  calculation:
    'Mostre a conta decisiva com unidades; confira o resultado por estimativa ou substituição.',
  debugging:
    'Ligue o sintoma à causa provável. Dê a correção mínima e um teste que a distinga de outra hipótese.',
  planning:
    'Entregue etapas executáveis na ordem necessária; confira se cabem no prazo e nos recursos informados.',
} as const;
function focusFor(q: string): keyof typeof checks | undefined {
  if (
    /\b(?:depur(?:e|ar)|debug(?:ar)?|stack trace|typeerror|referenceerror)\b/.test(q) ||
    (/\b(?:erro|bug|falha|corrij[ao]|corrigir)\b/.test(q) &&
      /\b(?:funcao|codigo|programa|teste|script|componente)\b/.test(q))
  )
    return 'debugging';
  if (
    /\b(?:compare|comparar|compensa|vale (?:mais )?a pena|ponto de equilibrio|qual escolher|vantagens e desvantagens)\b/.test(
      q,
    )
  )
    return 'decision';
  if (/\b(?:calcule|calcular|recalcule|estime|quanto (?:custa|sobra|rende)|qual o total)\b/.test(q))
    return 'calculation';
  if (/\b(?:planeje|(?:monte|elabore|organize|faca) (?:um |o )?(?:plano|cronograma))\b/.test(q))
    return 'planning';
}

// This hint changes the resource trade-off, not the authorized output, tool
// name or search decision. In particular, "what is HTML?" is not a website.
// Never classify the concatenated prompt (which can include private records,
// retrieved turns, tool definitions or external excerpts).
export function taskForQuestion(
  ask: string,
  format: 'direct' | 'content' | 'page',
  plan: Pick<Inquiry, 'approach' | 'searchFirst'>,
  retryInterface = false,
): ChatTask {
  if (format === 'page') return 'page';
  if (format === 'direct' && retryInterface) return 'interface';
  if (format === 'direct' && plan.searchFirst) return 'analysis';
  const q = normalized(ask);
  if (format === 'content' && requestedContent(ask) === 'document') return 'document';
  // Prefer a structured channel for a request to make a control, not simply
  // because a question mentions a graph. The model still chooses the tool.
  const buildControl =
    /\b(?:crie|criar|faca|monte|gere|programe|quero|preciso de|construa|desenvolva|mostre) (?:para mim )?(?:(?:um|uma|o|a|meu|minha) )?(?:miniapp|aplicativo|simulador|calculadora|quiz|formulario|grafico|diagrama|mapa|interface interativa)\b/;
  const adjust =
    /\b(?:quero|gostaria de|preciso) (?:poder )?(?:ajustar|variar|simular|testar diferentes)\b/;
  if (
    format === 'direct' &&
    !/\b(?:nao quero|sem) (?:um |uma )?(?:interface|miniapp|grafico|aplicativo)\b/.test(q) &&
    (buildControl.test(q) || adjust.test(q))
  )
    return 'interface';
  if (prefersBriefText(ask) || plan.approach === 'pista') return 'brief';
  if (
    focusFor(q) ||
    ['comparar', 'etapas', 'desafio'].includes(plan.approach) ||
    /\b(?:analise|compare|diferencie|justifique|demonstre|resolva|investigue|argumente|prove|avalie|passo a passo|em (?:detalhes|profundidade))\b/.test(
      q,
    )
  )
    return 'analysis';
  return /^(?:o que (?:e|sao|significa)|quem (?:e|foi)|quanto (?:e|sao)|qual (?:e|foi)|defina)\b/.test(
    q,
  )
    ? 'brief'
    : format === 'content'
      ? 'document'
      : 'conversation';
}

export function replyInstruction(task: ChatTask, fast: boolean, ask: string) {
  if (task === 'brief')
    return ' Seja breve. Respeite a extensão pedida; para uma pista, não revele a solução.';
  if (task === 'interface')
    return ' Entregue a interação principal completa antes de acrescentar detalhes.';
  if (task === 'analysis') {
    const focus = focusFor(normalized(ask));
    return (
      ' Cubra cada parte do pedido. ' +
      (focus
        ? checks[focus]
        : 'Justifique a conclusão com evidências ou um exemplo; explicite o que os dados não permitem concluir.') +
      (fast ? ' Seja conciso.' : ' Respeite a extensão pedida.')
    );
  }
  return fast
    ? ' Seja conciso, mas dê uma resposta completa para o pedido.'
    : ' Responda na medida da pergunta, com um exemplo quando ajudar.';
}
