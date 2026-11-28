import { createHash } from 'node:crypto';
import { PDFDocument, PDFName } from 'pdf-lib';
import { plan, locate } from '../../shared/colecao/anuais/plano.mjs';
import { compile } from '../../scripts/anuais/compilar.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import catalog from '../../shared/colecao/catalogo.json' with { type: 'json' };
import books from '../../shared/colecao/volumes.json' with { type: 'json' };
import workshops from '../../shared/colecao/oficinas.json' with { type: 'json' };
import plates from '../../shared/colecao/pranchas.json' with { type: 'json' };
import labs from '../../shared/colecao/bancadas.json' with { type: 'json' };
import { setup, publish } from './helpers.mjs';

test('edição: 17 PDFs paginados com texto correspondente ao leitor e recursos por ano', async () => {
  const stages = ['infantil', 'iniciais', 'finais', 'medio'];
  assert.deepEqual(
    stages.map((s) => catalog.filter((x) => x.stage === s).length),
    [5, 5, 4, 3],
  );
  assert.equal(Object.keys(books).length, 17);
  assert.equal(new Set(catalog.map((x) => x.title)).size, 17);
  assert.equal(new Set(catalog.map((x) => x.cover)).size, 17);
  const paragraphs = new Set(),
    allPlates = new Set();
  for (const e of catalog) {
    const b = books[e.id];
    assert.ok(b.intro && b.look && b.project.title);
    assert.equal(b.chapters.length, 4);
    assert.equal(workshops[e.id].length, 4);
    for (const w of workshops[e.id])
      assert.ok(w.document && w.question && w.answer && w.extend && w.clues.length >= 2);
    assert.equal(b.project.steps.length, 3);
    assert.equal(b.lexicon.length, 2);
    assert.notEqual(e.cover, b.plate);
    allPlates.add(e.cover);
    allPlates.add(b.plate);
    for (const c of b.chapters) {
      assert.equal(c.read.length, 2);
      assert.ok(c.area && c.title && c.task && c.question && c.answer);
      for (const p of c.read) {
        assert.ok(!paragraphs.has(p));
        paragraphs.add(p);
      }
    }
    const bytes = readFileSync(new URL(`../../public/livros/${e.id}.pdf`, import.meta.url));
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false }),
      b2 = compile(e.id),
      sum = plan(e.id);
    assert.equal(pdf.getPageCount(), sum.total, e.id);
    assert.equal(b2.pages.length, sum.total);
    assert.ok(
      pdf.catalog.has(PDFName.of('StructTreeRoot')) && pdf.catalog.has(PDFName.of('Outlines')),
    );
    assert.ok(
      pdf.getSubject().endsWith(createHash('sha256').update(JSON.stringify(b2)).digest('hex')),
      e.id + ' · PDF e páginas digitais divergem',
    );
    assert.equal(b2.pages.at(-1).project.title, b.project.title);
    if (e.stage !== 'infantil') {
      const l = labs[e.id];
      assert.ok(l.min <= l.start && l.max >= l.start && l.step > 0 && l.question && l.paper);
    }
  }
  assert.equal(paragraphs.size, 136);
  assert.deepEqual([...allPlates].sort(), Object.keys(plates).sort());
  for (const [id, p] of Object.entries(plates)) {
    assert.ok(p.width >= 960 && p.height >= 440);
    assert.ok(p.alt.length >= 40 && p.credit && p.change);
    assert.ok(['CC0 1.0', 'CC BY 4.0'].includes(p.license));
    assert.match(p.file, /^https:\/\/github.com\/(WordPress|openstax)\/.+\/blob\/[0-9a-f]{40}\//);
    assert.match(p.rights, /readme.txt$|LICENSE$/);
    assert.equal(
      readFileSync(new URL(`../../public/pranchas/${id}.webp`, import.meta.url)).toString(
        'ascii',
        8,
        12,
      ),
      'WEBP',
    );
  }
});

test('coordenação associa o ano à etapa; estudante recebe só um ano inequívoco da sua própria matrícula', async (t) => {
  const { h, admin, cid, enter } = await setup(t),
    { c: p, u } = await enter('estudante', cid, 'Nina'),
    { c: teacher } = await enter('docente', cid, 'Vera'),
    { c: family } = await enter('familia', u.id, 'Luna');
  const year = async (c) => (await c.ok('/sessao')).me.year;
  assert.equal((await p.ok('/sessao')).me.noClass, undefined);
  assert.equal(await year(p), undefined);
  for (const c of [family, p, teacher])
    assert.equal((await c.call('/turma-ano', { classId: cid, year: 'ano-2' })).status, 403);
  await admin.ok('/turma-ano', { classId: cid, year: 'ano-2' });
  assert.equal(await year(p), 'ano-2');
  assert.equal(await year(family), undefined);
  for (const v of ['serie-2', 0, null, 'inexistente'])
    assert.equal((await admin.call('/turma-ano', { classId: cid, year: v })).status, 400);
  assert.equal(
    (await admin.call('/turma', { name: 'Não criada', stage: 'infantil', year: 'ano-1' })).status,
    400,
  );
  assert.equal((await admin.ok()).classes.length, 1);
  const other = h.client();
  await other.ok('/demo', {});
  await other.ok('/papel', { role: 'coordenacao' });
  assert.equal((await other.call('/turma-ano', { classId: cid, year: 'ano-2' })).status, 404);
  const { id } = await admin.ok('/turma', {
    name: 'Outro grupo',
    stage: 'iniciais',
    year: 'ano-3',
  });
  await admin.ok('/vincular', { person: u.id, target: id });
  assert.equal(await year(p), undefined);
  await admin.ok('/desvincular-turma', { person: u.id, target: cid });
  assert.equal(await year(p), 'ano-3');
  await admin.ok('/turma-ano', { classId: id, year: '' });
  assert.equal(await year(p), undefined);
  assert.equal((await p.ok('/sessao')).me.noClass, undefined);
  await admin.ok('/desvincular-turma', { person: u.id, target: id });
  assert.equal((await p.ok('/sessao')).me.noClass, true);
  assert.equal((await family.ok('/sessao')).me.noClass, undefined);
});

test('um volume pode integrar um roteiro publicado sem abrir permissões nem registrar nota', async (t) => {
  const { cid, enter } = await setup(t),
    { c: teacher } = await enter('docente', cid, 'Rita'),
    { c: p } = await enter('estudante', cid, 'Bia');
  const opts = publish(cid, { kind: 'aula', items: [], sequence: ['ano-5', 'horta'] });
  assert.equal(
    (await teacher.call('/planejar', { ...opts, sequence: ['livro-inexistente'] })).status,
    400,
  );
  const { id } = await teacher.ok('/planejar', opts);
  const s = await p.ok();
  assert.deepEqual(s.works.find((w) => w.id === id).sequence, ['ano-5', 'horta']);
  assert.deepEqual(s.attempts, []);
});

test('intervalos contíguos, conteúdo em cada fólio, progressão por idade e cinco matérias de 100 páginas no Fundamental II', () => {
  const counts = [16, 20, 24, 32, 40, 100, 150, 200, 250, 300, 500, 500, 500, 500, 600, 600, 600];
  assert.equal(
    counts.reduce((s, n) => s + n, 0),
    4932,
  );
  for (const [index, e] of catalog.entries()) {
    const p = plan(e.id),
      b = compile(e.id),
      early = e.stage === 'infantil',
      seen = new Set();
    assert.equal(p.total, counts[index]);
    assert.equal(p.count, early ? 4 : 25);
    assert.equal(locate(e.id, 0), undefined);
    assert.equal(locate(e.id, p.total + 1), undefined);
    assert.equal(locate(e.id, 1.5), undefined);
    if (!early)
      assert.deepEqual(
        p.areas.map((a) => a.name),
        ['Português', 'Matemática', 'Ciências', 'História', 'Geografia'],
      );
    let cursor = 1;
    for (const area of p.areas) {
      assert.equal(area.first, cursor);
      assert.equal(area.chapters.length, early ? 4 : 5);
      if (e.stage === 'finais') assert.equal(area.last - area.first + 1, 100);
      for (const ch of area.chapters) {
        assert.equal(ch.first, cursor);
        if (e.stage === 'finais') assert.equal(ch.last - ch.first + 1, 20);
        for (; cursor <= ch.last; cursor++) {
          const f = b.pages[cursor - 1];
          assert.equal(f.n, cursor);
          if (e.stage === 'finais') {
            if (cursor === ch.first) assert.equal(f.kind, 'Abertura de capítulo');
            if (cursor === ch.last) assert.equal(f.kind, 'Desafio de síntese');
          }
          if (f.figure?.kind === 'planta') assert.ok(f.figure.cut < f.figure.h);
          assert.equal(locate(e.id, cursor).chapter.serial, ch.serial);
          assert.ok(f.title && f.lead && f.kind);
          if (early) assert.ok(f.signs.length && f.invite && !f.tasks.length);
          else {
            assert.ok(f.text.length && f.tasks.length);
            for (const t of [...f.tasks, ...(f.worked ? [f.worked] : [])])
              assert.ok(t.question && t.answer);
          }
          const content = JSON.stringify([
            f.lead,
            f.text,
            f.table,
            f.worked,
            f.tasks,
            f.extension,
            f.invite,
          ]);
          assert.ok(!seen.has(content), e.id + ' · página de conteúdo repetida: ' + cursor);
          seen.add(content);
        }
      }
      assert.equal(cursor, area.last + 1);
    }
    assert.equal(cursor, b.total + 1);
  }
});
