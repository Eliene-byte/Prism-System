import type { ComponentType, ReactNode } from 'react';
import type { groups, Pack } from './catalog';
export type InputProps = { v: string[] };
export type Programs<P extends Pack> = Record<keyof (typeof groups)[P], ComponentType<InputProps>>;
export const fmt = (x: number, places = 2) =>
  x.toLocaleString('pt-BR', { maximumFractionDigits: places });
const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const brl = (x: number) => reais.format(x);
export const nums = (v: string[]) => v.map(Number);
export const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
export const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
export const mod = (n: number, m: number) => ((n % m) + m) % m;
export const mins = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
export function clock(m: number) {
  const min = Math.round(m),
    day = Math.floor(min / 1440),
    at = mod(min, 1440);
  return `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}${day ? ' (' + (day > 0 ? '+' : '') + day + ' d)' : ''}`;
}
export function Metric({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="pa-metric">
      <span>{label}</span>
      <output aria-label={label}>{value}</output>
      {note && <small>{note}</small>}
    </div>
  );
}
export function Bars({
  rows,
  format = fmt,
}: {
  rows: [string, number][];
  format?: (v: number) => string;
}) {
  const top = Math.max(1e-12, ...rows.map((r) => Math.abs(r[1])));
  return (
    <dl className="pa-bars">
      {rows.map(([label, value], i) => (
        <div key={i}>
          <dt>{label}</dt>
          <dd>
            <span aria-hidden="true">
              <i style={{ width: `${(Math.abs(value) / top) * 100}%` }} />
            </span>
            <b>{format(value)}</b>
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function Table({
  head,
  rows,
  caption,
}: {
  head: string[];
  rows: (string | number)[][];
  caption: string;
}) {
  return (
    <table className="pa-table">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {head.map((h, i) => (
            <th scope="col" key={i}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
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
        ))}
      </tbody>
    </table>
  );
}
export function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg className="pa-figure" role="img" aria-label={label} viewBox="0 0 300 132">
      {children}
    </svg>
  );
}
// Equally spaced samples; the textual caption identifies units and domain. Always
// include zero in the scale so signed values and a flat series remain meaningful.
export function Curve({
  ys,
  caption,
  x0,
  bounds,
  index,
}: {
  ys: number[];
  caption: string;
  x0?: number;
  bounds?: [number, number];
  index?: number;
}) {
  const lo = bounds?.[0] ?? Math.min(0, ...ys),
    hi = bounds?.[1] ?? Math.max(0, ...ys),
    span = hi - lo || 1;
  const x = (i: number) => 14 + (i * 272) / Math.max(1, ys.length - 1),
    y = (n: number) => 114 - ((n - lo) * 96) / span;
  return (
    <figure className="pa-chart">
      <Figure label={`${caption}. Mínimo ${fmt(Math.min(...ys))}; máximo ${fmt(Math.max(...ys))}.`}>
        <path
          className="pa-axis"
          d={`M14 ${y(0)}H286${x0 !== undefined ? ` M${x(x0)} 14V118` : ''}`}
        />
        <polyline className="pa-curve" points={ys.map((n, i) => `${x(i)},${y(n)}`).join(' ')} />
        {index !== undefined && (
          <circle cx={x(index)} cy={y(ys[index])} r="4" className="pa-point" />
        )}
      </Figure>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
export function Action({
  children,
  run,
  disabled,
  pressed,
  label,
}: {
  children: ReactNode;
  run: () => void;
  disabled?: boolean;
  pressed?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      className="pa-action"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={run}
    >
      {children}
    </button>
  );
}
