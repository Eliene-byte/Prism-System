import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';
const path = '/assistente/semana';
test('estúdio: projeção mínima, criação e edição atômica da própria semana, inclusive em assunto livre', async (t) => {
  const { h, cid, enter, admin } = await setup(t),
    lia = await enter('estudante', cid, 'Lia'),
    caio = await enter('estudante', cid, 'Caio');
  const c = lia.c,
    { data, expected } = await c.ok(path);
  assert.equal(data.exists, false);
  assert.equal(data.days.length, 7);
  assert.ok(data.subjects.includes('Matemática'));
  for (const secret of [cid, lia.u.id, 'Lia', 'answers', 'attempts', 'tasks', 'classId', 'guide'])
    assert.ok(!JSON.stringify(data).includes(secret));
  const b = {
    confirmed: true,
    expected,
    prefs: { ...data.prefs, minutes: [30, 30, 30, 30, 30, 0, 0] },
    blocks: [
      {
        date: data.today,
        minutes: 15,
        title: 'Ritmo de samba',
        instruction: 'Compare duas síncopes e componha quatro compassos.',
      },
    ],
  };
  assert.equal((await h.client().call(path)).status, 401);
  assert.equal((await admin.call(path)).status, 403);
  assert.equal((await admin.call(path, b)).status, 403);
  assert.equal((await caio.c.call(path, b)).status, 409);
  assert.equal((await c.call(path, { ...b, confirmed: false })).status, 400);
  assert.equal(
    (await c.call(path, { ...b, blocks: [...b.blocks, { ...b.blocks[0], minutes: 30 }] })).status,
    409,
  );
  assert.equal((await c.ok()).rhythm.plan, null);
  assert.equal((await c.ok(path, b)).revision, 1);
  assert.equal((await c.call(path, b)).status, 409);
  let r = (await c.ok()).rhythm;
  const free = r.plan.tasks.find((t) => t.target === 'livre');
  assert.equal(free.title, b.blocks[0].title);
  assert.equal(free.kind, 'pessoal');
  assert.equal(free.minutes, 15);
  assert.equal((await caio.c.ok()).rhythm.plan, null);
  const next = await c.ok(path);
  assert.equal(next.data.days[0].locked, 15);
  assert.ok(!JSON.stringify(next).includes(free.title));
  const change = {
    ...b,
    blocks: [],
    expected: next.expected,
    prefs: { ...next.data.prefs, goal: 'aplicar' },
  };
  await c.ok('/ritmo/marcar', {
    start: r.plan.start,
    revision: r.plan.revision,
    task: free.id,
    state: 'feito',
  });
  assert.equal((await c.call(path, change)).status, 409);
  const fresh = await c.ok(path);
  await c.ok(path, { ...change, expected: fresh.expected });
  r = (await c.ok()).rhythm;
  assert.equal(r.plan.tasks.find((t) => t.id === free.id).state, 'feito');
  assert.equal(r.prefs.goal, 'aplicar');
  await admin.ok('/desvincular-turma', { person: lia.u.id, target: cid });
  assert.equal((await c.call(path)).status, 403);
  assert.equal((await c.call(path, change)).status, 403);
});

test('a receita de geração exige sessão docente real, não o papel informado pelo cliente', async (t) => {
  const { h, admin, cid, enter } = await setup(t),
    prof = await enter('docente', cid, 'Ana'),
    pupil = await enter('estudante', cid, 'Lia'),
    family = await enter('familia', pupil.u.id, 'Ivo');
  const path = '/assistente/criacao';
  for (const [c, status] of [
    [h.client(), 401],
    [admin, 403],
    [pupil.c, 403],
    [family.c, 403],
  ]) {
    const r = await c.call(path + '?role=docente');
    assert.equal(r.status, status);
    assert.ok(!r.body.standard);
  }
  const r = await prof.c.call(path);
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.body).sort(), ['compact', 'standard']);
  assert.match(r.body.compact, /50 palavras/);
  assert.match(r.headers.get('cache-control'), /no-store/);
});
