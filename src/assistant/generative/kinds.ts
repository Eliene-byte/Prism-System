import { signatures } from './apps/catalog';
import type { IconName } from '../../components/Marks';

export const kinds = {
  grafico: { label: 'Gráfico editável', icon: 'chart' },
  calculadora: { label: 'Calculadora', icon: 'tune' },
  divisao: { label: 'Divisão de conta', icon: 'person' },
  comparacao: { label: 'Comparação', icon: 'layers' },
  mapa: { label: 'Mapa de lugares', icon: 'globe' },
  diagrama: { label: 'Diagrama', icon: 'map' },
  quiz: { label: 'Quiz', icon: 'lamp' },
  painel: { label: 'Formulário', icon: 'practice' },
  aplicativo: { label: 'Miniapp Prisma', icon: 'desk' },
  miniapp: { label: 'Miniapp', icon: 'flask' },
} satisfies Record<string, { label: string; icon: IconName }>;
export type ToolName = keyof typeof kinds;
export const toolNames = Object.keys(kinds) as ToolName[];
export const isToolName = (name: unknown): name is ToolName =>
  typeof name === 'string' && Object.hasOwn(kinds, name);

// A policy for the model, not a classifier of words in the person's question.
export const interfaceInstruction =
  ' Com ferramentas ou JSON, decida pelo objetivo: para explorar, ajustar ou praticar, prefira um aplicativo compatível ou outra interface; miniapp aceita lógica própria. Dê um resumo útil. Se bastar explicar, faltarem dados ou suporte, use prosa. Não invente medidas.';

// Also describes the compact wire contract for workers that only support JSON.
export const instructions: Record<ToolName, string> = {
  grafico:
    'Barras editáveis. unidade e dados: 2–8 {rotulo,valor}; use medidas fornecidas ou identificadas como ilustrativas.',
  calculadora:
    'Conta simples. a, b numéricos e operacao: somar, subtrair, multiplicar ou dividir. Para outras fórmulas use um aplicativo compatível ou miniapp.',
  divisao:
    'Rateio ajustável em reais. total (R$), pessoas (1–100), servico (0–100%; 0 se não informado). Até duas casas decimais.',
  comparacao:
    'Tabela lado a lado. opcoes: 2–4 nomes; linhas: 1–8 {criterio,valores}, uma string por opção na mesma ordem.',
  mapa: 'Mapa geográfico local sem navegação. pontos: 1–8 {nome,latitude,longitude,descricao}; coordenadas em graus. Não invente endereços nem solicite a localização da pessoa.',
  diagrama:
    'Relações dirigidas. etapas: 2–8 {nome,descricao}; ligacoes: 1–12 {de,para} com números de etapa começando em 1.',
  quiz: 'Prática com devolutiva local. perguntas: 1–6 {enunciado,opcoes,correta,explicacao}; 2–4 alternativas em texto, correta é o número da opção começando em 1.',
  painel:
    'Formulário A2UI. components: 2–16 nós com id e component. Card tem children (ids), Text tem text, TextField e CheckBox têm label, Button tem label e reveal (pista). Raiz Card de id root; cada filho pertence a um só pai.',
  aplicativo:
    'Miniapp local pronto. app é um dos ids abaixo; valores é uma lista opcional na ordem da assinatura. Use dados da pergunta; omita ou use null para exemplos editáveis. Listas: uma linha por item. Colunas com | (porcoes: quantidade|unidade|ingrediente; mochila: item|gramas; cartoes: pergunta|resposta; agenda_blocos: atividade|minutos). Amostras numéricas e intervalos com ;. Datas AAAA-MM-DD, horas HH:MM, cores #rrggbb, lacunas [resposta]. Sem código. Ex.: {app:"desconto",valores:[200,20,10]}. Assinaturas id(campos): ' +
    signatures,
  miniapp:
    'Simulação ou calculadora personalizada. html: fragmento com label, input (number/range/text), button e um output. Controles têm id; inputs têm rótulo acessível. css: vazio ou regras simples sem funções. js: function atualizar(acao, campos) retorna uma string, ou {texto,desenho} para uma simulação visual. desenho: até 32 formas no plano 200×100 com cor verde/azul/ouro/uva: {forma:"linha",x1,y1,x2,y2,cor}, {forma:"circulo",x,y,r,cor} ou {forma:"retangulo",x,y,largura,altura,cor}. acao é "inicio" ou o id; campos contém os valores dos inputs como strings. Sem DOM, rede, URLs, scripts no HTML ou bibliotecas.',
};
const guide = (names: ToolName[]) =>
  'Neste envio responda em JSON: {"texto":"resposta"} para prosa, ou {"tool":"nome","props":{...}} para uma interface. Em props inclua titulo (até 80 caracteres), resumo (uma explicação útil, até 320 caracteres) e os campos do tipo escolhido:\n' +
  names.map((name) => `${name}: ${instructions[name]}`).join('\n') +
  '\n';

export const jsonGuide = guide(toolNames);
// A constrained worker may still offer the original nine instruments rather than
// lose all structured replies to the footprint of the new catalog.
export const baseJsonGuide = guide(toolNames.filter((name) => name !== 'aplicativo'));
