import test from 'node:test';
import assert from 'node:assert/strict';
import { host, setup, publish } from './helpers.mjs';
const path = '/trilha/indicios';

test('ficha de todo o histórico: participação e pontos por foco não incluem gabaritos, notas pendentes nem dados de terceiros', async (t) => {
  const { h, admin, cid, enter, adminPass } = await setup(t, '2026-08-03T12:00:00Z');
  const a = await enter('estudante', cid, 'Alice'),
    b = await enter('estudante', cid, 'Bia');
  const ancient = await admin.ok(
    '/planejar',
    publish(cid, {
      kind: 'simulado',
      opens: '2026-08-03',
      due: '2026-08-03',
      title: 'Título privado da lista',
    }),
  );
  await a.c.ok('/responder', {
    workId: ancient.id,
    answers: [0, 'Resposta privada da aluna'],
    submit: true,
  });
  await admin.ok('/devolver', {
    workId: ancient.id,
    studentId: a.u.id,
    earned: [0, 2],
    note: 'Comentário privado docente',
  });
  await b.c.ok('/responder', { workId: ancient.id, answers: [1, 'Outra resposta'], submit: true });
  await admin.ok('/devolver', {
    workId: ancient.id,
    studentId: b.u.id,
    earned: [2, 3],
    note: 'Outra devolutiva',
  });
  const { code } = (await admin.ok()).school;
  h.set('2026-11-27T12:00:00Z');
  for (const [client, handle, password] of [
    [admin, 'direcao', adminPass],
    [a.c, 'alice', a.pass],
    [b.c, 'bia', b.pass],
  ])
    await client.ok('/entrar', { code, handle, password });
  const exam = await admin.ok('/planejar', publish(cid));
  await a.c.ok('/responder', {
    workId: exam.id,
    answers: [1, 'Ainda não devolvida'],
    submit: true,
  });
  await admin.ok('/planejar', publish(cid, { kind: 'tarefa' }));
  await admin.ok('/planejar', publish(cid, { publish: false }));
  await admin.ok('/planejar', publish(cid, { opens: '2026-11-28' }));
  const response = await a.c.call(path + '?uid=' + b.u.id);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /no-store/);
  const e = response.body;
  assert.deepEqual(e.stages, ['iniciais']);
  assert.deepEqual(e.participation, { propostas: 3, entregas: 2, devolutivas: 1 });
  assert.deepEqual(e.scores.map((x) => [x.chapter, x.focus, x.got, x.max]).sort(), [
    ['medidas', 'contorno', 0, 2],
    ['medidas', 'superficie', 2, 3],
  ]);
  const actual = JSON.stringify(e);
  for (const secret of [
    a.u.id,
    b.u.id,
    cid,
    'Alice',
    'Bia',
    ancient.id,
    'Título privado',
    'Comentário privado',
    'Resposta privada',
    'Ainda não devolvida',
    'prompt',
    'answers',
    'correct',
    'username',
  ])
    assert.ok(!actual.includes(secret));
  assert.deepEqual((await b.c.ok(path)).scores.map((x) => x.got).sort(), [2, 3]);
  assert.equal((await admin.call(path)).status, 403);
  assert.equal((await h.client().call(path)).status, 401);
  await admin.ok('/desvincular-turma', { person: a.u.id, target: cid });
  const removed = await a.c.ok(path);
  assert.deepEqual(removed.scores, []);
  assert.deepEqual(removed.stages, []);
  assert.deepEqual(removed.participation, { propostas: 0, entregas: 0, devolutivas: 0 });
});

test('treinos e organizador pessoais entram como prática, nunca como notas, e desaparecem ao retirar o vínculo', async (t) => {
  const h = await host();
  t.after(() => h.close());
  const c = h.client();
  const { me } = await c.ok('/demo', { role: 'estudante' });
  const first = await c.ok(path),
    weekly = await c.ok('/estudo');
  assert.ok(first.participation.devolutivas > weekly.report.totals.released);
  assert.ok(first.organizer.blocks > 0);
  const { id } = await c.ok('/estudo/criar', { period: weekly.report.key });
  const ed = await c.ok('/estudo/edicao?id=' + id);
  const unit = ed.units.find((u) => u.chapter === 'medidas');
  const series = await c.ok('/estudo/iniciar', { unit: unit.id, mode: 'essencial' });
  let step = await c.ok('/estudo/serie?id=' + series.id);
  const change = async (action, extra = {}) => {
    step = await c.ok('/estudo/passo', { id: series.id, version: step.version, action, ...extra });
  };
  for (let i = 0; i < 2; i++) {
    await change('responder', { answer: 'nao-sei' });
    await change('avancar');
  }
  await change('responder', { answer: 'Explicação individual que nunca deve sair na ficha' });
  await change('comparar', { comparison: 'retomar' });
  const after = await c.ok(path);
  assert.deepEqual(after.scores, first.scores);
  assert.equal(after.practice.length, 1);
  assert.deepEqual(
    [after.practice[0].started, after.practice[0].finished, after.practice[0].review],
    [1, 1, 1],
  );
  assert.ok(!JSON.stringify(after).includes('Explicação individual'));
  for (const role of ['familia', 'docente', 'coordenacao']) {
    await c.ok('/papel', { role });
    assert.equal((await c.call(path)).status, 403);
  }
  await c.ok('/desvincular-turma', { person: me.id, target: unit.classId });
  await c.ok('/papel', { role: 'estudante' });
  const removed = await c.ok(path);
  assert.deepEqual(removed.practice, []);
  assert.equal(removed.organizer.blocks, 0);
});
