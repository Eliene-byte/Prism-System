import { topics } from '../src/assistant/study';
import { expect, test } from '@playwright/test';
import {
  localName,
  sectionsOf,
  excerptLimit,
  maxCols,
} from '../src/assistant/attachments/document';
import {
  readDelimited,
  columnStats,
  rowsExcerpt,
  summaryOf,
} from '../src/assistant/attachments/table';
import { readWorkbook } from '../src/assistant/attachments/workbook';
import { workbookFixture } from './fixtures/local-workbook';
import { chatMessages, restoreThreads } from '../src/assistant/chat';
import {
  appendTurn,
  automaticTitle,
  compactOnQuota,
  threadTitle,
  type Thread,
} from '../src/assistant/memory/archive';
import { readTurn, type ChatTurn } from '../src/assistant/turn';
const evidence = { atlas: [], escola: null, cadernos: [], montagens: [] };

test('CSV e TSV: colunas com aspas, vírgula decimal, quebra de linha, campos vazios e texto literal', () => {
  const sh = readDelimited(
    '\uFEFF"Cidade; estação";"Medida"\r\n"Serra ""A""\r\nAlta";"1.200,25"\r\nVale;-2,5\r\nLago;3,5e1\r\nRio;\r\nIlha;=2+2\r\n',
  );
  expect(sh.headers).toEqual(['Cidade; estação', 'Medida']);
  expect(sh.rows[0]).toEqual(['Serra "A"\nAlta', '1.200,25']);
  const stats = columnStats(sh, 1, 'comma');
  expect(stats).toMatchObject({
    count: 3,
    empty: 1,
    other: 1,
    sum: 1232.75,
    median: 35,
    min: -2.5,
    max: 1200.25,
  });
  expect(stats.mean).toBeCloseTo(1232.75 / 3);
  expect(stats.bins.reduce((a, b) => a + b)).toBe(3);
  expect(summaryOf(sh, 1, stats)).not.toContain('Serra');
  expect(readDelimited(rowsExcerpt(sh, 0, 2))).toMatchObject({
    headers: sh.headers,
    rows: sh.rows.slice(0, 2),
  });
  expect(
    columnStats(readDelimited('A\tB\n12.25\tNota\n1,234.75\tDetalhe', true), 0, 'point'),
  ).toMatchObject({ count: 2, sum: 1247, mean: 623.5 });
  expect(columnStats(readDelimited('Item,Valor\nx,x\ny,\nz,x'), 1, 'point')).toMatchObject({
    count: 0,
    sum: 0,
    median: null,
    min: null,
    max: null,
    mean: null,
    bins: [],
  });
  for (const wrong of [
    'a,b\n1,2,3',
    'a,b\n"Valor sem fim',
    'a,b\n"Fim"texto,2',
    Array(maxCols + 1)
      .fill('A')
      .join(';'),
  ])
    expect(() => readDelimited(wrong)).toThrow();
});

test('documentos divididos sem cortar um par substituto; nome de exibição não contém caminho', () => {
  const s = 'a'.repeat(excerptLimit - 1) + '🪁' + 'z'.repeat(excerptLimit + 3);
  const sections = sectionsOf(s);
  expect(sections.map((p) => p.text).join('')).toBe(s);
  expect(
    sections.every((v) => v.text.length <= excerptLimit && !/[\uD800-\uDBFF]$/u.test(v.text)),
  ).toBe(true);
  expect(localName('pasta\\subpasta/um\u202Eteste\n.txt')).toBe('umteste.txt');
});

test('XLSX: só abas visíveis, células esparsas, rich text e valor salvo; limites antes de expandir', () => {
  const doc = readWorkbook(workbookFixture());
  if (doc.kind !== 'table') throw Error();
  expect(doc.sheets.map((s) => s.name)).toEqual(['Chuva', 'Contagem']);
  expect(doc.sheets[0].headers[0]).toBe('Local & semana');
  expect(columnStats(doc.sheets[0], 1, 'point')).toMatchObject({ sum: 24.5, mean: 3.5 });
  expect(doc.sheets[1]).toEqual({
    name: 'Contagem',
    headers: ['Quantidade', 'Coluna 2', 'Revisão'],
    rows: [['5', '', '[Fórmula sem valor salvo]']],
  });
  const trimmed = readWorkbook(
    workbookFixture({
      'xl/worksheets/sheet2.xml':
        '<worksheet><cols><col min="2" max="2" hidden="1"/></cols><sheetData><row><c r="A1" t="str"><v>Valor</v></c><c r="B1" t="str"><v>Interno</v></c></row><row hidden="true"><c r="A2"><v>95</v></c></row><row><c r="A3"><v>17</v></c><c r="B3" t="str"><v>Oculto</v></c></row></sheetData></worksheet>',
    }),
  );
  expect(trimmed.kind === 'table' && trimmed.sheets[1]).toEqual({
    name: 'Contagem',
    headers: ['Valor'],
    rows: [['17']],
  });
  expect(JSON.stringify(doc)).not.toMatch(/SUM\(|Texto oculto/);
  expect(() =>
    readWorkbook(workbookFixture({ 'xl/worksheets/sheet1.xml': ' '.repeat(2 * 1024 * 1024 + 1) })),
  ).toThrow(/descompactação/);
  expect(() =>
    readWorkbook(workbookFixture({ 'xl/sharedStrings.xml': '<sst><si></sst>' })),
  ).toThrow(/inválida/);
});

test('um anexo limita a web e a saída seriada; o texto literal só aparece na mensagem final autorizada', () => {
  const text = 'Há três parcelas de 12,50.',
    ask = 'Como encontro o total?';
  const policy = { web: true, attached: false, excerpts: [text] };
  for (const output of ['direct', 'content'] as const) {
    const p = chatMessages(
      ask,
      null,
      'base',
      evidence,
      false,
      '',
      [],
      true,
      false,
      policy,
      'pro',
      output,
    );
    expect(p.issue).toBeFalsy();
    expect(p.plan.query).toBe('');
    expect(p.interfaces).toBe(false);
    expect(p.messages).toHaveLength(2);
    expect(p.messages[0].content).not.toContain(text);
    expect(JSON.parse(p.messages.at(-1)!.content)).toEqual({ pergunta: ask, trecho_anexado: text });
  }
  for (const p of [
    chatMessages(ask, null, 'base', evidence, false, '', [], true, false, policy, 'auto', 'page'),
    chatMessages(ask, null, 'base', evidence, false, '', [], true, false, {
      ...policy,
      excerpts: ['x'.repeat(excerptLimit + 1)],
    }),
  ]) {
    expect(p.issue).toBeTruthy();
    expect(p.messages.at(-1)!.content).toBe(ask);
  }
});

test('arquivos continuam sendo barreira na cauda, página, resumo e checkpoint de quota; metadados só do histórico', () => {
  const make = (n: number): ChatTurn => ({
    kind: 'livre',
    device: false,
    schoolStamp: '',
    aiMode: 'auto',
    ask: `Orientação ${n}.`,
    reply: `Estude o passo ${n} usando uma figura e confira a medida. `.repeat(9),
  });
  const file: ChatTurn = { ...make(8), reply: 'O trecho diz PINGO-ÂMBAR.', fromFile: true };
  expect(readTurn(file)).toEqual(file);
  for (const change of [{ fromFile: 1 }, { view: {} }, { folio: {} }, { readings: {} }])
    expect(readTurn({ ...file, ...change })).toBeNull();
  let t: Thread = {
    id: crypto.randomUUID(),
    turns: [],
    label: 'Apelido privado',
    project: 'Projeto reservado',
    pinned: true,
  };
  const check = (value: Thread) => {
    const restored = restoreThreads(JSON.parse(JSON.stringify([value])))[0];
    expect(threadTitle(restored)).toBe('Apelido privado');
    expect(automaticTitle(restored)).toBe('Orientação 1.');
    expect(restored).toMatchObject({ project: 'Projeto reservado', pinned: true });
    const p = chatMessages('Retome PINGO.', null, 'base', evidence, false, '', restored, true);
    expect(JSON.stringify(p.messages)).not.toMatch(
      /PINGO-ÂMBAR|ANTES-DO-ARQUIVO|Apelido privado|Projeto reservado/,
    );
  };
  for (let n = 1; n <= 420; n++) {
    t = appendTurn(
      t,
      n === 8 ? file : n === 5 ? { ...make(n), ask: 'PINGO ANTES-DO-ARQUIVO.' } : make(n),
    );
    if ([8, 30, 420].includes(n)) check(t);
  }
  const checkpoint = compactOnQuota([t]);
  expect(checkpoint).toBeDefined();
  check(checkpoint![0]);
  expect(t.memory?.title).not.toBe(t.label);
  const [legacy] = restoreThreads([{ ...t, label: 999, project: 'x'.repeat(41), pinned: 'yes' }]);
  expect(legacy.label || legacy.project || legacy.pinned).toBeFalsy();
});

test('o comportamento colaborativo do Prisma está na instrução de Chat e Estudo, sem assumir identidade ou ferramentas de um IDE', () => {
  for (const topic of [null, topics[0]])
    for (const compact of [false, true]) {
      const result = chatMessages(
        'Explique a atividade.',
        topic,
        'base',
        evidence,
        false,
        '',
        [],
        false,
        compact,
      );
      const system = result.messages[0];
      expect(system.role).toBe('system');
      expect(system.content).toMatch(/Assistente Prisma/);
      expect(system.content).toContain('contexto autorizado');
      expect(system.content).toContain('pergunte só quando');
      expect(system.content).toContain('Não alegue ter executado testes');
      expect(system.content).not.toMatch(/Codex|GPT-6|shell_command/);
    }
});

test('DOCX: só parágrafos do corpo, sem comentários, texto excluído ou relações externas', async () => {
  const { readWord } = await import('../src/assistant/attachments/word');
  const { zipSync, strToU8 } = await import('fflate');
  const xml =
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Meu texto.</w:t></w:r><w:del><w:r><w:t>apagado</w:t></w:r></w:del></w:p></w:body></w:document>';
  const zip = (body: string) =>
    zipSync({
      'word/document.xml': strToU8(body),
      'word/comments.xml': strToU8('comentário privado'),
      'word/_rels/document.xml.rels': strToU8('relação externa'),
    });
  expect(readWord(zip(xml))).toMatchObject({ kind: 'text', sections: [{ text: 'Meu texto.' }] });
  expect(() => readWord(zip('<!DOCTYPE x>' + xml))).toThrow(/XML/);
  expect(() => readWord(zip(' '.repeat(2 * 1024 * 1024 + 1)))).toThrow(/limite/);
});
