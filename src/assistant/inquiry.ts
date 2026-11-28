import type { Level } from './study';

// A plan describes an observable teaching choice, not the model's private reasoning.
export const approaches = {
  direta: ['Resposta direta', 'Vá direto à ideia central.'],
  exemplo: [
    'Outro jeito de explicar',
    'Troque a explicação anterior por um exemplo concreto e simples. Confira a compreensão com uma pergunta curta.',
  ],
  pista: [
    'Uma pista',
    'Dê uma pista útil e deixe o próximo passo para quem perguntou. Não entregue a solução.',
  ],
  comparar: [
    'Comparação',
    'Compare os casos pelo mesmo critério. Mostre a diferença decisiva com um exemplo.',
  ],
  etapas: [
    'Passo a passo',
    'Divida a solução em poucos passos claros, com uma forma de conferir o resultado.',
  ],
  desafio: [
    'Mais desafio',
    'Aprofunde a ideia, explique uma condição ou limite e proponha uma aplicação nova.',
  ],
} as const;
export type Approach = keyof typeof approaches;
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function teachingStyle(q: string, level: Level | null, previous?: Approach): Approach {
  if (/\bnao (?:entendi|compreendi)|(?:ainda|continuo) (?:confus[oa]|sem entender)/.test(q))
    return previous === 'exemplo' ? 'etapas' : 'exemplo';
  if (/\bpista\b|sem (?:dar|revelar|mostrar) a (?:resposta|solucao)/.test(q)) return 'pista';
  if (/mais (?:simples|facil)|\bexemplos?\b|de outro (?:jeito|modo)|outras palavras/.test(q))
    return 'exemplo';
  if (/\b(compar\w*|diferenc\w*|disting\w*|contraste|versus)\b/.test(q)) return 'comparar';
  if (/passo a passo|por etapas|\b(demonstre|demonstra[cç]ao|deduza|resolva)\b/.test(q))
    return 'etapas';
  if (/\b(desafio|aprofunde|aprofundar|justifique)\b/.test(q)) return 'desafio';
  if (previous && /^(?:continue|prossiga|mais um|outro assim|e depois)\b/.test(q)) return previous;
  return level === 'base'
    ? 'etapas'
    : level === 'desafio'
      ? 'desafio'
      : level === 'consolidar'
        ? 'pista'
        : 'direta';
}
const filler = new Set(
  (
    'a ao aos as ate com como da das de daquelas do dos e em entre essa esse esta este eu ha isso isto la me na nas nem no nos o os ou para pela pelo por qual quais quando quanto quantos que quem se seu sua sobre tem um uma ' +
    'agora ajuda ajude apenas assunto assuntos aqui aquilo cite contexto disso dela dele faca fazer foi foram mesmo mesma nesta nesse nisso noticias publico queria traga verifique atual atuais atualmente atualizada atualizadas atualizados atualizado busque buscar consulte consultar conte dados diga encontre explique favor fonte fontes gostaria hoje informacao informacoes internet mais mostre novo nova novas novos obtenha onde poderia pode podemos porfavor preciso pesquisa pesquisar pesquise pesquisas pesquiso procure procurar publica quero recente recentes referencias resultado resultados sabe saber sao segundo seria tambem tema ultimo ultima ultimos ultimas voce web wikipedia'
  ).split(/\s+/),
);

export type Inquiry = {
  approach: Approach;
  searchFirst: boolean;
  requested: boolean;
  query: string;
  ibge: string | null;
  pause: 'desligada' | 'privada' | 'sem-tema' | null;
};
export function planInquiry(
  ask: string,
  level: Level | null,
  web: boolean,
  attached: boolean,
  previous?: Approach,
): Inquiry {
  const q = fold(ask),
    approach = teachingStyle(q, level, previous);
  const noWeb =
    /\b(sem (?:internet|(?:usar |consultar )?a (?:web|internet)|pesquis\w*|busc\w*)|nao (?:pesquis\w*|busque|procure|(?:use|acesse|consulte) a (?:web|internet)))\b/.test(
      q,
    );
  const asksForSources =
    /\b(pesquis(?:e|ar)|faca uma pesquisa|pesquisa sobre|busque|procure|consulte (?:fontes|o ibge|a (?:web|internet|wikipedia))|com fontes?|cite (?:as? )?fontes?|na (?:web|internet))\b/.test(
      q,
    );
  const timeSensitive =
    /\b(atuais|atual(?:mente)?|recentes?|atualizad[oa]s?|ultim[oa]s? (?:dados|censo|eleic\w*|estimativa|noticias|medicao)|em tempo real)\b/.test(
      q,
    ) ||
    (/\b(hoje|ontem|amanha|agora|nesta semana|neste ano)\b/.test(q) &&
      /\b(previsao|noticias?|resultado|populacao|cotacao|preco|placar|presidente|taxa|inflacao|ganhou|venceu)\b/.test(
        q,
      ));
  const searchFirst = !noWeb && (asksForSources || timeSensitive);
  // Build the *only* string a search service may receive from the current
  // draft, never a model-supplied query, previous turn, profile or attachment.
  // These conservative checks are not an anonymizer for arbitrary free text.
  const personal =
    /[@<>`]|https?:|www\.|\b(?:cpf|rg|cep|senha|telefone|celular|matricula|endereco|boletim|email|e-mail|whatsapp|diagnostico|prontuario)\b|\b(?:meus?|minhas?|noss[oa]s?) (?:nomes?|contato|escola|turma|profe\w*|alun\w*|notas?|pont\w*|desempenho|historico|familia|casa|amig\w*|filh\w*)\b|\bme chamo\b|(?:\d[\s./()-]*){6}/.test(
      q.replace(/\b(?:\d{1,2}[/-]\d{1,2}[/-](?:19|20)\d\d|(?:19|20)\d\d(?:-\d{2}-\d{2})?)\b/g, ' '),
    );
  const tokens = (ask.normalize('NFC').match(/[\p{L}\p{N}]+/gu) || []).filter(
    (w) => w.length > 1 && w.length <= 36 && !filler.has(fold(w)),
  );
  const keywords = [...new Set(tokens)].slice(0, 9).join(' ').slice(0, 110).trim();
  const pause =
    !web || noWeb
      ? 'desligada'
      : attached || personal
        ? 'privada'
        : !keywords || !/\p{L}/u.test(keywords)
          ? 'sem-tema'
          : null;
  const query = pause ? '' : keywords;
  // The IBGE news API accepts a text search, not a natural-language prompt.
  const term = query.match(
    /\b(?:IPCA|PNAD|PIB|censo|inflaç[ãa]o|populaç[ãa]o|desocupação|desemprego|demografi\p{L}*)/iu,
  )?.[0];
  return {
    approach,
    searchFirst,
    requested: asksForSources && !noWeb,
    query,
    ibge: query && (term || /\bibge\b/i.test(query)) ? term || query : null,
    pause,
  };
}
export const lookupSignal = 'CONSULTAR_FONTE';
export function needsEvidence(answer: string) {
  const s = fold(answer)
    .trim()
    .replace(/^[*_`"'«]+|[*_`"'»]+$/g, '');
  // Ignore any proposed arguments: only our locally derived query can be used.
  if (/^\[?consultar_fonte\b/.test(s)) return true;
  // Recognize plain-language abstentions too, not safety refusals or a
  // request for personal context. Only an accepted completion reaches here.
  if (
    /nao posso (?:ajudar|auxiliar|atender)|(?:dados|informacoes) (?:privad[oa]s|pessoais|sigilos[oa]s)/.test(
      s,
    )
  )
    return false;
  const beginning = s
    .slice(0, 350)
    .replace(
      /^(?:como [^.!?]{1,65},\s*|(?:infelizmente|desculpe|sinto muito)[,.! ]+(?:mas )?)/,
      '',
    );
  return /(?:^|[.!?]\s+)(?:eu )?(?:ainda )?(?:nao (?:sei\b|(?:tenho|possuo|encontrei|disponho de) (?:certeza|(?:essa|esta|esses|dados|informacoes|acesso)\b)|(?:consigo|consegui|posso) (?:confirmar|verificar|afirmar com certeza)\b)|desconheco\b|(?:nao ha|faltam) (?:dados|informacoes) (?:confiaveis|suficientes))/.test(
    beginning,
  );
}
export function methodInstruction(plan: Inquiry) {
  return (
    ` Estratégia: ${approaches[plan.approach][1]} Use o retorno da pessoa para mudar a explicação; se o pedido não estiver claro, faça uma pergunta específica. Não exponha raciocínio interno. ` +
    (plan.query
      ? `Se faltar um fato público verificável, em vez de adivinhar responda somente ${lookupSignal}.`
      : 'Nenhuma pesquisa externa nesta etapa. Diga quando não conseguir confirmar um fato.') +
    ' Nunca diga que pesquisou sem receber trechos de fontes.'
  );
}
