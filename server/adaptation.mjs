import { insist, text } from './store.mjs';

// The work bank and guides never become a student-chat tool. The teacher selects
// one item; the external model needs the material and support level, not a roster.
function source(db, u, ref) {
  db.requireStaff(u);
  const id = text(ref, 80, 1, 'Questão de origem');
  const q = db.bankFor(u.sid).find((x) => x.id === id);
  insist(q, 'Questão indisponível nesta escola.', 404);
  return q;
}
export function adaptationContext(db, u, ref, cid, uid, day) {
  const q = source(db, u, ref);
  insist(!uid || cid, 'Escolha a turma do estudante.');
  let score = null;
  if (cid) {
    db.allowedClass(u, cid);
    if (uid)
      insist(
        db.get(
          `SELECT m.uid FROM members m JOIN users p ON p.id=m.uid WHERE m.cid=? AND m.uid=? AND p.sid=? AND p.role='estudante'`,
          cid,
          uid,
          u.sid,
        ),
        'Estudante indisponível nesta turma.',
        403,
      );
    const points = `json_extract(a.earned,'$['||i.key||']')`;
    score = db.get(
      `SELECT count(*) items,coalesce(sum(${points}),0) got,coalesce(sum(json_extract(i.value,'$.points')),0) max
      FROM works w JOIN attempts a ON a.wid=w.id JOIN members m ON m.cid=w.cid AND m.uid=a.uid
      JOIN users p ON p.id=m.uid AND p.sid=w.sid AND p.role='estudante' JOIN json_each(w.items) i
      WHERE w.sid=? AND w.cid=? AND w.published=1 AND w.opens<=? AND a.released IS NOT NULL AND typeof(${points}) IN ('integer','real')
      AND json_extract(i.value,'$.stage')=? AND json_extract(i.value,'$.subject')=? AND json_extract(i.value,'$.skill')=? ${uid ? 'AND m.uid=?' : ''}`,
      u.sid,
      cid,
      day,
      q.stage,
      q.subject,
      q.skill,
      ...(uid ? [uid] : []),
    );
  }
  return {
    material: {
      etapa: q.stage,
      disciplina: q.subject,
      habilidade: q.skill,
      tipo: q.kind,
      enunciado: q.prompt,
      alternativas: q.choices,
    },
    score,
    suggested: !score?.max
      ? null
      : score.got / score.max < 0.6
        ? 'base'
        : score.got / score.max < 0.9
          ? 'consolidar'
          : 'desafio',
  };
}
export function saveVariant(db, u, b) {
  const q = source(db, u, b.sourceId);
  insist(b.reviewed === true, 'Revise o enunciado, a resposta e a explicação antes de guardar.');
  insist(['base', 'consolidar', 'desafio'].includes(b.level), 'Escolha um nível de apoio.');
  const explanation = text(b.explanation, 1800, 6, 'Explicação ao estudante');
  insist(
    text(b.prompt, 2000, 6, 'Enunciado') !== q.prompt,
    'Modifique o enunciado da nova versão.',
  );
  return db.newQuestion(
    u,
    {
      ...b,
      kind: q.kind,
      stage: q.stage,
      skill: q.skill,
      subject: q.subject,
      reference: q.reference || '',
    },
    { baseQuestion: q.baseQuestion || q.id, level: b.level, explanation },
  );
}
