import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, publish } from './helpers.mjs';

test('roteiro só aceita o acervo público, conserva a ordem, respeita vínculos e congela na publicação', async (t) => {
  const { cid, enter, admin } = await setup(t),
    { c: teacher } = await enter('docente', cid, 'Rita'),
    { c: pupil } = await enter('estudante', cid, 'Bia');
  const { id: otherId } = await admin.ok('/turma', { name: 'Outra turma', stage: 'finais' }),
    { c: other } = await enter('estudante', otherId, 'Rui');
  const sequence = ['filme-medidas', 'horta', 'pratica-medidas'];
  const draft = publish(cid, { kind: 'aula', items: [], publish: false, sequence });
  for (const invalid of [
    null,
    {},
    ['XX'],
    ['terra', 'terra'],
    [false],
    ['asas', 'medidas', 'luz', 'terra', 'folhas', 'coluna', 'pixel'],
  ])
    assert.equal((await teacher.call('/planejar', { ...draft, sequence: invalid })).status, 400);
  const { id } = await teacher.ok('/planejar', draft),
    lookup = async (c) => (await c.ok()).works.find((w) => w.id === id);
  assert.equal(await lookup(pupil), undefined);
  assert.deepEqual((await lookup(teacher)).sequence, sequence);
  const legacy = { ...draft, id };
  delete legacy.sequence;
  await teacher.ok('/planejar', legacy);
  assert.deepEqual((await lookup(teacher)).sequence, sequence);
  await teacher.ok('/planejar', { ...draft, id, sequence: [] });
  assert.deepEqual((await lookup(teacher)).sequence, []);
  await teacher.ok('/planejar', { ...draft, id, publish: true });
  assert.deepEqual((await lookup(pupil)).sequence, sequence);
  assert.equal(await lookup(other), undefined);
  assert.equal((await pupil.call('/planejar', legacy)).status, 403);
  assert.equal((await teacher.call('/planejar', { ...draft, id, sequence: [] })).status, 409);
  assert.deepEqual((await pupil.ok()).attempts, []);
});

test('destaque de leitura: turma e escola isoladas, edição por autoria e versão; retirada de vínculo tem efeito imediato', async (t) => {
  const { h, cid, enter, admin } = await setup(t),
    { c: teacher } = await enter('docente', cid, 'Rita'),
    { c: colleague } = await enter('docente', cid, 'Beto'),
    { c: pupil, u } = await enter('estudante', cid, 'Bia'),
    { c: family } = await enter('familia', u.id, 'Ari');
  const { id: otherId } = await admin.ok('/turma', { name: 'Turma B', stage: 'medio' }),
    { c: other } = await enter('estudante', otherId, 'Teo');
  const guest = h.client(),
    outside = h.client();
  await outside.ok('/demo', {});
  const lesson = 'formas-e-medidas',
    path = '/destaques?caderno=' + lesson,
    post = '/destaques',
    payload = {
      classId: cid,
      lesson,
      passage: 'contorno',
      tint: 'pergunta',
      tag: '#compare',
      note: 'Compare o contorno com a região que fica dentro.',
      revision: null,
    };
  assert.equal((await guest.call(path)).status, 401);
  assert.equal((await family.call(path)).status, 403);
  assert.equal((await pupil.call(post, payload)).status, 403);
  assert.equal((await outside.call(post, payload)).status, 403);
  for (const mod of [
    { lesson: '__proto__' },
    { passage: 'ausente' },
    { tint: 'desconhecida' },
    { tag: 'sem espaço' },
    { note: 'x'.repeat(601) },
  ])
    assert.ok([400, 404].includes((await teacher.call(post, { ...payload, ...mod })).status));
  const m = (await teacher.ok(post, payload)).marks[0];
  assert.ok(m.revision);
  assert.equal(m.editable, true);
  const visible = await pupil.ok(path);
  assert.equal(visible.marks[0].editable, false);
  assert.equal(visible.marks[0].note, payload.note);
  assert.deepEqual(Object.keys(visible).sort(), ['classes', 'marks']);
  for (const c of [other, outside]) assert.deepEqual((await c.ok(path)).marks, []);
  assert.equal((await colleague.call(post, { ...payload, revision: m.revision })).status, 403);
  assert.equal((await teacher.call(post, payload)).status, 409);
  const edit = (await teacher.ok(post, { ...payload, tint: 'exemplo', revision: m.revision }))
    .marks[0];
  assert.notEqual(edit.revision, m.revision);
  assert.equal(
    (await admin.call(post, { ...payload, remove: true, revision: m.revision })).status,
    409,
  );
  await admin.ok('/desvincular-turma', { person: u.id, target: cid });
  assert.deepEqual(await pupil.ok(path), { classes: [], marks: [] });
  assert.deepEqual(
    (await admin.ok(post, { ...payload, revision: edit.revision, remove: true })).marks,
    [],
  );
});

test('comentário por questão sai junto com a devolutiva e não é enviado à família nem aos colegas', async (t) => {
  const { h } = await setup(t),
    c = h.client();
  await c.ok('/demo', {});
  const s = await c.ok(),
    w = s.works.find((w) => w.title === 'Qual cerca cabe na horta?'),
    a = s.attempts.find((a) => a.workId === w.id);
  // Only Lia has a family link: hand in her own sheet, then release it with two distinct scopes of feedback.
  await c.ok('/papel', { role: 'estudante' });
  const student = (await c.ok()).me.id;
  await c.ok('/responder', {
    workId: w.id,
    answers: [0, 'Um retângulo pode ter outro contorno.'],
    submit: true,
  });
  await c.ok('/papel', { role: 'docente' });
  const grade = {
    workId: w.id,
    studentId: student,
    earned: [0, 2],
    note: 'Vamos praticar em sala.',
    itemNotes: ['Reconte os quatro lados.', 'Compare as duas medidas.'],
  };
  for (const invalid of [[], [null, ''], ['', 'x'.repeat(501)]])
    assert.equal((await c.call('/devolver', { ...grade, itemNotes: invalid })).status, 400);
  const row = async () =>
    (await c.ok()).attempts.find((a) => a.workId === w.id && a.studentId === student);
  assert.equal((await row()).released, null);
  await c.ok('/devolver', grade);
  assert.deepEqual((await row()).itemNotes, grade.itemNotes);
  await c.ok('/papel', { role: 'estudante' });
  assert.deepEqual((await row()).itemNotes, grade.itemNotes);
  await c.ok('/papel', { role: 'familia' });
  assert.equal((await row()).itemNotes, undefined);
  assert.equal((await row()).note, grade.note);
  await c.ok('/papel', { role: 'colega' });
  assert.equal(await row(), undefined);
  assert.equal((await c.ok()).attempts.find((x) => x.workId === a.workId)?.released, null);
});
