import { useMemo, useState } from 'react';
import {
  columnStats,
  firstNumeric,
  fmtNum,
  rowsExcerpt,
  summaryOf,
  type DecimalStyle,
} from './table';
import type { Sheet } from './document';
const step = 6;
export function TablePreview({
  sheet,
  point,
  select,
}: {
  sheet: Sheet;
  point: boolean;
  select: (s: string) => void;
}) {
  const [col, column] = useState(() => firstNumeric(sheet, point ? 'point' : 'comma')),
    [page, turn] = useState(0),
    [style, decimals] = useState<DecimalStyle>(point ? 'point' : 'comma');
  const stats = useMemo(() => columnStats(sheet, col, style), [sheet, col, style]);
  const from = page * step,
    rows = sheet.rows.slice(from, from + step);
  return (
    <section aria-label="Análise local da tabela" className="table-analysis">
      <p className="table-size">
        {sheet.rows.length.toLocaleString('pt-BR')} linhas de dados · {sheet.headers.length} colunas
      </p>
      <div className="table-scroll" role="region" aria-label="Prévia das células" tabIndex={0}>
        <table>
          <caption className="sr-only">
            {rows.length
              ? `Linhas ${from + 1} a ${from + rows.length} da tabela`
              : 'Cabeçalho da tabela, sem linhas de dados'}
          </caption>
          <thead>
            <tr>
              {sheet.headers.map((h, i) => (
                <th key={i} scope="col" data-chosen={i === col || undefined}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, j) => (
              <tr key={from + j}>
                {r.map((v, i) => (
                  <td key={i} data-chosen={i === col || undefined}>
                    {v.length > 160 ? v.slice(0, 159) + '…' : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sheet.rows.length > step && (
        <div className="sheet-pager">
          <button type="button" disabled={!page} onClick={() => turn(page - 1)}>
            Linhas anteriores
          </button>
          <small>
            {from + 1}–{from + rows.length}
          </small>
          <button
            type="button"
            disabled={from + step >= sheet.rows.length}
            onClick={() => turn(page + 1)}
          >
            Próximas linhas
          </button>
        </div>
      )}
      <div className="source-fields">
        <label>
          Coluna para analisar
          <select value={col} onChange={(e) => column(+e.target.value)}>
            {sheet.headers.map((h, i) => (
              <option key={i} value={i}>
                {i + 1}. {h}
              </option>
            ))}
          </select>
        </label>
        <label>
          Separador decimal
          <select value={style} onChange={(e) => decimals(e.target.value as DecimalStyle)}>
            <option value="comma">Vírgula · 1.234,50</option>
            <option value="point">Ponto · 1,234.50</option>
          </select>
        </label>
      </div>
      <p>
        {stats.count} valores numéricos · {stats.empty} vazios · {stats.other} outros
      </p>
      {stats.count > 0 ? (
        <dl className="sheet-metrics">
          {[
            ['Soma', stats.sum],
            ['Média', stats.mean],
            ['Mediana', stats.median],
            ['Mínimo', stats.min],
            ['Máximo', stats.max],
          ].map(([label, n]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{fmtNum(n as number)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>
          Nenhum número reconhecido nesta coluna. Selecione outra coluna ou mude o separador
          decimal.
        </p>
      )}
      {stats.count > 1 && stats.min !== null && stats.max !== null && (
        <Distribution min={stats.min} max={stats.max} bins={stats.bins} />
      )}
      <div className="source-actions">
        <button type="button" onClick={() => select(summaryOf(sheet, col, stats))}>
          Usar resumo da coluna
        </button>
        <button
          type="button"
          disabled={!rows.length}
          onClick={() => select(rowsExcerpt(sheet, from, step))}
        >
          Usar estas linhas
        </button>
      </div>
    </section>
  );
}

function Distribution({ min, max, bins }: { min: number; max: number; bins: number[] }) {
  const largest = Math.max(...bins);
  return (
    <details className="sheet-chart">
      <summary>Distribuição dos valores</summary>
      <p>Quantidade de linhas por faixa da coluna selecionada.</p>
      <ul>
        {bins.map((n, i) => {
          const lo = min + (max - min) * (i / bins.length),
            hi = min + (max - min) * ((i + 1) / bins.length);
          return (
            <li key={i}>
              <span>
                {min === max
                  ? fmtNum(min)
                  : `${fmtNum(lo)} a ${i + 1 === bins.length ? '' : '< '}${fmtNum(hi)}`}
              </span>
              <i aria-hidden="true">
                <i style={{ width: `${(100 * n) / largest}%` }} />
              </i>
              <b>{n}</b>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
