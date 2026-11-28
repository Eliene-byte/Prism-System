import { randomInt } from 'node:crypto';
import { datePlus, id, insist, text } from './store.mjs';
import { chapters } from './study-content.mjs';
import { studyReport, simsFor, studentOnly, mondayOf } from './study-report.mjs';

// Every path, including a bookmarked series from an earlier week, rechecks both owner and current enrolment.
const scope = `FROM study_units v JOIN study_editions e ON e.id=v.eid JOIN classes c ON c.id=v.cid JOIN members m ON m.cid=v.cid AND m.uid=e.uid`;
const owned = `e.uid=? AND c.sid=?`;
function unit(db, u, ref) {
  studentOnly(u);
  const row = db.get(
    `SELECT v.* ${scope} WHERE ${owned} AND v.id=?`,
    u.id,
    u.sid,
    text(ref, 80, 1, 'Ficha'),
  );
  insist(row, 'Ficha de estudo indisponível.', 404);
  return row;
}
function series(db, u, ref) {
  studentOnly(u);
  const row = db.get(
    `SELECT p.*,v.deck,v.sheet,v.eid ${scope} JOIN study_series p ON p.unit=v.id WHERE ${owned} AND p.id=?`,
    u.id,
    u.sid,
    text(ref, 80, 1, 'Treino'),
  );
  insist(row, 'Treino indisponível para este acesso.', 404);
  return row;
}
function edition(db, u, eid) {
  studentOnly(u);
  const head = db.get(
    'SELECT id,kind,title,week,created,period FROM study_editions WHERE uid=? AND id=?',
    u.id,
    text(eid, 80, 1, 'Edição'),
  );
  insist(head, 'Edição indisponível.', 404);
  const units = db.all(
    `SELECT v.id,v.sheet,v.reviewed ${scope} WHERE ${owned} AND e.id=? ORDER BY v.position`,
    u.id,
    u.sid,
    head.id,
  );
  insist(units.length, 'Edição indisponível para seus vínculos atuais.', 404);
  const sessions = db.all(
    `SELECT p.unit,p.id,p.mode,p.finished ${scope} JOIN study_series p ON p.unit=v.id WHERE ${owned} AND e.id=?`,
    u.id,
    u.sid,
    head.id,
  );
  // Compare only with the pupil's own released receipt. Never return a school key or a teacher-only grading guide, even after a retry.
  const recalls = new Map(
    db
      .all(
        `SELECT r.unit,r.item,r.answer,w.title,w.items,a.answers,a.earned,a.note ${scope} JOIN study_recalls r ON r.unit=v.id JOIN works w ON w.id=r.wid AND w.cid=v.cid JOIN attempts a ON a.wid=w.id AND a.uid=e.uid AND a.released IS NOT NULL WHERE ${owned} AND e.id=?`,
        u.id,
        u.sid,
        head.id,
      )
      .map((r) => {
        const q = JSON.parse(r.items)[r.item];
        return [
          r.unit,
          {
            title: r.title,
            prompt: q.prompt,
            kind: q.kind,
            choices: q.choices || [],
            answer: r.answer === null ? null : JSON.parse(r.answer),
            ...(r.answer === null
              ? {}
              : {
                  receipt: {
                    answer: JSON.parse(r.answers)[r.item],
                    got: JSON.parse(r.earned)[r.item],
                    max: q.points,
                    note: r.note,
                  },
                }),
          },
        ];
      }),
  );
  return {
    ...head,
    exam: head.kind === 'simulado' ? head.period.slice('simulado:'.length) : null,
    units: units.map((v) => ({
      ...JSON.parse(v.sheet),
      id: v.id,
      reviewed: !!v.reviewed,
      recall: recalls.get(v.id) || null,
      series: sessions
        .filter((s) => s.unit === v.id)
        .map(({ id, mode, finished }) => ({ id, mode, finished })),
    })),
  };
}
export const getEdition = edition;
export function studyArchive(db, u, type, before) {
  studentOnly(u);
  const kind = type || 'tudo';
  insist(['tudo', 'semana', 'livre', 'simulado'].includes(kind), 'Tipo de edição inválido.');
  const cursor = before === null ? Number.MAX_SAFE_INTEGER : Number(before);
  insist(Number.isSafeInteger(cursor) && cursor > 0, 'Página de edições inválida.');
  const list = db.all(
    `SELECT e.id,e.title,e.kind,e.week,e.created,e.rowid seq FROM study_editions e WHERE e.uid=? AND e.rowid<? AND (?='tudo' OR e.kind=?) AND EXISTS(SELECT 1 FROM study_units v JOIN members m ON m.cid=v.cid AND m.uid=e.uid JOIN classes c ON c.id=v.cid WHERE c.sid=? AND v.eid=e.id) ORDER BY e.rowid DESC LIMIT 19`,
    u.id,
    cursor,
    kind,
    kind,
    u.sid,
  );
  return {
    editions: list.slice(0, 18).map(({ seq, ...entry }) => entry),
    next: list.length > 18 ? list[17].seq : null,
  };
}
export function studyDesk(db, u, day, exam = null) {
  const report = studyReport(db, u, day, exam);
  const saved = db.get(
    `SELECT e.id,EXISTS(SELECT 1 FROM study_units v JOIN classes c ON c.id=v.cid JOIN members m ON m.cid=c.id AND m.uid=e.uid WHERE v.eid=e.id AND c.sid=?) visible FROM study_editions e WHERE e.uid=? AND e.period=?`,
    u.sid,
    u.id,
    report.key,
  );
  const history = db.all(
    `SELECT DISTINCT e.id,e.title,e.week,e.created,e.kind ${scope} WHERE ${owned} AND e.period<>? ORDER BY e.created DESC,e.week DESC LIMIT 12`,
    u.id,
    u.sid,
    report.key,
  );
  return {
    report,
    edition: saved?.visible ? { id: saved.id } : null,
    previousEnrolment: !!saved && !saved.visible,
    history,
    exams: simsFor(db, u),
  };
}
// Freeze the edition's evidence, suggested dates and shuffled item bank together. Future corrections change the report only.
function freeze(q) {
  if (q.kind === 'aberta') return { ...q };
  const indexes = q.choices.map((_, i) => i);
  for (let i = indexes.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [indexes[i], indexes[j]] = [indexes[j], indexes[i]];
  }
  return {
    ...q,
    choices: indexes.map((i) => q.choices[i]),
    correct: indexes.indexOf(0),
  };
}
export function createEdition(db, u, b, day) {
  const report = studyReport(db, u, day, b.exam, true);
  insist(
    b.period === report.key,
    'A semana mudou. Atualize o diagnóstico antes de montar a trilha.',
    409,
  );
  const saved = db.get('SELECT id FROM study_editions WHERE uid=? AND period=?', u.id, report.key);
  if (saved) {
    edition(db, u, saved.id);
    return { id: saved.id };
  }
  insist(
    report.eligible,
    'Para montar a trilha, é preciso um capítulo identificado e ao menos uma questão devolvida no período.',
    409,
  );
  const eid = id();
  db.run(
    'INSERT INTO study_editions VALUES(?,?,?,?,?,?,?)',
    eid,
    u.id,
    report.key,
    report.kind,
    report.week,
    report.title,
    day,
  );
  const prefs = JSON.parse(
    db.get('SELECT prefs FROM rhythm_preferences WHERE uid=?', u.id)?.prefs || '{}',
  );
  const minutes = prefs.minutes || [20, 20, 20, 20, 20, 0, 0];
  // A suggestion, not an additional reservation in the student's time budget. Leave unscheduled if no days remain.
  const days = minutes
    .map((m, i) => ({ d: datePlus(report.week, i), m }))
    .filter(({ d, m }) => d >= day && m > 0);
  const rows = report.rows.filter((r) => r.chapter);
  for (const [pos, r] of rows.entries()) {
    const c = chapters[r.chapter],
      focus = c.focuses[r.focus];
    const when =
      days[Math.min(days.length - 1, Math.floor((pos * days.length) / rows.length))]?.d || null;
    const sheet = {
      chapter: r.chapter,
      title: r.title,
      subject: r.subject,
      className: r.className,
      classId: r.classId,
      focus: focus.label,
      band: r.band,
      route: r.recommended,
      why: r.why,
      got: r.got,
      max: r.max,
      delivered: r.delivered,
      assigned: r.lists.length,
      summary: c.summary,
      day: when,
      first:
        prefs.format === 'praticar'
          ? 'pratica'
          : prefs.format === 'ler' || r.band === 'reforcar'
            ? 'leitura'
            : 'filme',
      sources: r.lists.filter((l) => l.released).map((l) => ({ id: l.id, title: l.title })),
    };
    const unitId = id();
    db.run(
      `INSERT INTO study_units(id,eid,cid,chapter,focus,position,sheet,deck) VALUES(?,?,?,?,?,?,?,?)`,
      unitId,
      eid,
      r.classId,
      r.chapter,
      r.focus,
      pos,
      JSON.stringify(sheet),
      JSON.stringify(focus.items.map(freeze)),
    );
    const source = r.candidates?.sort(
      (a, b) => Number(b.focus === r.focus) - Number(a.focus === r.focus) || a.ratio - b.ratio,
    )[0];
    if (source)
      db.run(
        'INSERT INTO study_recalls(unit,wid,item) VALUES(?,?,?)',
        unitId,
        source.wid,
        source.item,
      );
  }
  return { id: eid };
}
export function freeShelf(db, u) {
  studentOnly(u);
  return {
    chapters: Object.entries(chapters).map(([id, c]) => ({
      id,
      title: c.title,
      subject: c.subject,
      focuses: Object.entries(c.focuses).map(([id, f]) => ({
        id,
        label: f.label,
      })),
    })),
  };
}
// Choosing a chapter yourself must not invent an assignment, diagnosis or school grade.
export function freePractice(db, u, b, day) {
  studentOnly(u);
  const c = db.classList(u).find((x) => x.id === text(b.classId, 80, 1, 'Turma'));
  insist(c, 'Turma indisponível para este acesso.', 403);
  insist(
    typeof b.chapter === 'string' && Object.hasOwn(chapters, b.chapter),
    'Escolha um capítulo do acervo.',
  );
  const ch = chapters[b.chapter];
  insist(
    typeof b.focus === 'string' && Object.hasOwn(ch.focuses, b.focus),
    'Escolha uma habilidade deste capítulo.',
  );
  const focus = ch.focuses[b.focus],
    week = mondayOf(day),
    period = ['livre', week, c.id, b.chapter, b.focus].join(':');
  let eid = db.get('SELECT id FROM study_editions WHERE uid=? AND period=?', u.id, period)?.id;
  let uid;
  if (!eid) {
    eid = id();
    uid = id();
    db.run(
      'INSERT INTO study_editions VALUES(?,?,?,?,?,?,?)',
      eid,
      u.id,
      period,
      'livre',
      week,
      'Treino livre · ' + focus.label,
      day,
    );
    const sheet = {
      chapter: b.chapter,
      title: ch.title,
      subject: ch.subject,
      classId: c.id,
      className: c.name,
      focus: focus.label,
      band: 'sem-indicio',
      route: b.mode,
      why: 'Você escolheu este capítulo e esta habilidade para praticar por conta própria.',
      got: 0,
      max: 0,
      delivered: 0,
      assigned: 0,
      summary: ch.summary,
      day,
      first: 'pratica',
      sources: [],
      choice: true,
    };
    db.run(
      'INSERT INTO study_units(id,eid,cid,chapter,focus,position,sheet,deck) VALUES(?,?,?,?,?,0,?,?)',
      uid,
      eid,
      c.id,
      b.chapter,
      b.focus,
      JSON.stringify(sheet),
      JSON.stringify(focus.items.map(freeze)),
    );
  } else uid = db.get('SELECT id FROM study_units WHERE eid=?', eid).id;
  return startSeries(db, u, { unit: uid, mode: b.mode });
}
export function retrySource(db, u, b) {
  const v = unit(db, u, b.unit);
  const rec = db.get(
    `SELECT r.item,r.answer,w.items FROM study_recalls r JOIN works w ON w.id=r.wid AND w.cid=? JOIN attempts a ON a.wid=w.id AND a.uid=? AND a.released IS NOT NULL WHERE r.unit=?`,
    v.cid,
    u.id,
    v.id,
  );
  insist(rec, 'Não há questão devolvida nesta ficha.', 404);
  insist(rec.answer === null, 'A nova tentativa desta ficha já foi guardada.', 409);
  const q = JSON.parse(rec.items)[rec.item];
  const ans = q.kind === 'aberta' ? text(b.answer, 2400, 1, 'Explicação') : b.answer;
  if (q.kind === 'objetiva')
    insist(Number.isInteger(ans) && ans >= 0 && ans < q.choices.length, 'Escolha uma alternativa.');
  db.run('UPDATE study_recalls SET answer=? WHERE unit=?', JSON.stringify(ans), v.id);
  return { id: v.id };
}
export function markReading(db, u, b) {
  const v = unit(db, u, b.unit);
  insist(typeof b.reviewed === 'boolean', 'Registro de leitura inválido.');
  db.run('UPDATE study_units SET reviewed=? WHERE id=?', Number(b.reviewed), v.id);
  return { id: v.id };
}
const blank = (slot) => ({
  slot,
  hinted: false,
  answer: null,
  comparison: null,
});
export function startSeries(db, u, b) {
  const v = unit(db, u, b.unit);
  insist(['essencial', 'desafio'].includes(b.mode), 'Escolha a modalidade do treino.');
  const existing = db.get('SELECT id FROM study_series WHERE unit=? AND mode=?', v.id, b.mode);
  if (existing) return { id: existing.id };
  const sid = id();
  db.run(
    `INSERT INTO study_series(id,unit,mode,state,version) VALUES(?,?,?,?,1)`,
    sid,
    v.id,
    b.mode,
    JSON.stringify([blank(b.mode === 'essencial' ? 0 : 2)]),
  );
  return { id: sid };
}
const independent = (q, s) => q.kind === 'objetiva' && !s.hinted && s.answer === q.correct;
function view(row) {
  const deck = JSON.parse(row.deck),
    sheet = JSON.parse(row.sheet),
    log = JSON.parse(row.state);
  const steps = log.map((s) => {
    const q = deck[s.slot],
      answered = s.answer !== null;
    return {
      prompt: q.prompt,
      kind: q.kind,
      choices: q.choices || [],
      answer: s.answer,
      hint: s.hinted ? q.hint : null,
      comparison: s.comparison,
      ...(answered
        ? {
            solution: q.solution,
            ...(q.kind === 'objetiva'
              ? { correct: q.correct, independent: independent(q, s) }
              : {}),
          }
        : {}),
    };
  });
  return {
    id: row.id,
    editionId: row.eid,
    chapter: sheet.chapter,
    title: sheet.title,
    focus: sheet.focus,
    classId: sheet.classId,
    mode: row.mode,
    version: row.version,
    finished: row.finished,
    needsReview: !!row.needs_review,
    steps,
  };
}
export const getSeries = (db, u, ref) => view(series(db, u, ref));
export function changeStep(db, u, b, day) {
  const row = series(db, u, b.id);
  insist(
    row.version === b.version && !row.finished,
    'O treino mudou em outro acesso ou já terminou. Atualize para continuar.',
    409,
  );
  const log = JSON.parse(row.state),
    s = log.at(-1),
    deck = JSON.parse(row.deck),
    q = deck[s.slot];
  let finished = null,
    review = 0;
  switch (b.action) {
    case 'pista':
      insist(s.answer === null, 'A resposta já foi registrada.', 409);
      s.hinted = true;
      break;
    case 'responder':
      insist(s.answer === null, 'A resposta já foi registrada.', 409);
      if (q.kind === 'aberta') s.answer = text(b.answer, 2400, 1, 'Sua explicação');
      else {
        insist(
          b.answer === 'nao-sei' ||
            (Number.isInteger(b.answer) && b.answer >= 0 && b.answer < q.choices.length),
          'Escolha uma alternativa ou indique que ainda não sabe.',
        );
        s.answer = b.answer;
      }
      break;
    case 'avancar': {
      insist(
        s.answer !== null && q.kind === 'objetiva' && log.length < 3,
        'Responda antes de avançar.',
        409,
      );
      const basic = row.mode === 'essencial',
        solo = independent(q, s);
      // Entry -> gentler scaffold after a hint/miss, otherwise a transfer problem -> written explanation.
      const slot = log.length === 2 ? (basic ? 4 : 5) : basic ? (solo ? 2 : 1) : solo ? 3 : 0;
      log.push(blank(slot));
      break;
    }
    case 'comparar':
      insist(
        log.length === 3 && q.kind === 'aberta' && s.answer !== null,
        'Escreva e leia a referência antes de comparar.',
        409,
      );
      insist(
        ['consegui', 'em-parte', 'retomar'].includes(b.comparison),
        'Escolha como sua explicação se compara à referência.',
      );
      s.comparison = b.comparison;
      finished = day;
      review = Number(
        b.comparison !== 'consegui' ||
          s.hinted ||
          log.slice(0, 2).some((x) => !independent(deck[x.slot], x)),
      );
      break;
    default:
      insist(false, 'Ação de treino inválida.');
  }
  db.run(
    'UPDATE study_series SET state=?,version=version+1,finished=?,needs_review=? WHERE id=?',
    JSON.stringify(log),
    finished,
    review,
    row.id,
  );
  return view({
    ...row,
    state: JSON.stringify(log),
    version: row.version + 1,
    finished,
    needs_review: review,
  });
}
