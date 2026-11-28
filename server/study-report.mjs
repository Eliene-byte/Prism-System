import { datePlus, insist, text } from './store.mjs';
import { chapters, focusForItem, chapterForResource } from './study-content.mjs';
export const mondayOf = (day) =>
  datePlus(day, -((new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7));
export const studentOnly = (u) =>
  insist(u.role === 'estudante', 'Este caderno de treino é individual do estudante.', 403);
const status = (got, max) =>
  !max ? 'sem-indicio' : got / max < 0.6 ? 'reforcar' : got / max < 0.9 ? 'consolidar' : 'ampliar';
export function totals(rows) {
  const all = new Map(rows.flatMap((r) => r.lists.map((l) => [l.id, l])));
  return {
    assigned: all.size,
    submitted: [...all.values()].filter((l) => l.submitted).length,
    released: [...all.values()].filter((l) => l.released).length,
    full: rows.reduce((n, r) => n + r.full, 0),
    partial: rows.reduce((n, r) => n + r.partial, 0),
    zero: rows.reduce((n, r) => n + r.zero, 0),
    got: rows.reduce((n, r) => n + r.got, 0),
    max: rows.reduce((n, r) => n + r.max, 0),
  };
}
export function simsFor(db, u) {
  return db.all(
    `SELECT w.id,w.title,w.due FROM works w JOIN classes c ON c.id=w.cid JOIN members m ON m.cid=c.id AND m.uid=? JOIN attempts a ON a.wid=w.id AND a.uid=m.uid
  WHERE c.sid=? AND c.stage='medio' AND w.kind='simulado' AND w.published=1 AND a.released IS NOT NULL ORDER BY w.due DESC,w.title`,
    u.id,
    u.sid,
  );
}
export function studyReport(db, u, day, exam = null, collectSources = false) {
  studentOnly(u);
  const week = mondayOf(day),
    from = datePlus(week, -7),
    through = datePlus(week, -1);
  const test = exam ? simsFor(db, u).find((x) => x.id === text(exam, 80, 1, 'Simulado')) : null;
  if (exam) insist(test, 'Simulado não disponível neste acesso.', 404);
  const works = db.all(
    `SELECT w.id,w.title,w.cid,w.resource,w.items,w.due,c.name,t.chapter,COALESCE(t.place,'casa') place,a.submitted,a.released,a.earned
  FROM works w JOIN classes c ON c.id=w.cid JOIN members m ON m.cid=c.id AND m.uid=? LEFT JOIN attempts a ON a.wid=w.id AND a.uid=m.uid LEFT JOIN study_work_tags t ON t.wid=w.id
  WHERE c.sid=? AND w.sid=c.sid AND w.published=1 AND ${test ? "w.kind='simulado' AND w.id=?" : "w.kind='tarefa' AND COALESCE(t.place,'casa') IN ('sala','casa') AND w.opens<=COALESCE(t.ended,w.due) AND COALESCE(t.ended,w.due) BETWEEN ? AND ?"} ORDER BY w.due,w.title,w.id`,
    u.id,
    u.sid,
    ...(test ? [test.id] : [from, through]),
  );
  const prefs = JSON.parse(
    db.get('SELECT prefs FROM rhythm_preferences WHERE uid=?', u.id)?.prefs || '{}',
  );
  const groups = new Map();
  for (const w of works) {
    const earned = w.released ? JSON.parse(w.earned) : [];
    for (const [i, q] of JSON.parse(w.items).entries()) {
      const tag = focusForItem.get(q.baseQuestion || q.id),
        chapter = w.chapter || tag?.chapter || chapterForResource(w.resource) || '',
        key = w.cid + ':' + chapter;
      const group = groups.get(key) || {
        chapter,
        classId: w.cid,
        className: w.name,
        title: chapters[chapter]?.title || 'Sem capítulo associado',
        subject: chapters[chapter]?.subject || 'Outras atividades',
        lists: [],
        skills: [],
        got: 0,
        max: 0,
        questions: 0,
        full: 0,
        partial: 0,
        zero: 0,
      };
      if (!group.lists.some((l) => l.id === w.id))
        group.lists.push({
          id: w.id,
          title: w.title,
          place: test ? 'simulado' : w.place,
          submitted: !!w.submitted,
          released: !!w.released,
        });
      if (w.released && Number.isFinite(earned[i])) {
        group.got += earned[i];
        group.max += q.points;
        group.questions++;
        group[earned[i] === q.points ? 'full' : earned[i] === 0 ? 'zero' : 'partial']++;
        const focus = tag?.chapter === chapter ? tag.focus : null;
        if (collectSources)
          (group.candidates ??= []).push({
            wid: w.id,
            item: i,
            focus,
            ratio: earned[i] / q.points,
          });
        const skill = group.skills.find((s) => s.name === q.skill && s.focus === focus) || {
          name: q.skill,
          focus,
          got: 0,
          max: 0,
        };
        if (!group.skills.includes(skill)) group.skills.push(skill);
        skill.got += earned[i];
        skill.max += q.points;
      }
      groups.set(key, group);
    }
  }
  const rows = [...groups.values()]
    .map((g) => {
      const sorted = g.skills.sort(
        (a, b) => a.got / a.max - b.got / b.max || a.name.localeCompare(b.name, 'pt-BR'),
      );
      const focus =
        sorted.find((s) => s.focus)?.focus ||
        Object.keys(chapters[g.chapter]?.focuses || {})[0] ||
        null;
      const band = status(g.got, g.max),
        delivered = g.lists.filter((l) => l.submitted).length;
      // Only private practice from BEFORE this academic week can influence a new edition.
      const prior =
        g.chapter &&
        db.get(
          `SELECT v.focus,p.needs_review FROM study_series p JOIN study_units v ON v.id=p.unit JOIN study_editions e ON e.id=v.eid WHERE e.uid=? AND v.cid=? AND v.chapter=? AND p.finished>=? AND p.finished<? ORDER BY p.finished DESC,p.rowid DESC LIMIT 1`,
          u.id,
          g.classId,
          g.chapter,
          datePlus(week, -28),
          week,
        );
      const supported = !!(prior?.needs_review && chapters[g.chapter]?.focuses[prior.focus]),
        selected = supported ? prior.focus : focus;
      const ratio = g.max ? g.got / g.max : 0;
      const weakSkill = sorted.find((s) => s.focus === selected);
      const recommended =
        band === 'ampliar' && !supported && (!weakSkill || weakSkill.got / weakSkill.max >= 0.9)
          ? 'desafio'
          : 'essencial';
      const why = !g.max
        ? 'Sem pontuação liberada para este capítulo. O treino é exploratório, não um sinal de dificuldade.'
        : !g.chapter
          ? 'A lista não tem um capítulo associado; a nota entra no relatório, não gera exercícios desconectados.'
          : supported
            ? 'No treino anterior você precisou de apoio ou escolheu retomar. Vamos revisitar essa habilidade, sem alterar sua nota.'
            : recommended === 'desafio'
              ? 'A devolutiva indica espaço para aplicar a ideia em uma situação nova.'
              : `A prática começa por ${chapters[g.chapter].focuses[selected].label.toLocaleLowerCase('pt-BR')}${sorted.some((s) => s.focus === selected) ? ', considerando a proporção de pontos por habilidade.' : ', como ponto de entrada no capítulo indicado.'}`;
      const rank =
        g.max && g.chapter
          ? (1 - ratio) * 100 +
            (1 - delivered / g.lists.length) * 6 +
            (supported ? 12 : 0) +
            (prefs.subjects?.some((x) => x === g.subject || g.subject.split(' e ').includes(x))
              ? 4
              : 0)
          : -100;
      return {
        ...g,
        band,
        delivered,
        focus: selected,
        focusLabel: chapters[g.chapter]?.focuses[selected]?.label || null,
        recommended,
        why,
        rank,
      };
    })
    .sort(
      (a, b) =>
        b.rank - a.rank ||
        a.title.localeCompare(b.title, 'pt-BR') ||
        a.classId.localeCompare(b.classId),
    );
  return {
    key: test ? 'simulado:' + test.id : 'semana:' + week,
    kind: test ? 'simulado' : 'semana',
    title: test?.title || 'Trilha da semana',
    week,
    from: test?.due || from,
    through: test?.due || through,
    rows,
    totals: totals(rows),
    eligible: rows.some((r) => r.chapter) && rows.some((r) => r.questions > 0),
  };
}
