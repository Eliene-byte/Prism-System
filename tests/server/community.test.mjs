import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { host, setup, publish, password } from './helpers.mjs';
const get = async (c) => (await c.ok()).rhythm;
const version = (r) => ({ revision: r.plan?.revision || 0, start: r.plan?.start || null });
const save = async (c, changes = {}) => {
  const r = await get(c);
  await c.ok('/ritmo/organizar', { ...version(r), prefs: { ...r.prefs, ...changes } });
  return get(c);
};
const mark = async (c, task, state) => {
  const r = await get(c);
  await c.ok('/ritmo/marcar', { ...version(r), task, state });
  return get(c);
};
const day = '2026-11-27';
const dm = (u) => 'pessoa:' + u.id,
  room = (cid) => 'turma:' + cid,
  inbox = (c) => c.ok('/conversas'),
  fio = (k) => '/conversas/fio?canal=' + encodeURIComponent(k);
const say = (c, key, body, more = {}) =>
  c.ok('/conversas/enviar', { key, body, nonce: randomUUID(), ...more });

test('o ritmo respeita dias, minutos, foco e formato de cada estudante; a conta, não o dispositivo, é dona do plano', async (t) => {
  const { admin, cid, enter, h } = await setup(t),
    a = await enter('estudante', cid, 'Lia'),
    b = await enter('estudante', cid, 'Caio');
  assert.equal((await get(a.c)).plan, null);
  const time = [0, 0, 0, 0, 15, 0, 0];
  const read = await save(a.c, {
      minutes: time,
      subjects: ['Ciências'],
      format: 'ler',
      goal: 'retomar',
    }),
    practice = await save(b.c, {
      minutes: time,
      subjects: ['Matemática'],
      format: 'praticar',
      goal: 'aplicar',
    });
  assert.deepEqual(
    read.plan.tasks.map((t) => [t.day, t.minutes, t.kind, t.ref]),
    [[day, 15, 'leitura', 'folhas']],
  );
  assert.deepEqual(
    practice.plan.tasks.map((t) => [t.day, t.minutes, t.kind, t.ref]),
    [[day, 15, 'pratica', 'medidas']],
  );
  const reopened = h.client();
  await reopened.ok('/entrar', {
    code: (await admin.ok()).school.code,
    handle: 'lia',
    password: a.pass,
  });
  assert.deepEqual(await get(reopened), read);
  assert.equal((await admin.ok()).rhythm, undefined);
  assert.equal(
    (
      await reopened.call('/ritmo/marcar', {
        ...version(read),
        task: practice.plan.tasks[0].id,
        state: 'feito',
      })
    ).status,
    404,
  );
  for (const invalid of [
    { minutes: [] },
    { minutes: Array(7).fill(0) },
    { minutes: Array(7).fill(-15) },
    { subjects: ['Outra turma'] },
    { format: 'qualquer' },
  ])
    assert.equal(
      (
        await a.c.call('/ritmo/organizar', {
          ...version(read),
          prefs: { ...read.prefs, ...invalid },
        })
      ).status,
      400,
    );
  await mark(reopened, read.plan.tasks[0].id, 'feito');
  assert.equal(
    (await a.c.call('/ritmo/organizar', { ...version(read), prefs: read.prefs })).status,
    409,
  );
  assert.equal((await get(a.c)).plan.tasks[0].state, 'feito');
  assert.equal((await get(b.c)).plan.tasks[0].state, 'pendente');
});

test('uma devolutiva pode mudar a prioridade; falta, nota ainda retida, atividade agendada e rascunho não viram dificuldades', async (t) => {
  const { admin, cid, enter } = await setup(t),
    p = await enter('estudante', cid, 'Lia'),
    f = await enter('familia', p.u.id, 'Alex');
  const w = (await admin.ok('/planejar', publish(cid))).id;
  await admin.ok(
    '/planejar',
    publish(cid, { opens: '2026-11-29', due: '2026-11-30', title: 'Trabalho agendado' }),
  );
  await admin.ok('/planejar', publish(cid, { title: 'Um rascunho docente', publish: false }));
  let r = await save(p.c, { minutes: Array(7).fill(45), goal: 'retomar' });
  assert.equal(r.plan.tasks[0].ref, w);
  assert.ok(!JSON.stringify(r).includes('Um rascunho docente'));
  assert.equal(
    r.plan.tasks.some((t) => t.kind === 'devolutiva'),
    false,
  );
  assert.ok(r.plan.tasks.find((t) => t.title === 'Trabalho agendado').day >= '2026-11-29');
  await p.c.ok('/responder', { workId: w, answers: [0, 'Meu raciocínio.'], submit: true });
  r = await save(p.c);
  assert.equal(r.plan.tasks.find((t) => t.ref === w).delivered, true);
  assert.equal(
    r.plan.tasks.some((t) => t.kind === 'devolutiva'),
    false,
  );
  await admin.ok('/devolver', {
    workId: w,
    studentId: p.u.id,
    earned: [0, 3],
    note: 'Use as medidas na volta.',
  });
  assert.equal(
    (await get(p.c)).plan.tasks.some((t) => t.kind === 'devolutiva'),
    false,
  ); // saved edition
  r = await save(p.c);
  const skill = r.plan.tasks.find((t) => t.kind === 'devolutiva');
  assert.equal(skill.title, 'Medir o contorno');
  assert.match(skill.why, /0 de 2/);
  assert.equal((await f.c.ok()).rhythm, undefined);
  assert.equal((await f.c.call('/ritmo/organizar', {})).status, 403);
});

test('retomada e reserva pessoal reorganizam somente o tempo livre; o histórico atravessa o fim da semana', async (t) => {
  const { h, cid, enter } = await setup(t),
    { c } = await enter('estudante', cid, 'Bia');
  let r = await save(c, { minutes: Array(7).fill(30) });
  const first = r.plan.tasks[0];
  r = await mark(c, first.id, 'rever');
  const follow = r.plan.tasks.find((t) => t.follow === first.id);
  assert.ok(follow);
  assert.ok(follow.day > first.day);
  assert.equal(r.plan.tasks.find((t) => t.id === first.id).state, 'rever');
  const reserve = {
    title: 'Estudar as folhas do pátio',
    day: '2026-11-29',
    minutes: 20,
    ref: 'folhas',
  };
  assert.equal(
    (await c.call('/ritmo/reservar', { ...version(r), ...reserve, ref: 'luz' })).status,
    400,
  );
  await c.ok('/ritmo/reservar', { ...version(r), ...reserve });
  r = await save(c);
  const mine = r.plan.tasks.find((t) => t.kind === 'pessoal');
  assert.equal(mine.title, reserve.title);
  assert.equal(mine.day, reserve.day);
  assert.equal((await c.call('/ritmo/reservar', { ...version(r), ...reserve })).status, 409);
  for (const d of new Set(r.plan.tasks.map((t) => t.day)))
    assert.ok(r.plan.tasks.filter((t) => t.day === d).reduce((n, t) => n + t.minutes, 0) <= 30);
  await c.ok('/ritmo/reservar', { ...version(r), remove: mine.id });
  r = await get(c);
  assert.ok(!r.plan.tasks.some((t) => t.id === mine.id));
  const back = await mark(c, first.id, 'pendente');
  assert.equal(
    back.plan.tasks.some((t) => t.follow === first.id),
    false,
  );
  const latest = await mark(c, back.plan.tasks[0].id, 'rever');
  const oldId = latest.plan.tasks.find((t) => t.state === 'rever').id;
  // Session renewal is independent of the saved week.
  const me = (await c.ok()).me;
  assert.equal(me.name, 'Bia');
  h.set('2026-12-04T04:00:00Z');
  r = await get(c);
  assert.equal(r.plan, null);
  assert.equal(r.history[0].start, day);
  assert.ok(r.history[0].done >= 1);
  const next = await save(c);
  assert.equal(next.plan.start, '2026-12-04');
  assert.ok(next.plan.tasks.some((t) => t.follow === oldId));
});

test('correspondência por vínculo: colegas, docente e sala; marcadores de leitura individuais e reenvio idempotente', async (t) => {
  const { admin, cid, enter, h } = await setup(t),
    a = await enter('estudante', cid, 'Lia'),
    b = await enter('estudante', cid, 'Caio'),
    teacher = await enter('docente', cid, 'Ana'),
    otherClass = (await admin.ok('/turma', { name: 'Outra turma', stage: 'medio' })).id,
    noa = await enter('estudante', otherClass, 'Noa'),
    family = await enter('familia', a.u.id, 'Alex');
  const dir = await inbox(a.c);
  assert.deepEqual(dir.channels.map((x) => x.name).sort(), ['5º ano', 'Ana', 'Caio']);
  assert.ok(dir.channels.every((x) => !('handle' in x) && !('attempts' in x)));
  const msg = 'Vamos estudar a borda da folha?',
    token = randomUUID(),
    m = await say(a.c, dm(b.u), msg, { nonce: token });
  assert.equal((await say(a.c, dm(b.u), msg, { nonce: token })).seq, m.seq);
  assert.equal((await b.c.ok(fio(dm(a.u)))).messages[0].body, msg);
  assert.equal((await inbox(b.c)).unread, 1);
  await b.c.ok('/conversas/ler', { key: dm(a.u), seq: m.seq });
  assert.equal((await inbox(b.c)).unread, 0);
  await say(b.c, dm(a.u), 'Sim, depois da aula!');
  assert.equal((await a.c.ok(fio(dm(b.u)))).messages.length, 2);
  const note = await say(a.c, dm(teacher.u), 'Como começo?');
  assert.equal((await teacher.c.ok(fio(dm(a.u)))).messages[0].seq, note.seq);
  assert.equal((await teacher.c.ok(fio(dm(b.u)))).messages.length, 0);
  const work = (await teacher.c.ok('/planejar', publish(cid))).id;
  await say(teacher.c, room(cid), 'Vamos abrir a proposta da turma.', { workId: work });
  for (const c of [b.c, a.c, teacher.c])
    assert.equal((await c.ok(fio(room(cid)))).messages[0].workId, work);
  assert.equal(
    (
      await a.c.call('/conversas/enviar', {
        key: room(cid),
        body: 'Um material',
        workId: work,
        nonce: randomUUID(),
      })
    ).status,
    403,
  );
  assert.equal(
    (await a.c.call('/conversas/enviar', { key: dm(noa.u), body: 'Oi', nonce: randomUUID() }))
      .status,
    403,
  );
  assert.equal((await noa.c.call(fio(room(cid)))).status, 403);
  assert.equal((await admin.call('/conversas')).status, 403);
  assert.equal((await family.c.call('/conversas')).status, 403);
  assert.equal((await h.client().call('/conversas')).status, 401);
  assert.deepEqual(
    (await a.c.ok()).people.map((x) => x.id),
    [a.u.id],
  );
  assert.ok(!JSON.stringify(await admin.ok()).includes(msg));
  await admin.ok('/desvincular-turma', { person: b.u.id, target: cid });
  assert.equal((await b.c.call(fio(dm(a.u)))).status, 403);
  assert.equal((await a.c.call(fio(dm(b.u)))).status, 403);
});

test('pausa individual, política da escola, sinalização contextual e decisão sem conceder acesso a outras conversas', async (t) => {
  const { admin, cid, enter, h } = await setup(t),
    a = await enter('estudante', cid, 'Lia'),
    b = await enter('estudante', cid, 'Caio'),
    teacher = await enter('docente', cid, 'Bia'),
    alien = h.client();
  await alien.ok('/cadastrar', {
    name: 'Rosa',
    handle: 'rosa',
    school: 'Outra escola',
    password: password(),
  });
  await say(a.c, dm(b.u), 'O resto da conversa continua particular.');
  const m = await say(b.c, dm(a.u), 'Exemplo fictício para sinalizar.');
  await a.c.ok('/conversas/pausar', { key: dm(b.u), blocked: true });
  const denied = (c, key) =>
    c.call('/conversas/enviar', { key, body: 'Mensagem', nonce: randomUUID() });
  assert.equal((await denied(b.c, dm(a.u))).status, 403);
  assert.equal((await denied(a.c, dm(b.u))).status, 403);
  await a.c.ok('/conversas/sinalizar', { key: dm(b.u), seq: m.seq, reason: 'desrespeito' });
  assert.equal((await b.c.call('/convivencia')).status, 403);
  assert.equal((await alien.ok('/convivencia')).reports.length, 0);
  const v = await admin.ok('/convivencia');
  assert.equal(v.reports.length, 1);
  assert.equal(v.reports[0].place, 'Conversa direta');
  assert.ok(!JSON.stringify(v).includes('resto da conversa'));
  await admin.ok('/convivencia/decidir', { seq: m.seq, decision: 'acolhida' });
  const hidden = (await a.c.ok(fio(dm(b.u)))).messages.at(-1);
  assert.equal(hidden.hidden, true);
  assert.equal(hidden.body, '');
  assert.equal((await admin.ok('/convivencia')).history.length, 1);
  await a.c.ok('/conversas/pausar', { key: dm(b.u), blocked: false });
  await say(b.c, dm(a.u), 'Podemos responder de novo.');
  await admin.ok('/convivencia/regra', { peers: false });
  assert.equal((await denied(b.c, dm(a.u))).status, 403);
  await say(a.c, dm(teacher.u), 'Ainda posso perguntar.');
  await say(b.c, room(cid), 'A sala segue aberta.');
  await admin.ok('/convivencia/regra', { peers: true });
  await say(a.c, dm(b.u), 'Voltamos ao exercício.');
  assert.equal(
    (await alien.call('/convivencia/decidir', { seq: m.seq, decision: 'mantida' })).status,
    404,
  );
});

test('paginação estável, fronteira entre escolas e persistência das conversas e do plano no SQLite reaberto', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'prisma-community-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, 'store.sqlite'),
    h = await host(path),
    creds = { name: 'Lia', handle: 'lia', password: password() };
  let plan, key, code;
  try {
    const admin = h.client();
    await admin.ok('/cadastrar', {
      name: 'Rosa',
      handle: 'rosa',
      password: password(),
      school: 'Escola persistente',
    });
    code = (await admin.ok()).school.code;
    const cid = (await admin.ok('/turma', { name: 'Turma de Ciências', stage: 'iniciais' })).id;
    key = room(cid);
    const c = h.client();
    await c.ok('/aceitar', {
      ...creds,
      invite: (await admin.ok('/convite', { role: 'estudante', target: cid })).invite,
    });
    plan = (await save(c)).plan;
    for (let i = 1; i <= 33; i++) await say(c, key, 'Registro ' + i);
    const latest = await c.ok(fio(key));
    assert.equal(latest.messages.length, 30);
    assert.equal(latest.more, true);
    assert.equal(latest.messages[0].body, 'Registro 4');
    const prev = await c.ok(fio(key) + '&antes=' + latest.messages[0].seq);
    assert.equal(prev.more, false);
    assert.deepEqual(
      prev.messages.map((x) => x.body),
      ['Registro 1', 'Registro 2', 'Registro 3'],
    );
    const demo = h.client();
    await demo.ok('/demo', { role: 'estudante' });
    assert.equal((await demo.call(fio(key))).status, 403);
    assert.ok(!(await inbox(demo)).channels.some((x) => x.key === key));
  } finally {
    await h.close();
  }
  const after = await host(path);
  try {
    const c = after.client();
    await c.ok('/entrar', { ...creds, code });
    assert.deepEqual((await get(c)).plan, plan);
    assert.equal((await c.ok(fio(key))).messages.at(-1).body, 'Registro 33');
  } finally {
    await after.close();
  }
});
