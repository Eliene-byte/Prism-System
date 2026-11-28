import { chapters, chapterForResource, focusForItem } from './study-content.mjs';
import { studentOnly } from './study-report.mjs';

// All periods, not just the last weekly edition. No names, dates, class IDs,
// titles, answers, grading guides, messages or personal notes cross this projection.
export function trailEvidence(db, user, day) {
  studentOnly(user);
  const args = [user.id, user.sid, day];
  const works = `FROM works w JOIN classes c ON c.id=w.cid AND c.sid=w.sid
    JOIN members m ON m.cid=c.id AND m.uid=?
    LEFT JOIN attempts a ON a.wid=w.id AND a.uid=m.uid`;
  const visible = `c.sid=? AND w.published=1 AND w.opens<=? AND w.kind IN ('tarefa','prova','simulado')`;
  const participation = db.get(
    `SELECT count(*) propostas, count(a.submitted) entregas,
    count(a.released) devolutivas ${works} WHERE ${visible}`,
    ...args,
  );
  const scores = new Map();
  const itemScore = `json_extract(a.earned,'$['||q.key||']')`;
  for (const r of db.all(
    `SELECT t.chapter,w.resource,coalesce(json_extract(q.value,'$.baseQuestion'),json_extract(q.value,'$.id')) item,
    count(*) items, sum(${itemScore}) got, sum(json_extract(q.value,'$.points')) max
    ${works} LEFT JOIN study_work_tags t ON t.wid=w.id JOIN json_each(w.items) q
    WHERE ${visible} AND a.released IS NOT NULL AND typeof(${itemScore}) IN ('real','integer')
    GROUP BY t.chapter,w.resource,item`,
    ...args,
  )) {
    const tag = focusForItem.get(r.item);
    const chapter = Object.hasOwn(chapters, r.chapter)
      ? r.chapter
      : tag?.chapter || chapterForResource(r.resource) || 'outros';
    const focus = tag?.chapter === chapter ? tag.focus : null;
    const key = `${chapter}:${focus}`;
    const group = scores.get(key) || { chapter, focus, items: 0, got: 0, max: 0 };
    for (const k of ['items', 'got', 'max']) group[k] += r[k];
    scores.set(key, group);
  }
  const practice = db
    .all(
      `SELECT v.chapter,v.focus,count(*) started,count(p.finished) finished,
    sum(CASE WHEN p.finished IS NOT NULL AND p.needs_review=1 THEN 1 ELSE 0 END) review
    FROM study_series p JOIN study_units v ON v.id=p.unit JOIN study_editions e ON e.id=v.eid
    JOIN members m ON m.uid=e.uid AND m.cid=v.cid JOIN classes c ON c.id=m.cid
    WHERE e.uid=? AND c.sid=? GROUP BY v.chapter,v.focus ORDER BY v.chapter,v.focus`,
      user.id,
      user.sid,
    )
    .filter(
      (r) =>
        Object.hasOwn(chapters, r.chapter) && Object.hasOwn(chapters[r.chapter].focuses, r.focus),
    );
  // Checkmarks in the seven-day organizer are participation, not grades.
  const organizer = db.get(
    `SELECT count(*) blocks,
    count(CASE WHEN json_extract(t.value,'$.state')='feito' THEN 1 END) done,
    count(CASE WHEN json_extract(t.value,'$.state')='rever' THEN 1 END) review
    FROM rhythm_weeks r JOIN json_each(r.tasks) t JOIN members m ON m.uid=r.uid AND m.cid=json_extract(t.value,'$.classId')
    JOIN classes c ON c.id=m.cid WHERE r.uid=? AND c.sid=?`,
    user.id,
    user.sid,
  );
  return {
    stages: db
      .all(
        'SELECT DISTINCT c.stage FROM classes c JOIN members m ON m.cid=c.id WHERE m.uid=? AND c.sid=? ORDER BY c.stage',
        user.id,
        user.sid,
      )
      .map((x) => x.stage),
    participation,
    scores: [...scores.values()],
    practice,
    organizer,
  };
}
