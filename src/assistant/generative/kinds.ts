import type { IconName } from '../../components/Marks';

export const kinds = {
  grafico: { label: 'Gráfico', family: 'Ferramenta controlada', icon: 'layers' },
  calculadora: { label: 'Calculadora', family: 'Ferramenta controlada', icon: 'tune' },
  painel: { label: 'Ficha', family: 'Interface declarativa', icon: 'practice' },
  miniapp: { label: 'Miniapp', family: 'Aplicativo isolado', icon: 'flask' },
} satisfies Record<string, { label: string; family: string; icon: IconName }>;
export type ToolName = keyof typeof kinds;

// Only offer the chosen capability. Simple chat, research and teacher tools do
// not opt into interpreting JSON or function calls just because a model sends one.
export function requestedTool(ask: string): ToolName | undefined {
  const q = ask.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (/\b(?:so|apenas|somente) (?:em )?texto\b|\bsem interface\b/.test(q)) return;
  if (/\b(?:mini[- ]?app|mini[- ]?aplicativo|simulador)(?:s|es)?\b/.test(q)) return 'miniapp';
  if (/\b(?:painel|ficha|cartao|checklist) interativ[oa]\b|\ba2ui\b/.test(q)) return 'painel';
  if (/\bcalculadora\b/.test(q)) return 'calculadora';
  if (/\bgraficos? (?:de barras|interativ[oa]s?)\b|\b(?:um|o|num|em) grafico\b/.test(q))
    return 'grafico';
}

// The same instructions appear in Contexto and in the submitted messages.
const common = 'titulo (até 80 caracteres) e resumo (uma frase, até 320 caracteres)';
export const instructions: Record<ToolName, string> = {
  grafico: `${common}, unidade e dados: 2 a 8 itens {rotulo,valor} com valores não negativos. Use só números fornecidos ou explicitamente ilustrativos.`,
  calculadora: `${common}, a e b numéricos, operacao: somar, subtrair, multiplicar ou dividir.`,
  painel: `${common}, components: lista A2UI v0.9 de 2 a 16 nós. Cada nó tem id e component. Card tem children (lista de ids). Text tem text. TextField e CheckBox têm label. Button tem label e reveal (pista que alterna localmente). Comece em Card de id root; cada filho pertence a um só pai.`,
  miniapp: `${common}, html, css, js. HTML é um fragmento sem URLs, scripts, estilos ou atributos de evento. Use p, div, span, strong, label, input (number/range/text), button e um output. Dê id aos controles e label acessível aos inputs. CSS: regras simples de cor, fonte e espaçamento, sem funções, URLs ou @regras. JS isolado: declare function atualizar(acao, campos) que retorna uma string para o output. acao é "inicio" ou o id do controle; campos contém valores dos inputs como strings. Sem DOM, rede ou bibliotecas.`,
};
export const toolInstruction = (kind: ToolName) =>
  `\nFormato solicitado: ${kind}. Se a ferramenta ${kind} for oferecida, chame-a uma vez ou responda em texto se faltar informação. Se response_format for JSON, devolva apenas um objeto JSON com os argumentos, ou {"texto":"sua explicação"}. Sem nenhum desses recursos, responda em prosa, não em JSON. Argumentos: ${instructions[kind]} Não inclua dados pessoais nem invente medições.`;

export const prompts: Record<ToolName, string> = {
  grafico:
    'Monte um gráfico de barras com estas medidas ilustrativas de sombra: 8h, 96 cm; 10h, 48 cm; 12h, 18 cm; 14h, 39 cm; 16h, 78 cm.',
  calculadora: 'Crie uma calculadora para uma escala em que 1 cm representa 25 m. Comece com 4 cm.',
  painel:
    'Monte uma ficha interativa para investigar por que a sombra de uma estaca muda durante o dia. Inclua um campo de hipótese e uma pista.',
  miniapp:
    'Crie um miniapp de ritmo com um controle de 40 a 160 batidas por minuto. Mostre o intervalo em segundos entre os pulsos.',
};
