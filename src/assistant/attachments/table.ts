import { asSheet, maxRows, maxCols, maxCells, type Sheet } from './document';
// Detect only from the header, not from commas in decimal data or quotes.
function separator(s: string) {
  const counts = new Map([
    [';', 0],
    [',', 0],
    ['\t', 0],
  ]);
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"') {
      if (quoted && s[i + 1] === '"') i++;
      else quoted = !quoted;
    } else if (!quoted) {
      if (c === '\n') break;
      if (counts.has(c)) counts.set(c, counts.get(c)! + 1);
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0][0];
}
export function readDelimited(input: string, tsv = false): Sheet {
  const s = input
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n')
      .replace(/^\n+/, ''),
    sep = tsv ? '\t' : separator(s);
  const rows: string[][] = [];
  let row: string[] = [],
    cell = '',
    quoted = false,
    closed = false,
    touched = false,
    total = 0;
  function field() {
    if (row.length >= maxCols || ++total > maxCells)
      throw Error('A tabela tem colunas ou células demais. Divida o arquivo.');
    if (cell.length > 16_000)
      throw Error(
        'Uma célula contém mais de 16.000 caracteres. Encurte o texto ou use um arquivo TXT.',
      );
    row.push(cell);
    cell = '';
    closed = false;
  }
  function line() {
    if (touched || cell || row.length) {
      field();
      rows.push(row);
      if (rows.length > maxRows + 1) throw Error(`Use no máximo ${maxRows} linhas de dados.`);
    }
    row = [];
    touched = false;
  }
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
      continue;
    }
    if (c === sep) {
      field();
      touched = true;
    } else if (c === '\n') line();
    else if (c === '"' && !cell && !closed) {
      quoted = true;
      touched = true;
    } else if (closed || c === '"')
      throw Error('Aspas inválidas na tabela. Use aspas duplas para delimitar campos.');
    else {
      cell += c;
      touched = true;
    }
  }
  if (quoted) throw Error('A tabela termina dentro de um campo entre aspas.');
  line();
  return asSheet('Tabela', rows);
}
export type DecimalStyle = 'comma' | 'point';
const numbers = {
  comma: /^[+-]?(?:(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?|,\d+)(?:[eE][+-]?\d+)?$/,
  point: /^[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/,
};
function numberOf(s: string, style: DecimalStyle) {
  if (!numbers[style].test(s)) return null;
  const n = Number(
    style === 'comma' ? s.replaceAll('.', '').replace(',', '.') : s.replaceAll(',', ''),
  );
  return Number.isFinite(n) && Math.abs(n) <= Number.MAX_SAFE_INTEGER ? n : null;
}
// Offer a useful starting column without changing how any value is parsed.
export function firstNumeric(sheet: Sheet, style: DecimalStyle) {
  const sample = sheet.rows.slice(0, 32);
  return Math.max(
    0,
    sheet.headers.findIndex((_, i) => sample.some((r) => numberOf(r[i].trim(), style) !== null)),
  );
}
export function columnStats(sheet: Sheet, index: number, style: DecimalStyle) {
  const values: number[] = [];
  let empty = 0,
    other = 0;
  for (const row of sheet.rows) {
    const s = (row[index] ?? '').trim();
    if (!s) empty++;
    else {
      const n = numberOf(s, style);
      if (n === null) other++;
      else values.push(n);
    }
  }
  values.sort((a, b) => a - b);
  const count = values.length;
  // Keep low-order terms when positive/negative values nearly cancel.
  let total = 0,
    correction = 0;
  for (const x of values) {
    const next = total + x;
    correction += Math.abs(total) >= Math.abs(x) ? total - next + x : x - next + total;
    total = next;
  }
  const sum = total + correction,
    mid = Math.floor(count / 2),
    min = values[0] ?? null,
    max = values.at(-1) ?? null;
  const bins = !count ? [] : Array.from({ length: min === max ? 1 : Math.min(5, count) }, () => 0);
  for (const v of values) {
    const i = max === null || min === max ? 0 : Math.floor(((v - min) / (max - min)) * bins.length);
    bins[Math.min(bins.length - 1, i)]++;
  }
  return {
    count,
    empty,
    other,
    sum,
    mean: count ? sum / count : null,
    median: count ? (count % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2) : null,
    min,
    max,
    bins,
  };
}
export const fmtNum = (n: number | null) =>
  n === null
    ? '—'
    : n.toLocaleString('pt-BR', {
        maximumSignificantDigits: 12,
        ...(Math.abs(n) > 0 && Math.abs(n) < 1e-6 ? { notation: 'scientific' } : {}),
      });
export function summaryOf(sheet: Sheet, col: number, stats: ReturnType<typeof columnStats>) {
  return [
    `Coluna: ${sheet.headers[col]}`,
    `Linhas de dados: ${sheet.rows.length}. Números: ${stats.count}. Vazias: ${stats.empty}. Outros valores: ${stats.other}.`,
    ...(stats.count
      ? [
          `Soma: ${fmtNum(stats.sum)}. Média: ${fmtNum(stats.mean)}. Mediana: ${fmtNum(stats.median)}. Mínimo: ${fmtNum(stats.min)}. Máximo: ${fmtNum(stats.max)}.`,
        ]
      : []),
  ].join('\n');
}

export function rowsExcerpt(sheet: Sheet, from: number, amount: number) {
  return [sheet.headers, ...sheet.rows.slice(from, from + amount)]
    .map((r) =>
      r.map((v) => (/[;"\n]/.test(v) ? '"' + v.replaceAll('"', '""') + '"' : v)).join(';'),
    )
    .join('\n');
}
