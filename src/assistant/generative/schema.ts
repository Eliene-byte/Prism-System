import { z } from 'zod';
import type { ToolName } from './kinds';

const text = (max: number) => z.string().trim().min(1).max(max);
const heading = { titulo: text(80), resumo: text(320) };
const number = z.number().min(-1e9).max(1e9);
export const chart = z.strictObject({
  ...heading,
  unidade: text(24),
  dados: z
    .array(z.strictObject({ rotulo: text(45), valor: number.nonnegative() }))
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
  html: text(2400),
  css: z.string().max(1000),
  js: text(2200),
});
export const schemas = { grafico: chart, calculadora: calculator, painel: panel, miniapp: app };
export type View = { [K in ToolName]: { tool: K; props: z.infer<(typeof schemas)[K]> } }[ToolName];
export type PropsOf<K extends ToolName> = Extract<View, { tool: K }>['props'];
export const badView = () =>
  Error(
    'A interface recebida não corresponde ao formato solicitado. Nada foi executado. Seu pedido continua no campo de mensagem.',
  );
export const maxArgs = 6000;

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
  if (!parsed.success || JSON.stringify(parsed.data).length > maxArgs) throw badView();
  const view = { tool, props: parsed.data } as View;
  if (view.tool === 'painel' && !validTree(view.props.components)) throw badView();
  return view;
}
