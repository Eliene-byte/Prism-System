import { z } from 'zod';
import { argumentLimit } from './miniLimits';
import { appIds, catalog } from './apps/catalog';
import { initialValues, textLimit } from './apps/fields';
import { domainIssue } from './apps/input';
import { InterfaceFormatError } from './wireJson';
import type { ToolName } from './kinds';

const text = (max: number) => z.string().trim().min(1).max(max);
const heading = { titulo: text(80), resumo: text(320) };
const number = z.number().min(-1e9).max(1e9);
export const chart = z.strictObject({
  ...heading,
  unidade: text(24),
  dados: z
    .array(z.strictObject({ rotulo: text(45), valor: number }))
    .min(2)
    .max(8),
});
export const calculator = z.strictObject({
  ...heading,
  a: number,
  b: number,
  operacao: z.enum(['somar', 'subtrair', 'multiplicar', 'dividir']),
});
// Component and DOM ids never become unrestricted object keys or paths.
export const validId = (s: string) => /^[a-z][a-z0-9_-]{0,31}$/.test(s) && !(s in Object.prototype);
const id = z
  .string()
  .regex(/^[a-z][a-z0-9_-]{0,31}$/)
  .refine(validId);
const node = z.discriminatedUnion('component', [
  z.strictObject({ component: z.literal('Card'), id, children: z.array(id).min(1).max(12) }),
  z.strictObject({ component: z.literal('Text'), id, text: text(400) }),
  z.strictObject({ component: z.literal('TextField'), id, label: text(100) }),
  z.strictObject({ component: z.literal('CheckBox'), id, label: text(100) }),
  z.strictObject({ component: z.literal('Button'), id, label: text(80), reveal: text(300) }),
]);
export const panel = z.strictObject({ ...heading, components: z.array(node).min(2).max(16) });
export const app = z.strictObject({
  ...heading,
  html: text(3800),
  css: z.string().max(1000),
  js: text(6000),
});
const index = z.number().int().min(1);
const place = { nome: text(60), descricao: text(240) };
export const schemas = {
  grafico: chart,
  calculadora: calculator,
  divisao: z.strictObject({
    ...heading,
    total: z.number().min(0).max(1e7).multipleOf(0.01),
    pessoas: index.max(100),
    servico: z.number().min(0).max(100).multipleOf(0.01),
  }),
  comparacao: z.strictObject({
    ...heading,
    opcoes: z.array(text(60)).min(2).max(4),
    linhas: z
      .array(z.strictObject({ criterio: text(60), valores: z.array(text(160)).min(2).max(4) }))
      .min(1)
      .max(8),
  }),
  mapa: z.strictObject({
    ...heading,
    pontos: z
      .array(
        z.strictObject({
          ...place,
          latitude: z.number().min(-90).max(90),
          longitude: z.number().min(-180).max(180),
        }),
      )
      .min(1)
      .max(8),
  }),
  diagrama: z.strictObject({
    ...heading,
    etapas: z.array(z.strictObject(place)).min(2).max(8),
    ligacoes: z
      .array(z.strictObject({ de: index.max(8), para: index.max(8) }))
      .min(1)
      .max(12),
  }),
  quiz: z.strictObject({
    ...heading,
    perguntas: z
      .array(
        z.strictObject({
          enunciado: text(220),
          opcoes: z.array(text(100)).min(2).max(4),
          correta: index.max(4),
          explicacao: text(240),
        }),
      )
      .min(1)
      .max(6),
  }),
  painel: panel,
  aplicativo: z.strictObject({
    ...heading,
    app: z.enum(appIds),
    valores: z
      .array(z.union([z.number().finite(), z.string().max(textLimit), z.null()]))
      .max(5)
      .optional(),
  }),
  miniapp: app,
} satisfies Record<ToolName, z.ZodObject>;
export type View = { [K in ToolName]: { tool: K; props: z.infer<(typeof schemas)[K]> } }[ToolName];
export type PropsOf<K extends ToolName> = Extract<View, { tool: K }>['props'];
export const badView = () =>
  new InterfaceFormatError(
    'A interface recebida não corresponde ao formato solicitado. Nada foi executado. Seu pedido continua no campo de mensagem.',
  );

function validTree(nodes: PropsOf<'painel'>['components']) {
  const map = new Map(nodes.map((n) => [n.id, n])),
    used = new Set<string>();
  function visit(id: string, depth: number): boolean {
    const n = map.get(id);
    if (!n || depth > 5 || used.has(id)) return false;
    used.add(id);
    return n.component !== 'Card' || n.children.every((child) => visit(child, depth + 1));
  }
  return map.get('root')?.component === 'Card' && visit('root', 0) && used.size === nodes.length;
}
// Used for both live completions and untrusted sessionStorage. A restored
// miniapp is inert source; markup is also checked before it can be launched.
export function readView(tool: unknown, raw: unknown): View {
  if (typeof tool !== 'string' || !Object.hasOwn(schemas, tool)) throw badView();
  const parsed = schemas[tool as ToolName].safeParse(raw);
  if (!parsed.success || JSON.stringify(parsed.data).length > argumentLimit(tool)) throw badView();
  const view = { tool, props: parsed.data } as View;
  if (view.tool === 'aplicativo') {
    const { app: id, valores } = view.props;
    const v = initialValues(catalog[id], valores);
    if (!v || domainIssue(id, v)) throw badView();
  }
  if (view.tool === 'painel' && !validTree(view.props.components)) throw badView();
  if (
    view.tool === 'comparacao' &&
    view.props.linhas.some((l) => l.valores.length !== view.props.opcoes.length)
  )
    throw badView();
  if (
    view.tool === 'diagrama' &&
    view.props.ligacoes.some(
      (l) => l.de === l.para || Math.max(l.de, l.para) > view.props.etapas.length,
    )
  )
    throw badView();
  if (view.tool === 'quiz' && view.props.perguntas.some((q) => q.correta > q.opcoes.length))
    throw badView();
  return view;
}
