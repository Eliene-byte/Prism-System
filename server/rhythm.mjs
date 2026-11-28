import { id, datePlus, dayAt, digest, insist, text } from './store.mjs';
import { resources } from './bank.mjs';

// Only recommend destinations that exist in the student's stage. No generated answers or grades.
const shelves = {
  infantil: [
    [
      'asas',
      'Arte e formas',
      'Compare as duas asas da figura. Com um adulto, descreva um detalhe que se repete.',
    ],
  ],
  iniciais: [
    [
      'medidas',
      'Matemática',
      'Desenhe um retângulo e percorra sua borda com o lápis antes de medir.',
    ],
    [
      'folhas',
      'Ciências',
      'Observe uma folha. Anote duas características que outra pessoa conseguiria conferir.',
    ],
    [
      'horta',
      'Matemática',
      'Monte dois canteiros com a mesma área. Compare o comprimento de suas cercas.',
    ],
  ],
  finais: [
    [
      'terra',
      'Geografia',
      'Use o desenho da Terra para explicar por que uma região fica no escuro.',
    ],
    [
      'rotacao',
      'Ciências',
      'Escolha um ponto de partida e faça uma previsão antes de girar o planeta.',
    ],
  ],
  medio: [
    ['luz', 'Física', 'Compare o trajeto da luz antes e depois de atravessar o material.'],
    [
      'coluna',
      'História',
      'Separe um detalhe visível da coluna de uma interpretação sobre seu uso.',
    ],
  ],
};
const defaults = () => ({
  minutes: [20, 20, 20, 20, 20, 0, 0],
  goal: 'equilibrar',
  format: 'variar',
  subjects: [],
});
const weekday = (d) => (new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7;
const short = (d) => d.slice(8) + '/' + d.slice(5, 7);
const pupil = (u) => insist(u.role === 'estudante', 'O plano é individual do estudante.', 403);
const choices = (s) =>
  [
    ...new Set([
      ...s.classes.flatMap((c) => shelves[c.stage].map((row) => row[1])),
      ...s.works.flatMap((w) => w.items.map((q) => q.subject)),
    ]),
  ].sort((a, b) => a.localeCompare(b, 'pt-BR'));
function validate(p, subjects) {
  insist(
    Array.isArray(p?.minutes) &&
      p.minutes.length === 7 &&
      p.minutes.every((m) => [0, 10, 15, 20, 30, 45, 60].includes(m)) &&
      p.minutes.some(Boolean),
    'Escolha ao menos um dia e um tempo disponível válido.',
  );
  insist(
    ['equilibrar', 'retomar', 'aplicar'].includes(p.goal) &&
      ['variar', 'ler', 'praticar'].includes(p.format),
    'Objetivo ou forma de estudo inválidos.',
  );
  insist(
    Array.isArray(p.subjects) &&
      p.subjects.length <= subjects.length &&
      p.subjects.every((x) => subjects.includes(x)),
    'Escolha matérias disponíveis para sua turma.',
  );
  return { minutes: p.minutes, goal: p.goal, subjects: [...new Set(p.subjects)], format: p.format };
}
function project(tasks, s) {
  return tasks
    .filter((t) => s.classes.some((c) => c.id === t.classId))
    .map((t) => {
      if (t.kind === 'entrega' && s.attempts.some((a) => a.workId === t.ref && a.submitted))
        return { ...t, state: t.state === 'rever' ? 'rever' : 'feito', delivered: true };
      return t;
    });
}
function loadWeek(db, u, s) {
  const row = db.get(
    'SELECT * FROM rhythm_weeks WHERE uid=? AND start BETWEEN ? AND ? ORDER BY start DESC LIMIT 1',
    u.id,
    datePlus(s.today, -6),
    s.today,
  );
  return row
    ? { start: row.start, revision: row.revision, tasks: project(JSON.parse(row.tasks), s) }
    : null;
}
function basis(db, u, s) {
  const row = db.get('SELECT prefs FROM rhythm_preferences WHERE uid=?', u.id);
  const prefs = row ? JSON.parse(row.prefs) : defaults(),
    subjects = choices(s);
  prefs.subjects = prefs.subjects.filter((x) => subjects.includes(x));
  return { prefs, subjects, plan: loadWeek(db, u, s) };
}
export function readRhythm(db, u, s) {
  pupil(u);
  const { prefs, subjects, plan } = basis(db, u, s);
  const history = db
    .all(
      'SELECT start,tasks FROM rhythm_weeks WHERE uid=? AND start<? ORDER BY start DESC LIMIT 4',
      u.id,
      plan?.start || datePlus(s.today, -6),
    )
    .map((row) => {
      const tasks = project(JSON.parse(row.tasks), s);
      return {
        start: row.start,
        total: tasks.length,
        done: tasks.filter((t) => t.state !== 'pendente').length,
      };
    });
  const materials = [
    ...new Set(s.classes.flatMap((c) => shelves[c.stage].map(([ref]) => ref))),
  ].map((ref) => ({ ref, title: resources[ref] }));
  return { prefs, subjects, materials, plan, history };
}
function candidates(s, prefs, signals) {
  const list = [],
    until = datePlus(s.today, 6),
    attempts = new Map(s.attempts.map((a) => [a.workId, a]));
  const add = (
    topic,
    kind,
    target,
    ref,
    classId,
    title,
    subject,
    instruction,
    why,
    score,
    extra = {},
  ) =>
    list.push({
      topic,
      kind,
      target,
      ref,
      classId,
      title,
      subject,
      instruction,
      why,
      score,
      ...extra,
    });
  const skills = new Map();
  for (const w of s.works) {
    const a = attempts.get(w.id);
    if (
      w.kind !== 'aula' &&
      ['aberta', 'agendada'].includes(w.phase) &&
      !a?.submitted &&
      w.opens <= until
    )
      add(
        'entrega:' + w.id,
        'entrega',
        'work',
        w.id,
        w.classId,
        w.title,
        w.items[0]?.subject || 'Atividade da turma',
        a
          ? 'Retome seu rascunho. Confira as respostas antes de entregar.'
          : 'Leia as orientações e reserve este bloco para preparar a entrega.',
        `A turma tem uma atividade sem entrega, com prazo em ${short(w.due)}.`,
        200,
        { opens: w.opens, due: w.due },
      );
    if (w.kind === 'aula' && w.opens <= until && w.due >= datePlus(s.today, -7))
      add(
        'aula:' + w.id,
        'aula',
        'work',
        w.id,
        w.classId,
        w.title,
        'Aula da turma',
        'Releia o roteiro da aula e registre uma pergunta para a próxima conversa.',
        `Seu professor incluiu esta aula no planejamento de ${short(w.opens)}.`,
        72,
        { opens: w.opens },
      );
    if (!a?.released || dayAt(Date.parse(a.released)) < datePlus(s.today, -35)) continue;
    for (const [i, q] of w.items.entries()) {
      if (typeof a.earned[i] !== 'number' || !q.points) continue;
      const topic = JSON.stringify([w.classId, q.subject, q.skill]);
      const evidence = skills.get(topic) || { got: 0, possible: 0, latest: '', w, q };
      evidence.got += a.earned[i];
      evidence.possible += q.points;
      if (a.released > evidence.latest) Object.assign(evidence, { latest: a.released, w, q });
      skills.set(topic, evidence);
    }
  }
  for (const [key, { got, possible, w, q }] of skills) {
    const review = got < possible;
    add(
      'habilidade:' + key,
      'devolutiva',
      'work',
      w.id,
      w.classId,
      q.skill,
      q.subject,
      review
        ? 'Leia sua devolutiva e refaça o raciocínio no papel. O que você mudaria?'
        : 'Invente outro exemplo que use esta ideia e explique o que permanece igual.',
      `Nas devolutivas liberadas das últimas cinco semanas, esta habilidade somou ${got.toLocaleString('pt-BR')} de ${possible} pontos. ${review ? 'Há uma ideia para retomar.' : 'É hora de transferir a ideia para outra situação.'}`,
      (review ? 88 + (1 - got / possible) * 14 : 57) +
        (prefs.subjects.includes(q.subject) ? 16 : 0) +
        (prefs.goal === (review ? 'retomar' : 'aplicar') ? 20 : 0),
    );
  }
  const stages = new Set();
  for (const c of s.classes) {
    if (stages.has(c.stage)) continue;
    stages.add(c.stage);
    for (const [ref, subject, prompt] of shelves[c.stage]) {
      const lab = ['rotacao', 'horta'].includes(ref);
      const menu = lab
        ? [['laboratorio', 'material']]
        : [
            ['leitura', 'material'],
            ['pratica', 'practice'],
          ];
      for (const [kind, target] of menu) {
        const focus = prefs.subjects.includes(subject),
          match = prefs.format === (kind === 'leitura' ? 'ler' : 'praticar');
        const byGoal = prefs.goal === (kind === 'leitura' ? 'retomar' : 'aplicar');
        add(
          kind + ':' + ref,
          kind,
          target,
          ref,
          c.id,
          resources[ref].replace('Laboratório: ', ''),
          subject,
          kind === 'pratica'
            ? 'Abra a página Praticar, tente o exercício e explique sua escolha com suas palavras.'
            : prompt,
          focus
            ? `${subject} está entre as matérias que você escolheu priorizar.`
            : match
              ? 'Este formato combina com a maneira que você escolheu estudar.'
              : byGoal
                ? `Uma proposta para ${kind === 'leitura' ? 'rever as bases' : 'aplicar uma ideia'}, como você escolheu.`
                : `Material da etapa de ${c.name} para variar a prática da semana.`,
          46 + (focus ? 24 : 0) + (match ? 19 : 0) + (byGoal ? 13 : 0),
        );
      }
    }
    add(
      'atlas:' + c.stage,
      'atlas',
      'atlas',
      c.stage,
      c.id,
      'Prática no Atlas',
      'Percurso individual',
      'Faça a sondagem ou siga a próxima prática disponível no seu Atlas.',
      'O Atlas escolhe a prática a partir das tentativas deste navegador, sem enviá-las à escola.',
      65 + (prefs.goal === 'retomar' ? 12 : 0) + (prefs.format === 'praticar' ? 9 : 0),
    );
  }
  for (const t of signals.values()) {
    if (t.state !== 'rever' || !s.classes.some((c) => c.id === t.classId)) continue;
    // A submitted or expired assignment can be reread, not assigned as a new delivery.
    const title = t.title.replace(/^Retomar: /, '');
    add(
      t.topic,
      'retomada',
      t.target,
      t.ref,
      t.classId,
      'Retomar: ' + title,
      t.subject,
      'Tente explicar de outro jeito. Se a dúvida continuar, converse com um professor.',
      `Você marcou “Preciso retomar” em ${short(dayAt(Date.parse(t.marked)))}. Este bloco volta à sua pergunta.`,
      180,
      { opens: datePlus(dayAt(Date.parse(t.marked)), 1), follow: t.id },
    );
  }
  return list;
}
function arrange(db, u, s, prefs, start, existing) {
  const kept = existing.filter((t) => t.state !== 'pendente' || t.kind === 'pessoal');
  const prior = db.all(
    'SELECT tasks FROM rhythm_weeks WHERE uid=? AND start<? ORDER BY start DESC LIMIT 4',
    u.id,
    start,
  );
  const signals = new Map();
  for (const t of [...prior.flatMap((r) => JSON.parse(r.tasks)), ...kept]
    .filter((t) => t.marked)
    .sort((a, b) => a.marked.localeCompare(b.marked)))
    signals.set(t.topic, t);
  const list = candidates(s, prefs, signals),
    tasks = [...kept];
  for (let n = 0; n < 7; n++) {
    const day = datePlus(start, n);
    if (day < s.today) continue;
    let remaining =
      prefs.minutes[weekday(day)] -
      kept.filter((t) => t.day === day).reduce((sum, t) => sum + t.minutes, 0);
    while (remaining >= 10) {
      const options = list
        .flatMap((c) => {
          if ((c.opens && c.opens > day) || (c.due && c.due < day)) return [];
          const used = tasks.filter((t) => t.topic === c.topic),
            evergreen = ['atlas', 'leitura', 'laboratorio', 'pratica'].includes(c.kind);
          if (
            c.follow
              ? tasks.some((t) => t.follow === c.follow)
              : used.length && (!evergreen || used.length >= (c.kind === 'atlas' ? 3 : 2))
          )
            return [];
          if (
            used.some(
              (t) =>
                t.day === day ||
                (evergreen && [datePlus(day, -1), datePlus(day, 1)].includes(t.day)),
            )
          )
            return [];
          const repeatedFormat = tasks.filter((t) => t.day === day && t.kind === c.kind).length;
          return [{ c, rank: c.score - used.length * 35 - repeatedFormat * 12 }];
        })
        .sort((a, b) => b.rank - a.rank || (a.c.due || '').localeCompare(b.c.due || ''));
      if (!options.length) break;
      const { score, opens, due, ...item } = options[0].c;
      const minutes = remaining <= 20 ? remaining : remaining === 30 ? 15 : 20;
      tasks.push({ ...item, id: id(), day, minutes, state: 'pendente' });
      remaining -= minutes;
    }
  }
  return tasks.sort((a, b) => a.day.localeCompare(b.day));
}
function assertCurrent(plan, b) {
  insist(
    (b.start ?? null) === (plan?.start ?? null) && b.revision === (plan?.revision ?? 0),
    'Seu plano mudou. Atualize a página antes de ajustar a semana.',
    409,
  );
}
function persist(db, u, start, revision, tasks) {
  db.run(
    'INSERT INTO rhythm_weeks VALUES(?,?,?,?) ON CONFLICT(uid,start) DO UPDATE SET revision=excluded.revision,tasks=excluded.tasks',
    u.id,
    start,
    revision,
    JSON.stringify(tasks),
  );
}
// Call both mutations inside a transaction; the browser never supplies tasks or scores.
export function saveRhythm(db, u, b, day) {
  pupil(u);
  const s = db.snapshot(u, day);
  writeRhythm(db, u, s, loadWeek(db, u, s), b, []);
}
function writeRhythm(db, u, s, plan, b, additions) {
  const day = s.today,
    start = plan?.start || day,
    existing = [...(plan?.tasks || []), ...additions];
  assertCurrent(plan, b);
  insist(s.classes.length, 'A escola precisa vincular pelo menos uma turma.', 409);
  const prefs = validate(b.prefs, choices(s));
  for (let i = 0; i < 7; i++) {
    const dayOfPlan = datePlus(start, i);
    if (dayOfPlan >= day) ensureRoom(existing, dayOfPlan, prefs, 0);
  }
  const tasks = arrange(db, u, s, prefs, start, existing);
  db.run(
    'INSERT INTO rhythm_preferences VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET prefs=excluded.prefs',
    u.id,
    JSON.stringify(prefs),
  );
  persist(db, u, start, (plan?.revision || 0) + 1, tasks);
}
export function markRhythm(db, u, b, day, stamp) {
  pupil(u);
  const s = db.snapshot(u, day),
    { plan, prefs } = readRhythm(db, u, s);
  assertCurrent(plan, b);
  const task = plan?.tasks.find((t) => t.id === b.task);
  insist(task, 'Bloco indisponível neste plano.', 404);
  insist(!task.delivered, 'Esta entrega já está registrada.', 409);
  insist(['pendente', 'feito', 'rever'].includes(b.state), 'Registro de estudo inválido.');
  const adapt = task.state === 'rever' || b.state === 'rever';
  Object.assign(task, { state: b.state, marked: b.state === 'pendente' ? null : stamp });
  persist(
    db,
    u,
    plan.start,
    plan.revision + 1,
    adapt ? arrange(db, u, s, prefs, plan.start, plan.tasks) : plan.tasks,
  );
}

function ensureRoom(tasks, when, prefs, extra) {
  const fixed = tasks
    .filter((t) => t.day === when && (t.kind === 'pessoal' || t.state !== 'pendente'))
    .reduce((n, t) => n + t.minutes, 0);
  insist(
    fixed + extra <= prefs.minutes[weekday(when)],
    `Tempo insuficiente em ${short(when)}. Há ${fixed} min já registrados ou reservados; escolha outro dia ou aumente a disponibilidade.`,
    409,
  );
}
export function reserveRhythm(db, u, b, day) {
  pupil(u);
  const s = db.snapshot(u, day),
    { plan, prefs } = readRhythm(db, u, s);
  assertCurrent(plan, b);
  insist(plan, 'Monte a semana antes de reservar um bloco.', 409);
  if (b.remove) {
    const t = plan.tasks.find((t) => t.id === b.remove);
    insist(
      t?.kind === 'pessoal' && t.state === 'pendente',
      'Apenas reservas suas ainda não registradas podem ser retiradas.',
      409,
    );
    plan.tasks = plan.tasks.filter((t) => t.id !== b.remove);
  } else {
    const when = Array.from({ length: 7 }, (_, i) => datePlus(plan.start, i)).find(
      (d) => d === b.day && d >= day,
    );
    insist(when, 'Escolha um dia disponível neste plano.');
    insist([10, 15, 20, 30, 45, 60].includes(b.minutes), 'Duração inválida.');
    ensureRoom(plan.tasks, when, prefs, b.minutes);
    const ref = text(b.ref, 80, 1, 'Material');
    const classroom = s.classes.find((c) => shelves[c.stage].some(([r]) => r === ref));
    insist(classroom, 'Material indisponível para esta etapa.');
    const [, subject, instruction] = shelves[classroom.stage].find(([r]) => r === ref);
    const rid = id();
    plan.tasks.push({
      id: rid,
      topic: 'pessoal:' + rid,
      kind: 'pessoal',
      target: 'material',
      ref,
      classId: classroom.id,
      title: text(b.title, 100, 2, 'Nome do bloco'),
      subject,
      instruction,
      why: 'Você reservou este material, a data e o tempo deste bloco.',
      minutes: b.minutes,
      day: when,
      state: 'pendente',
    });
  }
  persist(db, u, plan.start, plan.revision + 1, arrange(db, u, s, prefs, plan.start, plan.tasks));
}

// Assistant contract: never expose a Campus, the text of a protected block, a
// student's identity or a school identifier to the external text model.
function brief(db, u, s) {
  insist(s.classes.length, 'É preciso uma turma vinculada para organizar a semana escolar.', 403);
  const { prefs, subjects, plan } = basis(db, u, s),
    start = plan?.start || s.today;
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = datePlus(start, i);
    const fixed = (plan?.tasks || []).filter(
      (t) => t.day === date && (t.kind === 'pessoal' || t.state !== 'pendente'),
    );
    return { date, weekday: weekday(date), locked: fixed.reduce((n, t) => n + t.minutes, 0) };
  });
  const data = { today: s.today, exists: !!plan, prefs, subjects, days };
  // Also invalidate an un-applied proposal on a membership change, new week,
  // manual edit or submission. This opaque token stays on the Prisma side.
  const expected = digest(
    JSON.stringify([u.id, s.classes.map((c) => c.id).sort(), plan?.revision || 0, data]),
  );
  return { plan, data, expected };
}
export function assistantWeek(db, u, day) {
  pupil(u);
  const { data, expected } = brief(db, u, db.snapshot(u, day));
  return { data, expected };
}
export function applyAssistantWeek(db, u, b, day) {
  pupil(u);
  insist(b.confirmed === true, 'Confira e confirme sua nova semana.');
  const s = db.snapshot(u, day),
    { plan, data, expected } = brief(db, u, s);
  insist(
    b.expected === expected,
    'A semana ou o vínculo mudou. Gere uma proposta atual antes de aplicar.',
    409,
  );
  insist(
    Array.isArray(b.blocks) && b.blocks.length <= 3,
    'Use no máximo três novas reservas pessoais.',
  );
  const additions = b.blocks.map((x) => {
    insist(
      x && data.days.some((d) => d.date === x.date && d.date >= day),
      'A reserva precisa ficar nos dias disponíveis desta semana.',
    );
    insist([10, 15, 20, 30, 45, 60].includes(x.minutes), 'Duração de reserva inválida.');
    const rid = id();
    return {
      id: rid,
      topic: 'pessoal:' + rid,
      kind: 'pessoal',
      target: 'livre',
      ref: '',
      classId: s.classes[0].id,
      subject: 'Estudo livre',
      title: text(x.title, 100, 2, 'Nome da reserva'),
      instruction: text(x.instruction, 360, 4, 'Atividade da reserva'),
      why: 'Reserva proposta pelo assistente e confirmada por você.',
      minutes: x.minutes,
      day: x.date,
      state: 'pendente',
    };
  });
  const prefs = validate(b.prefs, data.subjects),
    old = data.prefs;
  insist(
    !plan ||
      additions.length ||
      prefs.goal !== old.goal ||
      prefs.format !== old.format ||
      prefs.minutes.some((m, i) => m !== old.minutes[i]) ||
      prefs.subjects.length !== old.subjects.length ||
      prefs.subjects.some((name) => !old.subjects.includes(name)),
    'A proposta não modifica seu plano.',
  );
  writeRhythm(
    db,
    u,
    s,
    plan,
    { prefs: b.prefs, start: plan?.start ?? null, revision: plan?.revision ?? 0 },
    additions,
  );
  return { revision: (plan?.revision || 0) + 1 };
}
