import { unzipSync } from 'fflate';
import { SaxesParser } from 'saxes';
import { asSheet, maxRows, maxCols, maxCells, type LocalDocument, type Sheet } from './document';

// Read scalar values, not an office document. The ZIP and the XML parser run
// in a disposable worker. Only known local parts can contribute text; no HTML,
// external relationships, macros, style engine or evaluation of formulas.
const allowed =
  /^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[\w-]+\.xml)$/;
function localParts(bytes: Uint8Array) {
  const sizes = new Map<string, number>();
  let entries = 0,
    total = 0;
  try {
    const files = unzipSync(bytes, {
      filter(f) {
        if (++entries > 300) throw Error();
        if (!allowed.test(f.name)) return false;
        if (
          sizes.has(f.name) ||
          f.originalSize > 2 * 1024 * 1024 ||
          (total += Math.max(f.originalSize, f.compression === 0 ? f.size : 0)) > 5 * 1024 * 1024
        )
          throw Error();
        sizes.set(f.name, f.originalSize);
        return true;
      },
    });
    return (path: string) => {
      const raw = files[path];
      if (!raw || raw.length !== sizes.get(path))
        throw Error('Há uma parte ausente ou incompleta no XLSX.');
      return new TextDecoder('utf-8', { fatal: true }).decode(raw);
    };
  } catch {
    throw Error(
      'Não foi possível abrir o XLSX: arquivo inválido ou acima do limite de descompactação (5 MiB).',
    );
  }
}
type Visitor = {
  open?: (path: string, attrs: Record<string, string>) => void;
  close?: (path: string) => void;
  text?: (path: string, s: string) => void;
};
function walk(xml: string, root: string, v: Visitor) {
  const parser = new SaxesParser(),
    path: string[] = [];
  let cursor = '';
  parser.on('error', () => {
    throw Error('Estrutura de planilha inválida.');
  });
  parser.on('doctype', () => {
    throw Error('Este tipo de XML não é aceito.');
  });
  parser.on('opentag', (tag) => {
    const local = tag.name.split(':').at(-1)!;
    if (!path.length && local !== root) throw Error('Parte de planilha inesperada.');
    if (path.length >= 48) throw Error('A estrutura da planilha é muito profunda.');
    path.push(cursor);
    cursor += `/${local}`;
    v.open?.(cursor, tag.attributes);
  });
  const text = (s: string) => v.text?.(cursor, s);
  parser.on('text', text);
  parser.on('cdata', text);
  parser.on('closetag', () => {
    v.close?.(cursor);
    cursor = path.pop()!;
  });
  parser.write(xml).close();
}
const cellPath = '/worksheet/sheetData/row/c',
  rowPath = '/worksheet/sheetData/row';
function cellIndex(ref: string | undefined, implicit: number) {
  if (!ref) return implicit;
  const m = /^([A-Z]{1,3})[1-9]\d{0,6}$/.exec(ref);
  if (!m) throw Error('Endereço de célula inválido.');
  return Array.from(m[1]).reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1;
}
export function readWorkbook(bytes: Uint8Array): LocalDocument {
  const part = localParts(bytes),
    relations = new Map<string, string>(),
    sheets: Sheet[] = [],
    shared: string[] = [];
  walk(part('xl/_rels/workbook.xml.rels'), 'Relationships', {
    open: (p, a) => {
      if (
        p === '/Relationships/Relationship' &&
        a.TargetMode !== 'External' &&
        a.Type?.endsWith('/worksheet')
      )
        relations.set(a.Id, a.Target);
    },
  });
  const targets: { name: string; path: string }[] = [];
  walk(part('xl/workbook.xml'), 'workbook', {
    open: (p, a) => {
      if (p !== '/workbook/sheets/sheet' || ['hidden', 'veryHidden'].includes(a.state)) return;
      const id = Object.keys(a).find((k) => k.endsWith(':id'));
      const loc = id && relations.get(a[id]);
      if (!loc) return; // e.g. a chart, not a worksheet
      const path = loc.startsWith('/xl/') ? loc.slice(1) : 'xl/' + loc;
      if (!/^xl\/worksheets\/[\w-]+\.xml$/.test(path) || targets.some((t) => t.path === path))
        throw Error('O endereço interno da aba não é compatível.');
      targets.push({ path, name: a.name?.slice(0, 80) || `Aba ${targets.length + 1}` });
      if (targets.length > 12) throw Error('O XLSX deve ter até 12 abas visíveis.');
    },
  });
  let slots = 0,
    chars = 0,
    loadedStrings = false;
  function sharedValue(i: string) {
    if (!loadedStrings) {
      let word = '';
      walk(part('xl/sharedStrings.xml'), 'sst', {
        text: (p, v) => {
          if (p === '/sst/si/t' || p === '/sst/si/r/t') word += v;
        },
        close: (p) => {
          if (p === '/sst/si') {
            shared.push(word);
            word = '';
          }
        },
      });
      loadedStrings = true;
    }
    if (!/^\d+$/.test(i) || shared[Number(i)] === undefined)
      throw Error('Referência de texto inválida.');
    return shared[Number(i)];
  }
  for (const sh of targets) {
    const rows: string[][] = [],
      hiddenCols = new Set<number>();
    let hiddenRow = false;
    let row: string[] = [],
      width = 0,
      col = 0,
      type = '',
      value = '',
      formula = false;
    walk(part(sh.path), 'worksheet', {
      open: (p, a) => {
        if (p === '/worksheet/cols/col' && ['1', 'true'].includes(a.hidden)) {
          const lo = Number(a.min),
            hi = Number(a.max);
          if (!Number.isSafeInteger(lo) || !Number.isSafeInteger(hi) || lo < 1 || hi < lo)
            throw Error('Intervalo de colunas inválido.');
          for (let i = lo - 1; i < Math.min(hi, maxCols); i++) hiddenCols.add(i);
        }
        if (p === rowPath) hiddenRow = ['1', 'true'].includes(a.hidden);
        if (hiddenRow) return;
        if (p === cellPath) {
          col = cellIndex(a.r, row.length);
          if (col >= maxCols) throw Error(`Use até ${maxCols} colunas por aba.`);
          if (col < row.length) throw Error('A ordem das células da aba é inválida.');
          type = a.t;
          value = '';
          formula = false;
        } else if (p === cellPath + '/f') formula = true;
      },
      text: (p, s) => {
        if (hiddenRow || hiddenCols.has(col)) return;
        if (
          p === cellPath + '/v' ||
          (type === 'inlineStr' && (p === cellPath + '/is/t' || p === cellPath + '/is/r/t'))
        )
          value += s;
      },
      close: (p) => {
        if (hiddenRow) return;
        if (p === cellPath) {
          if (hiddenCols.has(col)) {
            row[col] = '';
            return;
          }
          if (formula && !value) value = '[Fórmula sem valor salvo]';
          else if (type === 's') value = sharedValue(value);
          else if (type === 'b') value = value === '1' ? 'Verdadeiro' : 'Falso';
          if (value.length > 16_000 || (chars += value.length) > 2_000_000)
            throw Error('Há texto demais nas células do XLSX. Divida a planilha.');
          row[col] = value;
        } else if (p === rowPath) {
          if (row.some((v) => v.trim())) {
            width = Math.max(width, row.length);
            rows.push(row);
            if (rows.length > maxRows + 1 || rows.length * width + slots > maxCells)
              throw Error('A pasta de trabalho excede o limite de linhas ou células.');
          }
          row = [];
        }
      },
    });
    if (rows.length) {
      slots += rows.length * width;
      const cols = Array.from({ length: width }, (_, i) => i).filter((i) => !hiddenCols.has(i));
      sheets.push(
        asSheet(
          sh.name,
          rows.map((r) => cols.map((i) => r[i] ?? '')),
        ),
      );
    }
  }
  if (!sheets.length) throw Error('Nenhuma aba visível contém uma tabela com valores.');
  return {
    kind: 'table',
    format: 'xlsx',
    sheets,
    info: 'Abas, linhas e colunas visíveis; a primeira linha preenchida é o cabeçalho. Datas podem aparecer como números de série. Fórmulas usam o valor salvo, sem recálculo.',
  };
}
