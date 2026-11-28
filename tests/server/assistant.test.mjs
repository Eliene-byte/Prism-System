import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, publish } from './helpers.mjs';
const path = (id, cid, uid) =>
  '/adaptacao?' +
  new URLSearchParams({
    questao: id,
    ...(cid ? { turma: cid } : {}),
    ...(uid ? { aluno: uid } : {}),
  });
const draft = {
  sourceId: 'p1',
  level: 'base',
  reviewed: true,
  prompt: 'Some os quatro lados de um canteiro de três por dois metros. Qual o contorno?',
  choices: ['5 m', '10 m'],
  correct: 1,
  explanation: 'O contorno dá uma volta: some três, dois, três e dois metros.',
  guide: 'Critério privativo revisado.',
};

test('adaptação consultável só pela equipe da escola: sugestão local por habilidade usa apenas a turma e as devolutivas escolhidas', async (t) => {
  const { h, admin, cid, enter } = await setup(t),
    teacher = await enter('docente', cid, 'Ana'),
    one = await enter('estudante', cid, 'Ivo'),
    two = await enter('estudante', cid, 'Bia'),
    family = await enter('familia', one.u.id, 'Ari');
  const cid2 = (await admin.ok('/turma', { name: 'Outra turma', stage: 'iniciais' })).id;
  for (const [c, status] of [
    [h.client(), 401],
    [one.c, 403],
    [family.c, 403],
  ]) {
    assert.equal((await c.call(path('p1', cid))).status, status);
    assert.equal((await c.call('/questao/adaptar', draft)).status, status);
  }
  const base = await teacher.c.ok(path('p1'));
  assert.equal(base.score, null);
  assert.equal(base.suggested, null);
  const empty = await teacher.c.ok(path('p1', cid));
  assert.deepEqual(empty.score, { items: 0, got: 0, max: 0 });
  assert.equal(empty.suggested, null);
  const w = await teacher.c.ok('/planejar', publish(cid));
  for (const [p, a] of [
    [one, 0],
    [two, 1],
  ])
    await p.c.ok('/responder', {
      workId: w.id,
      answers: [a, 'Uma resposta particular'],
      submit: true,
    });
  await teacher.c.ok('/devolver', {
    workId: w.id,
    studentId: one.u.id,
    earned: [0, 3],
    note: 'Comentário particular',
  });
  const low = await teacher.c.call(path('p1', cid, one.u.id));
  assert.match(low.headers.get('cache-control'), /no-store/);
  assert.equal(low.body.suggested, 'base');
  assert.deepEqual(low.body.score, { items: 1, got: 0, max: 2 });
  assert.deepEqual((await teacher.c.ok(path('p1', cid))).score, low.body.score); // Bia pending, not a zero
  await teacher.c.ok('/devolver', {
    workId: w.id,
    studentId: two.u.id,
    earned: [2, 1],
    note: 'Outra nota',
  });
  assert.deepEqual((await teacher.c.ok(path('p1', cid))).score, { items: 2, got: 2, max: 4 });
  assert.equal((await teacher.c.ok(path('p1', cid, two.u.id))).suggested, 'desafio');
  for (const secret of [
    'Ivo',
    'Bia',
    'Uma resposta particular',
    'Comentário particular',
    'guide',
    'correct',
    one.u.id,
    two.u.id,
    cid,
    w.id,
  ])
    assert.ok(!JSON.stringify(low.body).includes(secret));
  assert.equal((await teacher.c.call(path('p1', cid2))).status, 403);
  assert.equal((await teacher.c.call(path('p1', cid, teacher.u.id))).status, 403);
  assert.equal((await teacher.c.call(path('p1', null, one.u.id))).status, 400);
  await admin.ok('/desvincular-turma', { person: one.u.id, target: cid });
  assert.equal((await teacher.c.call(path('p1', cid, one.u.id))).status, 403);
  assert.deepEqual((await teacher.c.ok(path('p1', cid))).score, { items: 1, got: 2, max: 2 });
  const outsider = h.client();
  await outsider.ok('/demo', {});
  const custom = await teacher.c.ok('/questao/adaptar', draft);
  assert.equal((await outsider.call(path(custom.id))).status, 404);
  assert.equal(
    (await outsider.call('/questao/adaptar', { ...draft, sourceId: custom.id })).status,
    404,
  );
});

test('nova versão preserva publicações, foco e critério privado; apenas o próprio aluno com devolutiva recebe a explicação aprovada', async (t) => {
  const { admin, cid, enter } = await setup(t),
    teacher = await enter('docente', cid, 'Luz'),
    a = await enter('estudante', cid, 'Leo'),
    b = await enter('estudante', cid, 'Rui');
  const w = await teacher.c.ok('/planejar', publish(cid)),
    old = (await teacher.c.ok()).works.find((k) => k.id === w.id),
    original = (await teacher.c.ok()).bank.find((q) => q.id === 'p1');
  for (const bad of [
    { reviewed: false },
    { explanation: '' },
    { guide: '' },
    { prompt: original.prompt },
    { level: 'ignorar' },
    { choices: ['A', 'A'] },
    { correct: 8 },
  ])
    assert.equal((await teacher.c.call('/questao/adaptar', { ...draft, ...bad })).status, 400);
  const { id } = await teacher.c.ok('/questao/adaptar', {
      ...draft,
      stage: 'medio',
      skill: 'Outra habilidade',
      baseQuestion: 'i1',
    }),
    bank = (await teacher.c.ok()).bank,
    v = bank.find((q) => q.id === id);
  assert.notEqual(id, original.id);
  assert.deepEqual(
    bank.find((q) => q.id === 'p1'),
    original,
  );
  assert.equal(v.baseQuestion, 'p1');
  assert.equal(v.stage, original.stage);
  assert.equal(v.skill, original.skill);
  assert.equal(v.explanation, draft.explanation);
  assert.deepEqual(
    (await teacher.c.ok()).works.find((k) => k.id === w.id),
    old,
  );
  const revise = await teacher.c.ok('/questao/adaptar', {
    ...draft,
    sourceId: id,
    prompt: 'Qual a distância para dar uma volta por fora deste jardim de 3 por 2 metros?',
  });
  assert.equal((await teacher.c.ok()).bank.find((q) => q.id === revise.id).baseQuestion, 'p1');
  const built = await teacher.c.ok(
    '/planejar',
    publish(cid, { items: [{ id: revise.id, points: 4 }] }),
  );
  const paper = async (c) => (await c.ok()).works.find((k) => k.id === built.id).items[0];
  assert.equal((await paper(a.c)).explanation, undefined);
  assert.equal((await paper(b.c)).guide, undefined);
  for (const p of [a, b])
    await p.c.ok('/responder', { workId: built.id, answers: [0], submit: true });
  assert.equal((await paper(a.c)).explanation, undefined);
  await teacher.c.ok('/devolver', {
    workId: built.id,
    studentId: a.u.id,
    earned: [0],
    note: 'Veja o caminho.',
  });
  const returned = await paper(a.c);
  assert.equal(returned.explanation, draft.explanation);
  assert.equal(returned.guide, undefined);
  assert.equal(returned.correct, undefined);
  assert.equal((await paper(b.c)).explanation, undefined);
  assert.deepEqual((await a.c.ok('/trilha/indicios')).scores, [
    { chapter: 'medidas', focus: 'contorno', items: 1, got: 0, max: 4 },
  ]);
  const open = await teacher.c.ok('/questao/adaptar', {
    ...draft,
    sourceId: 'p2',
    prompt: 'Desenhe as quadrículas e explique como contar a superfície.',
    choices: [],
    correct: null,
  });
  assert.equal((await teacher.c.ok()).bank.find((q) => q.id === open.id).kind, 'aberta');
});
