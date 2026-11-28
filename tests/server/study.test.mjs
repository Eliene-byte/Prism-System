import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setup, host, publish, password } from './helpers.mjs';
import { chapters, focusForItem } from '../../server/study-content.mjs';
import { bank } from '../../server/bank.mjs';
const before = '2026-11-20T12:00:00Z',
  actday = '2026-11-20',
  monday = '2026-11-23T12:00:00Z';
const task = (cid, over = {}) =>
  publish(cid, { kind: 'tarefa', opens: actday, due: actday, ...over });
const desk = (c) => c.ok('/estudo'),
  edition = (c, id) => c.ok('/estudo/edicao?id=' + id),
  series = (c, id) => c.ok('/estudo/serie?id=' + id);
async function generate(c, exam) {
  const d = await c.ok('/estudo' + (exam ? '?simulado=' + exam : ''));
  const body = { period: d.report.key, exam };
  const a = await c.ok('/estudo/criar', body);
  assert.deepEqual(await c.ok('/estudo/criar', body), a);
  return edition(c, a.id);
}
async function start(c, unit, mode = unit.route) {
  const b = { unit: unit.id, mode };
  const r = await c.ok('/estudo/iniciar', b);
  assert.deepEqual(await c.ok('/estudo/iniciar', b), r);
  return series(c, r.id);
}
const change = (c, v, action, data = {}) =>
  c.ok('/estudo/passo', { action, id: v.id, version: v.version, ...data });
const hidden = (q) => {
  assert.equal(q.solution, undefined);
  assert.equal(q.correct, undefined);
  assert.equal(q.hint, null);
  assert.equal(q.answer, null);
};
async function submit(c, id, answers) {
  await c.ok('/responder', { workId: id, answers, submit: true });
}
async function grade(c, workId, studentId, earned) {
  await c.ok('/devolver', { workId, studentId, earned, note: 'Devolutiva liberada.' });
}

test('somente listas de sala e casa encerradas na semana civil, incluindo encerramento antecipado; entrega não é acerto', async (t) => {
  const { h, admin, cid, enter } = await setup(t, before),
    { c, u } = await enter('estudante', cid, 'Alice');
  const { id: early } = await admin.ok(
    '/planejar',
    task(cid, {
      place: 'sala',
      title: 'Lista mista',
      due: '2026-11-30',
      resource: '',
      items: [
        { id: 'p1', points: 2 },
        { id: 'p7', points: 3 },
      ],
    }),
  );
  await submit(c, early, [0, 'Uma descrição parcial.']);
  await admin.ok('/encerrar', { id: early });
  const { id: missing } = await admin.ok('/planejar', task(cid, { title: 'Lista sem entrega' }));
  for (const extra of [
    { kind: 'prova' },
    { kind: 'simulado' },
    { kind: 'aula', items: [] },
    { place: 'projeto' },
    { publish: false },
    { due: '2026-11-30' },
  ])
    await admin.ok('/planejar', task(cid, extra));
  // Same date is Sunday 23:59 in Brasília, not yet the next academic week.
  h.set('2026-11-23T02:59:00Z');
  assert.equal((await desk(c)).report.rows.length, 0);
  h.set('2026-11-23T03:00:00Z');
  const no = await desk(c);
  assert.equal(no.report.from, '2026-11-16');
  assert.equal(no.report.through, '2026-11-22');
  assert.deepEqual(no.report.totals, {
    assigned: 2,
    submitted: 1,
    released: 0,
    got: 0,
    max: 0,
    full: 0,
    partial: 0,
    zero: 0,
  });
  assert.ok(!no.report.eligible);
  assert.ok(no.report.rows.every((r) => r.band === 'sem-indicio'));
  assert.equal((await c.call('/estudo/criar', { period: no.report.key })).status, 409);
  await grade(admin, early, u.id, [0, 1.5]);
  const r = (await desk(c)).report;
  assert.deepEqual(r.totals, {
    assigned: 2,
    submitted: 1,
    released: 1,
    got: 1.5,
    max: 5,
    full: 0,
    partial: 1,
    zero: 1,
  });
  assert.deepEqual(
    r.rows.map((x) => x.chapter),
    ['medidas', 'folhas'],
  );
  assert.ok(r.rows.some((x) => x.lists.some((l) => l.id === missing && !l.submitted)));
  assert.ok(r.rows.every((x) => x.lists.some((l) => l.id === early && l.place === 'sala')));
  assert.equal((await c.call('/estudo/criar', { period: 'semana:2026-11-16' })).status, 409);
});

test('duas pessoas recebem questões diferentes da mesma turma; percurso com pista e explicação privada sobrevive a releitura', async (t) => {
  const h = await host();
  t.after(() => h.close());
  const c = h.client();
  await c.ok('/demo', { role: 'estudante' });
  const lia = await generate(c),
    lm = lia.units.find((x) => x.chapter === 'medidas');
  assert.equal(lm.route, 'desafio');
  assert.equal(lm.focus, 'Comparar superfícies');
  assert.equal(lm.max, 5);
  assert.equal(lia.units.find((x) => x.chapter === 'folhas').band, 'sem-indicio');
  const lv = await start(c, lm);
  assert.match(lv.steps[0].prompt, /painel de 3 m/);
  hidden(lv.steps[0]);
  let solo = await change(c, lv, 'responder', { answer: lv.steps[0].choices.indexOf('9 m') });
  assert.equal(solo.steps[0].independent, true);
  solo = await change(c, solo, 'avancar');
  assert.match(solo.steps[1].prompt, /Uma sala de 5 m/);
  await c.ok('/papel', { role: 'colega' });
  const caio = await generate(c),
    cm = caio.units.find((x) => x.chapter === 'medidas');
  assert.equal(cm.route, 'essencial');
  assert.equal(cm.focus, 'Medir o contorno');
  assert.equal(caio.units.find((x) => x.chapter === 'folhas').route, 'desafio');
  const attempts = (await c.ok()).attempts;
  let v = await start(c, cm);
  hidden(v.steps[0]);
  assert.match(v.steps[0].prompt, /moldura retangular mede 6/);
  assert.equal(
    (await c.call('/estudo/passo', { id: v.id, version: v.version, action: 'avancar' })).status,
    409,
  );
  const old = v.version;
  v = await change(c, v, 'pista');
  assert.ok(v.steps[0].hint);
  assert.equal(v.steps[0].solution, undefined);
  assert.equal(
    (await c.call('/estudo/passo', { id: v.id, version: old, action: 'responder', answer: 0 }))
      .status,
    409,
  );
  v = await change(c, v, 'responder', { answer: v.steps[0].choices.indexOf('16 cm') });
  assert.equal(v.steps[0].independent, false);
  assert.equal(v.steps[0].choices[v.steps[0].correct], '16 cm');
  assert.match(v.steps[0].solution, /6 \+ 2/);
  assert.deepEqual(await series(c, v.id), v);
  v = await change(c, v, 'avancar');
  assert.match(v.steps[1].prompt, /joaninha/);
  hidden(v.steps[1]);
  v = await change(c, v, 'responder', { answer: 'nao-sei' });
  v = await change(c, v, 'avancar');
  assert.equal(v.steps[2].kind, 'aberta');
  hidden(v.steps[2]);
  assert.equal(
    (
      await c.call('/estudo/passo', {
        id: v.id,
        version: v.version,
        action: 'comparar',
        comparison: 'consegui',
      })
    ).status,
    409,
  );
  v = await change(c, v, 'responder', { answer: 'Minha explicação privada exclusiva.' });
  assert.ok(v.steps[2].solution);
  assert.equal(v.steps[2].correct, undefined);
  assert.equal(v.finished, null);
  assert.deepEqual(await series(c, v.id), v);
  v = await change(c, v, 'comparar', { comparison: 'em-parte' });
  assert.equal(v.needsReview, true);
  assert.equal(v.finished, '2026-11-27');
  assert.equal((await series(c, v.id)).steps[2].comparison, 'em-parte');
  assert.deepEqual((await c.ok()).attempts, attempts);
  assert.equal((await c.call('/estudo/serie?id=' + lv.id)).status, 404);
  assert.equal((await c.call('/estudo/edicao?id=' + lia.id)).status, 404);
  assert.equal((await c.call('/estudo/material', { unit: lm.id, reviewed: true })).status, 404);
  for (const role of ['docente', 'familia', 'coordenacao']) {
    await c.ok('/papel', { role });
    assert.equal((await c.call('/estudo')).status, 403);
    assert.equal((await c.call('/estudo/serie?id=' + v.id)).status, 403);
    assert.equal(JSON.stringify(await c.ok()).includes('privada exclusiva'), false);
  }
  const coord = await c.ok();
  await c.ok('/desvincular-turma', {
    person: coord.people.find((p) => p.name === 'Caio').id,
    target: cm.classId,
  });
  await c.ok('/papel', { role: 'colega' });
  assert.equal((await c.call('/estudo/serie?id=' + v.id)).status, 404);
  assert.equal((await desk(c)).edition, null);
});

test('devolutiva atrasada altera o diagnóstico mas não a edição, os dias e os exercícios guardados', async (t) => {
  const { h, admin, enter, cid } = await setup(t, before),
    { c, u } = await enter('estudante', cid, 'Rute');
  const publicList = async (id, points) =>
    (await admin.ok('/planejar', task(cid, { items: [{ id, points }] }))).id;
  const first = await publicList('p1', 2),
    second = await publicList('p2', 3);
  await submit(c, first, [1]);
  await submit(c, second, ['Área não mede o contorno.']);
  await grade(admin, first, u.id, [2]);
  const rhythm = (await c.ok()).rhythm;
  await c.ok('/ritmo/organizar', {
    revision: 0,
    start: null,
    prefs: { ...rhythm.prefs, minutes: [0, 0, 0, 0, 0, 0, 20], format: 'ler' },
  });
  h.set(monday);
  const e = await generate(c);
  assert.equal(e.units.length, 1);
  assert.equal(e.units[0].route, 'desafio');
  assert.equal(e.units[0].day, '2026-11-29');
  assert.equal(e.units[0].first, 'leitura');
  const recall = e.units[0].recall;
  assert.ok(recall);
  assert.equal(recall.receipt, undefined);
  assert.equal(recall.correct, undefined);
  const beforeRetry = (await c.ok()).attempts;
  await c.ok('/estudo/retentar', { unit: e.units[0].id, answer: 0 });
  const retried = (await edition(c, e.id)).units[0].recall;
  assert.deepEqual(retried.receipt, { answer: 1, got: 2, max: 2, note: 'Devolutiva liberada.' });
  assert.equal(retried.answer, 0);
  assert.equal(retried.guide, undefined);
  assert.equal((await c.call('/estudo/retentar', { unit: e.units[0].id, answer: 2 })).status, 409);
  assert.deepEqual((await c.ok()).attempts, beforeRetry);
  const active = await start(c, e.units[0]);
  await grade(admin, second, u.id, [0]);
  const now = await desk(c);
  assert.equal(now.report.rows[0].band, 'reforcar');
  assert.equal(now.report.rows[0].focusLabel, 'Comparar superfícies');
  assert.equal(now.report.totals.max, 5);
  assert.deepEqual((await edition(c, now.edition.id)).units[0], {
    ...e.units[0],
    recall: retried,
    series: [{ id: active.id, mode: 'desafio', finished: null }],
  });
  assert.deepEqual(await series(c, active.id), active);
  await c.ok('/estudo/material', { unit: e.units[0].id, reviewed: true });
  assert.equal((await edition(c, e.id)).units[0].reviewed, true);
});

test('prática livre anterior reaparece na prioridade da nova semana sem inventar nota, com retomada em outro dispositivo', async (t) => {
  const { h, cid, admin, enter } = await setup(t, before),
    { c, u, pass } = await enter('estudante', cid, 'Noemi');
  assert.equal((await desk(c)).report.eligible, false);
  assert.ok(!JSON.stringify(await c.ok('/estudo/acervo')).includes('prompt'));
  const free = { chapter: 'medidas', classId: cid, focus: 'contorno', mode: 'essencial' };
  const { id } = await c.ok('/estudo/livre', free);
  let v = await series(c, id);
  for (let i = 0; i < 2; i++) {
    v = await change(c, v, 'responder', { answer: 'nao-sei' });
    v = await change(c, v, 'avancar');
  }
  v = await change(c, v, 'responder', { answer: 'Somei comprimentos.' });
  v = await change(c, v, 'comparar', { comparison: 'retomar' });
  const other = h.client();
  await other.ok('/entrar', {
    code: (await admin.ok()).school.code,
    handle: 'noemi',
    password: pass,
  });
  assert.equal((await other.ok('/estudo/livre', free)).id, id);
  assert.deepEqual(await series(other, id), v);
  assert.equal((await c.ok()).attempts.length, 0);
  const { id: wid } = await admin.ok('/planejar', task(cid, { items: [{ id: 'p2', points: 3 }] }));
  await submit(c, wid, ['Comparei os dois perímetros.']);
  await grade(admin, wid, u.id, [3]);
  h.set(monday);
  const now = await desk(c);
  assert.equal(now.report.rows[0].band, 'ampliar');
  assert.equal(now.report.rows[0].recommended, 'essencial');
  assert.equal(now.report.rows[0].focus, 'contorno');
  assert.match(now.report.rows[0].why, /treino anterior/);
  assert.equal(now.history[0].kind, 'livre');
});

test('pós-simulado do Médio é opcional, separado das listas e disponível só após a devolutiva própria', async (t) => {
  const { h, cid, admin, enter } = await setup(t, before),
    { id: high } = await admin.ok('/turma', { stage: 'medio', name: '3º ano' }),
    { c, u } = await enter('estudante', high, 'Eva'),
    other = await enter('estudante', high, 'Ravi'),
    lower = await enter('estudante', cid, 'Liz');
  const make = async (cl) =>
    (
      await admin.ok(
        '/planejar',
        task(cl, {
          kind: 'simulado',
          resource: '',
          items: [
            { id: 'm3', points: 2 },
            { id: 'm1', points: 1 },
          ],
        }),
      )
    ).id;
  const sim = await make(high),
    middle = await make(cid);
  await submit(c, sim, [2, 0]);
  await submit(lower.c, middle, [2, 0]);
  assert.equal((await c.call('/estudo?simulado=' + sim)).status, 404);
  await grade(admin, sim, u.id, [2, 0]);
  await grade(admin, middle, lower.u.id, [2, 0]);
  h.set(monday);
  assert.equal((await desk(c)).report.rows.length, 0);
  assert.deepEqual(
    (await desk(c)).exams.map((x) => x.id),
    [sim],
  );
  assert.equal((await desk(lower.c)).exams.length, 0);
  assert.equal((await other.c.call('/estudo?simulado=' + sim)).status, 404);
  const e = await generate(c, sim);
  assert.equal(e.kind, 'simulado');
  assert.equal(e.exam, sim);
  assert.deepEqual(
    e.units.map((r) => [r.chapter, r.route]),
    [
      ['luz', 'essencial'],
      ['coluna', 'desafio'],
    ],
  );
  assert.equal((await desk(c)).edition, null);
});

test('edição e respostas persistem ao reabrir SQLite; chaves de outra escola não dão acesso ao treino', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'prisma-estudo-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, 'teste.sqlite');
  let h = await host(path);
  let closed = false;
  t.after(async () => {
    if (!closed) await h.close();
  });
  const admin = h.client(),
    p = password();
  await admin.ok('/cadastrar', {
    school: 'Escola do caderno',
    name: 'Diretora',
    handle: 'direcao',
    password: password(),
  });
  const code = (await admin.ok()).school.code,
    { id: cid } = await admin.ok('/turma', { stage: 'iniciais', name: 'Ipê' });
  const { invite } = await admin.ok('/convite', { role: 'estudante', target: cid });
  const c = h.client();
  await c.ok('/aceitar', { invite, name: 'Eva', handle: 'estudante', password: p });
  const { id } = await c.ok('/estudo/livre', {
    classId: cid,
    chapter: 'folhas',
    focus: 'observar',
    mode: 'essencial',
  });
  let v = await series(c, id);
  v = await change(c, v, 'pista');
  v = await change(c, v, 'responder', { answer: 'nao-sei' });
  await h.close();
  closed = true;
  h = await host(path);
  closed = false;
  const reopened = h.client();
  await reopened.ok('/entrar', { code, handle: 'estudante', password: p });
  assert.deepEqual(await series(reopened, id), v);
  assert.equal((await edition(reopened, v.editionId)).units[0].series[0].id, id);
  const stranger = h.client();
  assert.equal((await stranger.call('/estudo/serie?id=' + id)).status, 401);
  await stranger.ok('/demo', { role: 'estudante' });
  assert.equal((await stranger.call('/estudo/serie?id=' + id)).status, 404);
  assert.equal(
    (await stranger.call('/estudo/passo', { id, version: v.version, action: 'avancar' })).status,
    404,
  );
  await h.close();
  closed = true;
});

test('material de treino: seis capítulos, doze focos e 72 enunciados próprios, separados do banco de avaliações', () => {
  const lists = Object.values(chapters).flatMap((c) => Object.values(c.focuses)),
    prompts = new Set();
  assert.equal(lists.length, 12);
  const graded = new Set(bank.map((x) => x.prompt));
  for (const f of lists) {
    assert.deepEqual(
      f.items.map((q) => q.kind),
      ['objetiva', 'objetiva', 'objetiva', 'objetiva', 'aberta', 'aberta'],
    );
    for (const q of f.items) {
      assert.ok(q.hint && q.solution && !graded.has(q.prompt));
      prompts.add(q.prompt);
      if (q.choices) assert.equal(new Set(q.choices).size, 3);
    }
  }
  assert.equal(prompts.size, 72);
  for (const k of focusForItem.keys()) assert.ok(bank.some((q) => q.id === k));
});

test('domingo sem tempo livre não inventa um dia de estudo; uma edição semanal permanece acessível na semana seguinte', async (t) => {
  const h = await host();
  t.after(() => h.close());
  const c = h.client();
  await c.ok('/demo', { role: 'estudante' });
  h.set('2026-11-29T15:00:00Z');
  const r = (await c.ok()).rhythm;
  await c.ok('/ritmo/organizar', {
    start: r.plan.start,
    revision: r.plan.revision,
    prefs: { ...r.prefs, minutes: [20, 0, 0, 0, 0, 0, 0] },
  });
  const e = await generate(c);
  assert.ok(e.units.every((u) => u.day === null));
  const v = await start(c, e.units[0]);
  h.set('2026-11-30T12:00:00Z');
  const next = await desk(c);
  assert.notEqual(next.report.week, e.week);
  assert.equal(next.edition, null);
  assert.ok(next.history.some((x) => x.id === e.id));
  assert.deepEqual(await series(c, v.id), v);
  assert.equal((await c.call('/estudo/criar', { period: 'semana:' + e.week })).status, 409);
  const nextEdition = await generate(c);
  assert.notEqual(nextEdition.id, e.id);
  assert.equal((await edition(c, e.id)).units[0].day, null);
});

test('o arquivo pagina todas as edições por tipo e vínculo, sem limitar a retomada aos doze resultados recentes', async (t) => {
  const h = await host();
  t.after(() => h.close());
  const c = h.client();
  await c.ok('/demo', { role: 'estudante' });
  const w = await generate(c),
    s = await c.ok();
  await c.ok('/papel', { role: 'coordenacao' });
  const { id: another } = await c.ok('/turma', { stage: 'finais', name: 'Oficina' });
  await c.ok('/vincular', { target: another, person: s.me.id });
  await c.ok('/papel', { role: 'estudante' });
  for (const classId of [s.classes[0].id, another])
    for (const ch of (await c.ok('/estudo/acervo')).chapters)
      for (const f of ch.focuses)
        await c.ok('/estudo/livre', { classId, chapter: ch.id, focus: f.id, mode: 'essencial' });
  const first = await c.ok('/estudo/arquivo');
  assert.equal(first.editions.length, 18);
  const last = await c.ok('/estudo/arquivo?antes=' + first.next);
  assert.equal(last.editions.length, 7);
  assert.equal(last.next, null);
  assert.equal(new Set([...first.editions, ...last.editions].map((x) => x.id)).size, 25);
  assert.deepEqual(
    (await c.ok('/estudo/arquivo?tipo=semana')).editions.map((x) => x.id),
    [w.id],
  );
  await c.ok('/papel', { role: 'coordenacao' });
  await c.ok('/desvincular-turma', { person: s.me.id, target: another });
  await c.ok('/papel', { role: 'estudante' });
  assert.equal((await c.ok('/estudo/arquivo')).editions.length, 13);
});

test('um acesso da demonstração antiga recebe as evidências uma só vez, sem substituir mensagens ou entregas existentes', async (t) => {
  const { Store } = await import('../../server/store.mjs');
  const dir = await mkdtemp(join(tmpdir(), 'prisma-exemplo-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, 'exemplo.sqlite');
  const h = await host(path);
  t.after(() => h.close());
  const c = h.client();
  await c.ok('/demo', { role: 'estudante' });
  const store = new Store(path);
  try {
    store.tx(() => {
      store.run(
        "DELETE FROM works WHERE title IN ('Contornos no papel quadriculado','Caderno de campo: descrever e medir')",
      );
      store.run('DELETE FROM study_demo_seeds');
    });
  } finally {
    store.db.close();
  }
  const before = await c.ok(),
    inbox = await c.ok('/conversas');
  assert.ok(!before.works.some((w) => w.title === 'Contornos no papel quadriculado'));
  assert.equal((await desk(c)).report.eligible, true);
  await desk(c);
  const after = await c.ok();
  assert.equal(after.works.length, before.works.length + 2);
  assert.deepEqual(
    after.attempts.filter((a) => before.works.some((w) => w.id === a.workId)),
    before.attempts,
  );
  assert.deepEqual(await c.ok('/conversas'), inbox);
});
