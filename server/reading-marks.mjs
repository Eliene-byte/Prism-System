import readings from '../shared/leituras.json' with { type: 'json' };
import { id, insist, text } from './store.mjs';
const chapter = (lesson) =>
  insist(
    typeof lesson === 'string' && Object.hasOwn(readings, lesson),
    'Caderno indisponível.',
    404,
  );
export function readMarks(store, user, lesson) {
  insist(user.role !== 'familia', 'Os destaques são da sala de leitura.', 403);
  chapter(lesson);
  const classes = store.classList(user).map(({ id, name }) => ({ id, name }));
  // Do not fetch the school snapshot, answer keys or learners' private reading logs for a reader.
  const marks = store
    .all(
      `SELECT m.cid AS classId,m.passage,m.tint,m.tag,m.note,m.revision,u.name AS authorName,m.author FROM reading_marks m JOIN classes c ON c.id=m.cid JOIN users u ON u.id=m.author WHERE c.sid=? AND m.lesson=? AND (?='coordenacao' OR EXISTS(SELECT 1 FROM members b WHERE b.uid=? AND b.cid=m.cid)) ORDER BY m.cid,m.passage`,
      user.sid,
      lesson,
      user.role,
      user.id,
    )
    .map(({ author, ...m }) => ({
      ...m,
      editable: user.role === 'coordenacao' || author === user.id,
    }));
  return { classes, marks };
}
export function writeMark(store, user, b) {
  store.requireStaff(user);
  store.allowedClass(user, b.classId);
  chapter(b.lesson);
  insist(
    readings[b.lesson].passages.some((p) => p.key === b.passage),
    'Escolha um trecho da leitura.',
  );
  const keys = [b.classId, b.lesson, b.passage],
    old = store.get(
      'SELECT author,revision FROM reading_marks WHERE cid=? AND lesson=? AND passage=?',
      ...keys,
    );
  insist(
    !old || user.role === 'coordenacao' || old.author === user.id,
    'Este destaque é de outro docente.',
    403,
  );
  insist(
    b.revision === (old?.revision ?? null),
    'O destaque mudou. Atualize antes de editar.',
    409,
  );
  if (b.remove === true) {
    insist(old, 'Destaque já removido.', 409);
    store.run('DELETE FROM reading_marks WHERE cid=? AND lesson=? AND passage=?', ...keys);
  } else {
    insist(['conceito', 'exemplo', 'pergunta'].includes(b.tint), 'Selecione uma cor do marcador.');
    const tag = text(b.tag ?? '', 32, 0, 'Etiqueta'),
      note = text(b.note ?? '', 600, 0, 'Comentário');
    insist(
      !tag || /^#[\p{L}\p{N}_-]+$/u.test(tag),
      'Use uma etiqueta sem espaços, iniciada por #.',
    );
    store.run(
      `INSERT INTO reading_marks(cid,lesson,passage,author,tint,tag,note,revision) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(cid,lesson,passage) DO UPDATE SET author=excluded.author,tint=excluded.tint,tag=excluded.tag,note=excluded.note,revision=excluded.revision`,
      ...keys,
      user.id,
      b.tint,
      tag,
      note,
      id(),
    );
  }
  return readMarks(store, user, b.lesson);
}
