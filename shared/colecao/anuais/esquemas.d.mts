export type Diagram =
  | { kind: 'faixa'; length: number; parts: number; marked: number }
  | { kind: 'planta'; w: number; h: number; cut: number }
  | { kind: 'triangulo'; w: number; h: number }
  | { kind: 'barras'; labels: string[]; values: number[]; unit: string }
  | { kind: 'cadeia'; names: string[] }
  | { kind: 'malha'; points: [string, number, number][] };
export function diagramAlt(f: Diagram): string;
export function diagramSVG(f: Diagram): string;
