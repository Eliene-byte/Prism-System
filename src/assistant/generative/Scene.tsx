import { z } from 'zod';
import { validId } from './schema';
import { resultChars } from './miniLimits';

// Data-only drawing surface. Coordinates, palette, geometry and primitive count
// are bounded before React renders anything. No model-supplied SVG, URLs or DOM.
const x = z.number().min(0).max(200),
  y = z.number().min(0).max(100);
const colors = { verde: '#42654f', azul: '#50798f', ouro: '#b58a46', uva: '#78678e' };
const cor = z.enum(['verde', 'azul', 'ouro', 'uva']);
const shape = z.discriminatedUnion('forma', [
  z.strictObject({ forma: z.literal('linha'), x1: x, y1: y, x2: x, y2: y, cor }),
  z.strictObject({ forma: z.literal('circulo'), x, y, r: y.positive(), cor }),
  z.strictObject({
    forma: z.literal('retangulo'),
    x,
    y,
    largura: x.positive(),
    altura: y.positive(),
    cor,
  }),
]);
const text = z.string().max(1000);
const short = (max: number) => z.string().trim().min(1).max(max);
const cell = z.union([z.string().max(160), z.number().min(-1e12).max(1e12)]);
const table = z.strictObject({
  colunas: z.array(short(50)).min(1).max(4),
  linhas: z.array(z.array(cell).min(1).max(4)).max(12),
});
const choice = z.strictObject({ id: short(32).refine(validId), rotulo: short(80) });
const packet = z.strictObject({
  texto: short(1000),
  desenho: z.array(shape).min(1).max(32).optional(),
  tabela: table.optional(),
  acoes: z.array(choice).max(12).optional(),
});
export type Panel = z.infer<typeof packet>;
export function readResult(json: unknown, staticIds?: ReadonlySet<string>): Panel | string {
  if (typeof json !== 'string' || json.length > resultChars) throw Error();
  const value: unknown = JSON.parse(json);
  if (typeof value === 'string') return text.parse(value);
  const result = packet.parse(value),
    t = result.tabela,
    ids = result.acoes?.map((a) => a.id) ?? [];
  if (
    t?.linhas.some((row) => row.length !== t.colunas.length) ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => id === 'inicio' || staticIds?.has(id))
  )
    throw Error();
  return result;
}
export function Drawing({
  texto,
  desenho,
}: {
  texto: string;
  desenho: NonNullable<Panel['desenho']>;
}) {
  return (
    <svg className="gen-scene" viewBox="0 0 200 100" role="img" aria-label={texto}>
      {desenho.map((s, i) => {
        switch (s.forma) {
          case 'linha':
            return (
              <line
                key={i}
                x1={s.x1}
                y1={s.y1}
                x2={s.x2}
                y2={s.y2}
                stroke={colors[s.cor]}
                strokeWidth={1.6}
              />
            );
          case 'circulo':
            return <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={colors[s.cor]} />;
          case 'retangulo':
            return (
              <rect
                key={i}
                x={s.x}
                y={s.y}
                width={s.largura}
                height={s.altura}
                fill={colors[s.cor]}
              />
            );
        }
      })}
    </svg>
  );
}

export function ResultTable({ table }: { table: NonNullable<Panel['tabela']> }) {
  return (
    <table className="gen-table gen-authored-table">
      <caption>Resultado do miniapp</caption>
      <thead>
        <tr>
          {table.colunas.map((label, i) => (
            <th key={i} scope="col">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.linhas.length ? (
          table.linhas.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) =>
                j ? (
                  <td key={j}>{cell}</td>
                ) : (
                  <th scope="row" key={j}>
                    {cell}
                  </th>
                ),
              )}
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan={table.colunas.length}>Nenhuma linha por enquanto.</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
