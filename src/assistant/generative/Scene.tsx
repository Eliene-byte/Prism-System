import { z } from 'zod';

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
const scene = z.strictObject({ texto: text.trim().min(1), desenho: z.array(shape).min(1).max(32) });
export type Scene = z.infer<typeof scene>;
export function readResult(json: unknown) {
  if (typeof json !== 'string' || json.length > 4096) throw Error();
  const value: unknown = JSON.parse(json);
  return typeof value === 'string' ? text.parse(value) : scene.parse(value);
}
export function Drawing({ scene }: { scene: Scene }) {
  return (
    <svg className="gen-scene" viewBox="0 0 200 100" role="img" aria-label={scene.texto}>
      {scene.desenho.map((s, i) => {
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
