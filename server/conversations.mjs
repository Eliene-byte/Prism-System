import { insist, text } from './store.mjs';

const participant = (u) =>
  insist(
    ['docente', 'estudante'].includes(u.role),
    'As conversas são dos estudantes e docentes vinculados.',
    403,
  );
const directKey = (a, b) => 'd:' + [a, b].sort().join(':');
const policy = (db, sid) => db.get('SELECT peers FROM talk_settings WHERE sid=?', sid)?.peers !== 0;
const reasons = ['desrespeito', 'dados', 'outro'];
const number = (v, label) => {
  insist(typeof v === 'number' && Number.isSafeInteger(v) && v > 0, `${label} inválido.`);
  return v;
};
// A chat directory is NOT the academic roster: only display identity and shared classes.
function members(db, u, only) {
  participant(u);
  const groups = !only || only.startsWith('turma:') ? db.classList(u) : [],
    peersAllowed = policy(db, u.sid),
    channels = new Map();
  for (const c of groups)
    if (!only || only === 'turma:' + c.id)
      channels.set('turma:' + c.id, {
        key: 'turma:' + c.id,
        channel: 'c:' + c.id,
        name: c.name,
        role: 'turma',
        classIds: [c.id],
        blocked: false,
        writable: true,
      });
  if (only && !only.startsWith('pessoa:')) return channels;
  const contacts = db.all(
    `SELECT p.id,p.name,p.role,c.id AS cid,
    EXISTS(SELECT 1 FROM talk_blocks b WHERE b.uid=? AND b.peer=p.id) AS blocked,
    EXISTS(SELECT 1 FROM talk_blocks b WHERE b.uid=p.id AND b.peer=?) AS unavailable
    FROM members mine JOIN classes c ON c.id=mine.cid JOIN members m ON m.cid=c.id JOIN users p ON p.id=m.uid
    WHERE mine.uid=? AND c.sid=? AND p.sid=c.sid AND p.id<>? AND p.role IN ('estudante','docente') ${only ? 'AND p.id=?' : ''} ORDER BY p.name,c.name`,
    u.id,
    u.id,
    u.id,
    u.sid,
    u.id,
    ...(only ? [only.slice(7)] : []),
  );
  for (const p of contacts) {
    const key = 'pessoa:' + p.id,
      existing = channels.get(key);
    if (existing) {
      existing.classIds.push(p.cid);
      continue;
    }
    const restricted = !peersAllowed && u.role === 'estudante' && p.role === 'estudante';
    channels.set(key, {
      key,
      channel: directKey(u.id, p.id),
      name: p.name,
      role: p.role,
      classIds: [p.cid],
      blocked: !!p.blocked,
      restricted,
      writable: !p.blocked && !p.unavailable && !restricted,
    });
  }
  return channels;
}
function allowed(db, u, key) {
  key = text(key, 90, 1, 'Conversa');
  const r = members(db, u, key).get(key);
  insist(r, 'Esta conversa não está disponível para este acesso.', 403);
  return r;
}
export function directory(db, u) {
  const rooms = [...members(db, u).values()];
  // Two indexed range lookups per authorized thread in a single SQL statement. Never enumerate a school's other private threads.
  const rows = db.all(
    `WITH wanted(channel) AS (SELECT value FROM json_each(?))
    SELECT w.channel,
      (SELECT created FROM talk_posts WHERE sid=? AND channel=w.channel ORDER BY seq DESC LIMIT 1) AS lastAt,
      (SELECT COUNT(*) FROM talk_posts WHERE sid=? AND channel=w.channel AND hidden=0 AND author<>? AND seq>COALESCE(r.upto,0)) AS unread
    FROM wanted w LEFT JOIN talk_reads r ON r.uid=? AND r.channel=w.channel`,
    JSON.stringify(rooms.map((r) => r.channel)),
    u.sid,
    u.sid,
    u.id,
    u.id,
  );
  const stats = new Map(rows.map((r) => [r.channel, r]));
  const channels = rooms.map(({ channel, ...r }) => ({
    ...r,
    unread: stats.get(channel).unread,
    lastAt: stats.get(channel).lastAt,
  }));
  return { channels, unread: channels.reduce((n, c) => n + c.unread, 0) };
}
export function thread(db, u, key, before) {
  const r = allowed(db, u, key),
    limit = 30;
  const cursor = before === null ? Number.MAX_SAFE_INTEGER : number(Number(before), 'Página');
  const rows = db.all(
    `SELECT m.seq,m.author,u.name,u.role,m.body,m.created,m.hidden,w.id AS workId,w.title AS workTitle,
    EXISTS(SELECT 1 FROM talk_reports f WHERE f.uid=? AND f.post=m.seq) AS reported
    FROM talk_posts m JOIN users u ON u.id=m.author LEFT JOIN talk_resources tr ON tr.post=m.seq AND m.hidden=0 LEFT JOIN works w ON w.id=tr.wid AND w.sid=m.sid AND w.published=1 WHERE m.sid=? AND m.channel=? AND m.seq<? ORDER BY m.seq DESC LIMIT ?`,
    u.id,
    u.sid,
    r.channel,
    cursor,
    limit + 1,
  );
  return {
    messages: rows
      .slice(0, limit)
      .reverse()
      .map((m) => ({
        ...m,
        hidden: !!m.hidden,
        reported: !!m.reported,
        body: m.hidden ? '' : m.body,
      })),
    more: rows.length > limit,
  };
}
export function post(db, u, b, stamp) {
  const r = allowed(db, u, b.key);
  insist(r.writable, 'O envio está pausado nesta conversa.', 403);
  const body = text(b.body, 1600, 1, 'Mensagem'),
    nonce = text(b.nonce, 80, 8, 'Identificador de envio');
  let workId = null;
  if (b.workId != null) {
    insist(
      u.role === 'docente' && r.role === 'turma',
      'Somente docentes vinculam publicações no canal da turma.',
      403,
    );
    const w = db.get(
      'SELECT id FROM works WHERE id=? AND sid=? AND cid=? AND published=1',
      text(b.workId, 80, 1, 'Publicação'),
      u.sid,
      r.classIds[0],
    );
    insist(w, 'Escolha uma publicação desta sala.', 400);
    workId = w.id;
  }
  const prior = db.get(
    'SELECT m.seq,m.channel,m.body,r.wid FROM talk_posts m LEFT JOIN talk_resources r ON r.post=m.seq WHERE author=? AND nonce=?',
    u.id,
    nonce,
  );
  if (prior) {
    insist(
      prior.channel === r.channel && prior.body === body && prior.wid === workId,
      'Este envio já foi usado.',
      409,
    );
    return { seq: prior.seq };
  }
  const { lastInsertRowid } = db.run(
    'INSERT INTO talk_posts(sid,channel,author,body,created,nonce) VALUES(?,?,?,?,?,?)',
    u.sid,
    r.channel,
    u.id,
    body,
    stamp,
    nonce,
  );
  if (workId) db.run('INSERT INTO talk_resources VALUES(?,?)', lastInsertRowid, workId);
  return { seq: Number(lastInsertRowid) };
}
function scopedPost(db, u, b) {
  const r = allowed(db, u, b.key);
  const m = db.get(
    'SELECT seq,author,hidden FROM talk_posts WHERE sid=? AND channel=? AND seq=?',
    u.sid,
    r.channel,
    number(b.seq, 'Mensagem'),
  );
  insist(m, 'Mensagem indisponível.', 404);
  return { r, m };
}
export function markRead(db, u, b) {
  const { r, m } = scopedPost(db, u, b);
  db.run(
    'INSERT INTO talk_reads VALUES(?,?,?) ON CONFLICT(uid,channel) DO UPDATE SET upto=MAX(upto,excluded.upto)',
    u.id,
    r.channel,
    m.seq,
  );
}
export function block(db, u, b) {
  const r = allowed(db, u, b.key);
  insist(r.role !== 'turma' && typeof b.blocked === 'boolean', 'Selecione uma conversa direta.');
  const peer = r.key.slice(7);
  if (b.blocked) db.run('INSERT OR IGNORE INTO talk_blocks VALUES(?,?)', u.id, peer);
  else db.run('DELETE FROM talk_blocks WHERE uid=? AND peer=?', u.id, peer);
}
export function report(db, u, b, stamp) {
  const { m } = scopedPost(db, u, b);
  insist(
    !m.hidden && m.author !== u.id && reasons.includes(b.reason),
    'Escolha uma mensagem recebida e um motivo válido.',
  );
  db.run(
    'INSERT OR IGNORE INTO talk_reports(post,uid,reason,created) VALUES(?,?,?,?)',
    m.seq,
    u.id,
    b.reason,
    stamp,
  );
}
export function reviewDesk(db, u) {
  db.requireAdmin(u);
  const reports = db
    .all(
      `SELECT m.seq,m.body,m.channel,a.name AS author,f.reason,f.created,r.name AS reporter FROM talk_reports f
    JOIN talk_posts m ON m.seq=f.post JOIN users a ON a.id=m.author JOIN users r ON r.id=f.uid
    WHERE m.sid=? AND f.decision IS NULL ORDER BY f.id LIMIT 60`,
      u.sid,
    )
    .map((row) => {
      const { channel, ...v } = row;
      return {
        ...v,
        place: channel.startsWith('d:')
          ? 'Conversa direta'
          : db.get('SELECT name FROM classes WHERE id=? AND sid=?', channel.slice(2), u.sid)
              ?.name || 'Conversa da turma',
      };
    });
  const history = db.all(
    `SELECT m.seq,MAX(f.decided) AS decided,f.decision FROM talk_reports f JOIN talk_posts m ON m.seq=f.post WHERE m.sid=? AND f.decision IS NOT NULL GROUP BY m.seq,f.decision ORDER BY decided DESC LIMIT 12`,
    u.sid,
  );
  return { reports, history, peers: policy(db, u.sid) };
}
export function moderate(db, u, b, stamp) {
  db.requireAdmin(u);
  const seq = number(b.seq, 'Mensagem');
  insist(['acolhida', 'mantida'].includes(b.decision), 'Decisão inválida.');
  const pending = db.get(
    'SELECT f.id FROM talk_reports f JOIN talk_posts m ON m.seq=f.post WHERE m.sid=? AND m.seq=? AND f.decision IS NULL',
    u.sid,
    seq,
  );
  insist(pending, 'Esta sinalização não está disponível.', 404);
  if (b.decision === 'acolhida')
    db.run('UPDATE talk_posts SET hidden=1 WHERE sid=? AND seq=?', u.sid, seq);
  db.run(
    'UPDATE talk_reports SET decision=?,decided=?,moderator=? WHERE post=? AND decision IS NULL',
    b.decision,
    stamp,
    u.id,
    seq,
  );
}
export function setPeerPolicy(db, u, b) {
  db.requireAdmin(u);
  insist(typeof b.peers === 'boolean', 'Configuração inválida.');
  db.run(
    'INSERT INTO talk_settings VALUES(?,?) ON CONFLICT(sid) DO UPDATE SET peers=excluded.peers',
    u.sid,
    Number(b.peers),
  );
}
