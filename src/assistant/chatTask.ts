import type { Inquiry } from './inquiry';
import { requestedContent } from './output/content';

// Output goals, not model ratings or minimum admission requirements. These are
// deliberately bounded: the anonymous service can refuse a large allowance.
export const chatTasks = {
  brief: { label: 'resposta breve', rapido: 256, pro: 512 },
  conversation: { label: 'explicação', rapido: 512, pro: 1024 },
  analysis: { label: 'análise ou síntese', rapido: 1024, pro: 2048 },
  interface: { label: 'recurso interativo', rapido: 1536, pro: 3072 },
  page: { label: 'seção do caderno', rapido: 768, pro: 3072 },
  document: { label: 'texto ou arquivo completo', rapido: 3072, pro: 4096 },
} as const;
export type ChatTask = keyof typeof chatTasks;
export const usefulRoom = (target: number) => Math.ceil(target * 0.75);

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
  const q = ask.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const brief =
    /\b(?:responda|resuma|explique|diga) em (?:uma|1) (?:frase|linha)\b|\b(?:resposta (?:curta|breve)|so uma pista)\b/.test(
      q,
    );
  if (format === 'content' && !brief && requestedContent(ask) === 'document') return 'document';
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
  if (brief || plan.approach === 'pista') return 'brief';
  if (
    ['comparar', 'etapas', 'desafio'].includes(plan.approach) ||
    /\b(?:analise|compare|diferencie|justifique|demonstre|resolva|investigue|argumente|prove|avalie|passo a passo|em detalhes|vantagens e desvantagens)\b/.test(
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

export function replyInstruction(task: ChatTask, fast: boolean) {
  if (task === 'brief')
    return ' Vá direto à resposta, em poucas frases. Não alongue uma definição ou uma pista.';
  if (task === 'interface')
    return ' Se criar um recurso interativo, entregue a regra principal funcionando e os argumentos completos antes de acrescentar detalhes.';
  if (task === 'analysis')
    return fast
      ? ' Explique as etapas essenciais e a conclusão, sem preâmbulo. Respeite a extensão pedida.'
      : ' Desenvolva a análise pedida com as etapas, critérios ou verificações úteis. Respeite a extensão pedida.';
  return fast
    ? ' Seja conciso, mas dê uma resposta completa para o pedido.'
    : ' Desenvolva a resposta na medida da pergunta, com um exemplo quando ajudar.';
}
