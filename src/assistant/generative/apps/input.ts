import type { AppId } from './catalog';
export const lines = (s: string) =>
  s
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
export const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();
export const decimal = (s: string) =>
  /^-?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s.trim()) ? Number(s.trim().replace(',', '.')) : NaN;
export const numbers = (s: string) => s.split(/[;\n]/).map((x) => decimal(x));
export const columns = (s: string) => lines(s).map((row) => row.split('|').map((c) => c.trim()));
export const gaps = (s: string) => Array.from(s.matchAll(/\[([^\[\]\n]{1,40})\]/g), (m) => m[1]);
const unique = (xs: string[]) => new Set(xs.map(fold)).size === xs.length;
const between = (v: number, min: number, max: number) => Number.isFinite(v) && v >= min && v <= max;
function listIssue(s: string, min: number, max: number, distinct = false) {
  const xs = lines(s);
  if (!between(xs.length, min, max) || xs.some((x) => x.length > 100))
    return `Use de ${min} a ${max} linhas, com até 100 caracteres em cada uma.`;
  if (distinct && !unique(xs)) return 'Use uma identificação diferente em cada linha.';
}
function rowIssue(s: string, cols: number, numeric?: number) {
  const rows = columns(s);
  if (
    !between(rows.length, 1, 16) ||
    rows.some((r) => r.length !== cols || r.some((c) => !c || c.length > 100))
  )
    return `Use de 1 a 16 linhas com ${cols} campos separados por | em cada linha.`;
  if (numeric !== undefined && rows.some((r) => !between(decimal(r[numeric]), 0.001, 1e6)))
    return 'A quantidade em cada linha deve estar entre 0,001 e 1 milhão.';
}
// Cross-field/text formats are checked both before publication and as the person edits.
export function domainIssue(id: AppId, v: string[]): string | undefined {
  switch (id) {
    case 'estatisticas': {
      const ns = numbers(v[0]);
      if (ns.length > 60 || ns.some((x) => !between(x, -1e9, 1e9)))
        return 'Use de 1 a 60 números entre −1 bilhão e 1 bilhão, separados por ;.';
      break;
    }
    case 'bases':
      if (
        v[0].length > 32 ||
        !Array.from(v[0].toLowerCase()).every((ch) =>
          '0123456789abcdef'.slice(0, +v[1]).includes(ch),
        )
      )
        return 'Use até 32 dígitos válidos para a base de origem.';
      break;
    case 'porcoes':
      return rowIssue(v[2], 3, 0);
    case 'tinta':
      if (+v[1] > +v[0]) return 'A área dos vãos não pode superar a área total.';
      break;
    case 'mochila':
      return rowIssue(v[1], 2, 1);
    case 'cartoes':
      return rowIssue(v[0], 2);
    case 'lacunas': {
      const g = gaps(v[0]);
      if (
        !between(g.length, 1, 8) ||
        g.some((w) => !w.trim()) ||
        /[\[\]]/.test(v[0].replace(/\[([^\[\]\n]{1,40})\]/g, ''))
      )
        return 'Marque de 1 a 8 respostas com [colchetes], com até 40 caracteres por resposta.';
      break;
    }
    case 'sequenciar':
      return listIssue(v[0], 2, 12, true);
    case 'acrostico':
      if (!/^\p{L}{1,30}$/u.test(v[0]))
        return 'Use uma palavra-guia de 1 a 30 letras, sem espaços.';
      return listIssue(v[1], 1, 30);
    case 'plano_leitura':
      if (+v[1] > +v[0]) return 'O número de páginas já lidas não pode superar o total.';
      break;
    case 'revisoes': {
      const ns = numbers(v[1]);
      if (
        ns.length > 16 ||
        ns.some((n) => !Number.isInteger(n) || !between(n, 1, 730)) ||
        new Set(ns).size !== ns.length
      )
        return 'Indique de 1 a 16 intervalos distintos em dias inteiros (1–730), separados por ;.';
      break;
    }
    case 'diferenca_textos':
      if (v[0].split('\n').length > 60 || v[1].split('\n').length > 60)
        return 'Compare até 60 linhas de cada vez.';
      break;
    case 'storyboard':
      return listIssue(v[0], 1, 16);
    case 'kanban':
    case 'prioridades':
      return listIssue(v[0], 1, 12);
    case 'agenda_blocos': {
      const issue = rowIssue(v[2], 2, 1);
      if (issue) return issue;
      if (columns(v[2]).some((r) => !Number.isInteger(decimal(r[1])) || decimal(r[1]) > 1440))
        return 'Cada bloco precisa de uma duração inteira de 1 a 1.440 minutos.';
      break;
    }
    case 'habitos':
      return listIssue(v[0], 1, 8, true);
    case 'rodizio':
      return listIssue(v[0], 2, 20, true);
    case 'votacao':
      return listIssue(v[0], 2, 12, true);
  }
}
