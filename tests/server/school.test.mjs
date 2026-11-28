import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { dayAt, datePlus } from '../../server/store.mjs';
import { host, password, setup, publish } from './helpers.mjs';
test('contas separadas: convite, autoria, rascunho, entrega, correção ponderada, família e reentrada em outro dispositivo', async (t) => {
  const { h, admin, cid, enter } = await setup(t),
    { c: teacher } = await enter('docente', cid, 'Marina'),
    { c: pupil, u, pass } = await enter('estudante', cid, 'Lia'),
    { c: family } = await enter('familia', u.id, 'Alex');
  const added = await teacher.ok('/questao', {
    kind: 'aberta',
    stage: 'iniciais',
    subject: 'Matemática',
    skill: 'Comparar figuras',
    reference: 'Currículo da escola',
    prompt: 'Como distinguir a borda e a superfície?',
    guide: 'Comparar duas medidas e apresentar unidades.',
  });
  const draft = await teacher.ok('/planejar', publish(cid, { publish: false, items: [] }));
  assert.equal((await pupil.ok()).works.length, 0);
  const { id } = await teacher.ok(
    '/planejar',
    publish(cid, {
      id: draft.id,
      items: [
        { id: 'p1', points: 2 },
        { id: added.id, points: 3 },
      ],
    }),
  );
  const pub = (await pupil.ok()).works[0];
  assert.equal(pub.total, 5);
  assert.equal(pub.phase, 'aberta');
  assert.ok(!('correct' in pub.items[0]));
  assert.ok(!('guide' in pub.items[1]));
  assert.equal((await pupil.ok()).bank.length, 0);
  assert.equal((await teacher.call('/planejar', publish(cid, { id }))).status, 409);
  await pupil.ok('/responder', { workId: id, answers: [1, null], submit: false });
  assert.equal((await teacher.ok()).attempts.length, 0);
  assert.equal((await family.ok()).attempts.length, 0);
  const second = h.client(),
    school = (await admin.ok()).school;
  await second.ok('/entrar', { code: school.code, handle: 'lia', password: pass });
  assert.deepEqual((await second.ok()).attempts[0].answers, [1, null]);
  await second.ok('/responder', {
    workId: id,
    answers: [1, 'Comparo a soma dos lados e o número de quadrículas.'],
    submit: true,
  });
  assert.equal(
    (await second.call('/responder', { workId: id, answers: [0, 'Outra resposta'], submit: true }))
      .status,
    409,
  );
  assert.deepEqual((await teacher.ok()).attempts[0].earned, [2, null]);
  assert.deepEqual((await family.ok()).attempts[0].earned, []);
  assert.deepEqual((await family.ok()).attempts[0].answers, []);
  assert.deepEqual((await second.ok()).attempts[0].earned, []);
  assert.equal(
    (
      await teacher.call('/devolver', {
        workId: id,
        studentId: u.id,
        earned: [0, 9],
        note: 'Rever.',
      })
    ).status,
    400,
  );
  await teacher.ok('/devolver', {
    workId: id,
    studentId: u.id,
    earned: [0, 2.5],
    note: 'Explique a unidade do contorno.',
  });
  for (const c of [second, pupil, family, admin]) {
    const a = (await c.ok()).attempts[0];
    assert.deepEqual(a.earned, [2, 2.5]);
    assert.ok(a.released);
    assert.equal(a.note, 'Explique a unidade do contorno.');
  }
  assert.equal((await second.ok()).people.length, 1);
  await second.ok('/sair', {});
  assert.equal((await second.ok()).me, null);
  assert.equal((await pupil.ok()).me.id, u.id);
});

test('turmas e familiares veem apenas os vínculos concedidos pela coordenação', async (t) => {
  const { admin, cid, enter } = await setup(t);
  const c2 = (await admin.ok('/turma', { stage: 'finais', name: '8º ano' })).id;
  const t1 = await enter('docente', cid, 'Dina'),
    one = await enter('estudante', cid, 'Ivo'),
    two = await enter('estudante', c2, 'Teo'),
    family = await enter('familia', one.u.id, 'Ari');
  await admin.ok('/planejar', publish(cid));
  await admin.ok('/planejar', publish(c2, { title: 'Tarefa da outra turma' }));
  for (const c of [t1.c, one.c, family.c]) {
    const v = await c.ok();
    assert.deepEqual(
      v.classes.map((c) => c.id),
      [cid],
    );
    assert.equal(v.works.length, 1);
    assert.ok(!v.people.some((p) => p.id === two.u.id));
  }
  assert.deepEqual(
    (await two.c.ok()).classes.map((c) => c.id),
    [c2],
  );
  await admin.ok('/vincular', { person: family.u.id, target: two.u.id });
  assert.equal((await family.c.ok()).classes.length, 2);
  await admin.ok('/desvincular-familia', { parent: family.u.id, child: two.u.id });
  assert.deepEqual(
    (await family.c.ok()).classes.map((c) => c.id),
    [cid],
  );
  assert.equal((await one.c.call('/papel', { role: 'docente' })).status, 403);
});

test('convites são revogáveis, de uso único e expiram; horários obedecem ao dia de Brasília', async (t) => {
  const { h, admin, cid, enter } = await setup(t);
  const joined = await enter('docente', cid, 'Ana');
  const account = { name: 'Bia', handle: 'bia', password: password() };
  assert.equal(
    (await h.client().call('/aceitar', { ...account, invite: joined.invite })).status,
    410,
  );
  const inv = await admin.ok('/convite', { role: 'estudante', target: cid });
  const pending = (await admin.ok()).invites[0];
  await admin.ok('/revogar', { id: pending.id });
  assert.equal((await h.client().call('/aceitar', { ...account, invite: inv.invite })).status, 410);
  const next = await admin.ok('/convite', { role: 'estudante', target: cid });
  h.set('2026-12-05T13:00:00Z');
  assert.equal(
    (await h.client().call('/aceitar', { ...account, invite: next.invite })).status,
    410,
  );
  assert.equal(dayAt(Date.parse('2026-11-28T01:30:00Z')), '2026-11-27');
});

test('datas protegem a abertura e o encerramento, aula sem questões não vira avaliação', async (t) => {
  const { h, admin, cid, enter } = await setup(t),
    p = await enter('estudante', cid, 'Leo');
  const task = (
    await admin.ok('/planejar', publish(cid, { opens: '2026-11-28', due: '2026-11-28' }))
  ).id;
  const lesson = (await admin.ok('/planejar', publish(cid, { kind: 'aula', items: [] }))).id;
  const incomplete = async () =>
    p.c.call('/responder', { workId: task, answers: [1, 'Minha explicação.'], submit: true });
  assert.equal((await incomplete()).status, 409);
  assert.equal((await p.c.ok()).works.find((w) => w.id === task).items.length, 0);
  assert.equal(
    (await p.c.call('/responder', { workId: lesson, answers: [], submit: true })).status,
    409,
  );
  h.set('2026-11-28T03:00:00Z');
  assert.equal((await p.c.ok()).works.find((w) => w.id === task).phase, 'aberta');
  assert.equal(
    (await p.c.call('/responder', { workId: task, answers: [1, null], submit: true })).status,
    400,
  );
  h.set('2026-11-29T03:00:00Z');
  assert.equal((await incomplete()).status, 409);
  assert.equal((await p.c.ok()).works.find((w) => w.id === task).phase, 'encerrada');
});

test('cada demonstração é independente e não permite emitir convites reais', async (t) => {
  const h = await host();
  t.after(() => h.close());
  const a = h.client(),
    b = h.client();
  await a.ok('/demo', {});
  await b.ok('/demo', {});
  const x = await a.ok(),
    y = await b.ok();
  assert.notEqual(x.school.code, y.school.code);
  assert.notEqual(x.classes[0].id, y.classes[0].id);
  assert.equal(x.bank.length, 31);
  await a.ok('/papel', { role: 'coordenacao' });
  const r = await a.call('/convite', { role: 'docente', target: x.classes[0].id });
  assert.equal(r.status, 403);
  await a.ok('/turma', { name: 'Nova turma', stage: 'medio' });
  assert.equal((await a.ok()).classes.length, 3);
  assert.equal((await b.ok()).classes.length, 2);
});

test('SQLite preserva escola e planejamento depois de reiniciar o serviço', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'prisma-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'dados.sqlite'),
    h = await host(file),
    pass = password();
  let code;
  try {
    const c = h.client();
    await c.ok('/cadastrar', {
      school: 'Escola persistente',
      name: 'Rui',
      handle: 'rui',
      password: pass,
    });
    code = (await c.ok()).school.code;
    const { id } = await c.ok('/turma', { name: '5º A', stage: 'iniciais' });
    await c.ok('/planejar', publish(id));
  } finally {
    await h.close();
  }
  const restarted = await host(file);
  try {
    const c = restarted.client();
    await c.ok('/entrar', { code, handle: 'rui', password: pass });
    assert.equal((await c.ok()).works[0].title, 'Avaliação do jardim');
  } finally {
    await restarted.close();
  }
});
