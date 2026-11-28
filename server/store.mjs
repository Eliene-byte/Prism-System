import { DatabaseSync } from 'node:sqlite';
import { validateSequence } from './resource-sequence.mjs';
import editions from '../shared/colecao/catalogo.json' with { type: 'json' };
import { portalSchema } from './portal-schema.mjs';
import { studySchema } from './study-schema.mjs';
import { chapters } from './study-content.mjs';
import { communitySchema } from './community-schema.mjs';
import { mkdirSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt as scryptCb,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import { bank, resources, stages } from './bank.mjs';
export const id = () => randomUUID();
export const token = () => randomBytes(24).toString('base64url');
export const digest = (v) => createHash('sha256').update(v).digest('hex');
const scrypt = promisify(scryptCb);
export async function hashPassword(v) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + (await scrypt(v, salt, 64)).toString('hex');
}
const dummy = '0123456789abcdef0123456789abcdef:' + '00'.repeat(64);
export async function verifyPassword(v, stored) {
  const [salt, hash] = (stored || dummy).split(':');
  const computed = await scrypt(v, salt, 64);
  return timingSafeEqual(computed, Buffer.from(hash, 'hex')) && !!stored;
}
export function insist(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}
export const text = (v, n, min = 0, label = 'Texto') => {
  insist(
    typeof v === 'string' && v.trim().length >= min && v.trim().length <= n,
    `${label}: use entre ${min} e ${n} caracteres.`,
  );
  return v.trim();
};
export function credentials(body) {
  const handle = text(body.handle, 40, 3, 'Usuário').toLowerCase();
  insist(
    /^[a-z0-9][a-z0-9._-]*$/.test(handle),
    'Use letras sem acento, números, ponto, traço ou sublinhado no usuário.',
  );
  insist(
    typeof body.password === 'string' && body.password.length >= 10 && body.password.length <= 128,
    'A senha precisa ter de 10 a 128 caracteres.',
  );
  return {
    handle,
    password: body.password,
    name: text(body.name, 60, 2, 'Nome de exibição'),
  };
}
export const dayAt = (ts = Date.now()) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ts));
export function datePlus(day, n) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const validDay = (v) =>
  typeof v === 'string' &&
  /^20\d{2}-\d\d-\d\d$/.test(v) &&
  !isNaN(Date.parse(v + 'T12:00:00Z')) &&
  datePlus(v, 0) === v;
export const isStaff = (u) => u.role === 'docente' || u.role === 'coordenacao';
export const phase = (w, day) =>
  !w.published
    ? 'rascunho'
    : w.closed || w.due < day
      ? 'encerrada'
      : w.opens > day
        ? 'agendada'
        : 'aberta';
export class Store {
  constructor(
    path = process.env.PRISMA_DB ||
      join(homedir(), '.local', 'share', 'sistema-prisma', 'escola.sqlite'),
  ) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path);
    if (path !== ':memory:') chmodSync(path, 0o600);
    this.db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000;
  CREATE TABLE IF NOT EXISTS schools(id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, demo INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,sid TEXT NOT NULL REFERENCES schools ON DELETE CASCADE,name TEXT NOT NULL,role TEXT NOT NULL,handle TEXT NOT NULL,pass TEXT NOT NULL,UNIQUE(sid,handle));
  CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,uid TEXT NOT NULL REFERENCES users ON DELETE CASCADE,expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS classes(id TEXT PRIMARY KEY,sid TEXT NOT NULL REFERENCES schools ON DELETE CASCADE,name TEXT NOT NULL,stage TEXT NOT NULL,UNIQUE(sid,name));
  CREATE TABLE IF NOT EXISTS members(cid TEXT NOT NULL REFERENCES classes ON DELETE CASCADE,uid TEXT NOT NULL REFERENCES users ON DELETE CASCADE,PRIMARY KEY(cid,uid));
  CREATE TABLE IF NOT EXISTS family(parent TEXT NOT NULL REFERENCES users ON DELETE CASCADE,child TEXT NOT NULL REFERENCES users ON DELETE CASCADE,PRIMARY KEY(parent,child));
  CREATE TABLE IF NOT EXISTS invites(hash TEXT PRIMARY KEY,sid TEXT NOT NULL REFERENCES schools ON DELETE CASCADE,role TEXT NOT NULL,target TEXT NOT NULL,expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS questions(id TEXT PRIMARY KEY,sid TEXT NOT NULL REFERENCES schools ON DELETE CASCADE,data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS works(id TEXT PRIMARY KEY,sid TEXT NOT NULL REFERENCES schools ON DELETE CASCADE,cid TEXT NOT NULL REFERENCES classes ON DELETE CASCADE,author TEXT NOT NULL REFERENCES users ON DELETE CASCADE,title TEXT NOT NULL,kind TEXT NOT NULL,plan TEXT NOT NULL,resource TEXT NOT NULL,opens TEXT NOT NULL,due TEXT NOT NULL,published INTEGER NOT NULL,closed INTEGER NOT NULL DEFAULT 0,items TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS attempts(wid TEXT NOT NULL REFERENCES works ON DELETE CASCADE,uid TEXT NOT NULL REFERENCES users ON DELETE CASCADE,answers TEXT NOT NULL,earned TEXT NOT NULL,submitted TEXT,released TEXT,note TEXT NOT NULL DEFAULT '',updated TEXT NOT NULL,PRIMARY KEY(wid,uid));
  CREATE INDEX IF NOT EXISTS school_work ON works(sid,cid,due); CREATE INDEX IF NOT EXISTS member_user ON members(uid); CREATE INDEX IF NOT EXISTS school_users ON users(sid); ${communitySchema} ${studySchema} ${portalSchema}`);
  }
  get(sql, ...args) {
    return this.db.prepare(sql).get(...args);
  }
  all(sql, ...args) {
    return this.db.prepare(sql).all(...args);
  }
  run(sql, ...args) {
    return this.db.prepare(sql).run(...args);
  }
  tx(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const r = fn();
      this.db.exec('COMMIT');
      return r;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
  school(name, demo = false) {
    const sid = id(),
      code = 'PR-' + randomBytes(4).toString('hex').toUpperCase();
    this.run('INSERT INTO schools VALUES(?,?,?,?,?)', sid, code, name, Number(demo), Date.now());
    return sid;
  }
  user(sid, name, role, handle, hash) {
    insist(
      !this.get('SELECT id FROM users WHERE sid=? AND handle=?', sid, handle),
      'Esse usuário já existe nesta escola.',
      409,
    );
    const uid = id();
    this.run('INSERT INTO users VALUES(?,?,?,?,?,?)', uid, sid, name, role, handle, hash);
    return this.get('SELECT * FROM users WHERE id=?', uid);
  }
  classroom(sid, name, stage, year = '') {
    name = text(name, 64, 2, 'Nome da turma');
    insist(stages.includes(stage), 'Selecione uma etapa.');
    this.validateYear(year, stage);
    insist(
      !this.get('SELECT id FROM classes WHERE sid=? AND name=?', sid, name),
      'Já existe uma turma com esse nome.',
      409,
    );
    const cid = id();
    this.run('INSERT INTO classes VALUES(?,?,?,?)', cid, sid, name, stage);
    if (year) this.run('INSERT INTO class_years VALUES(?,?)', cid, year);
    return cid;
  }
  validateYear(year, stage) {
    insist(
      year === '' || editions.some((b) => b.id === year && b.stage === stage),
      'Escolha um ano correspondente à etapa da turma.',
    );
  }
  setClassYear(sid, cid, year) {
    cid = text(cid, 80, 1, 'Turma');
    const c = this.get('SELECT stage FROM classes WHERE id=? AND sid=?', cid, sid);
    insist(c, 'Turma não encontrada.', 404);
    this.validateYear(year, c.stage);
    if (year)
      this.run(
        'INSERT INTO class_years VALUES(?,?) ON CONFLICT(cid) DO UPDATE SET year=excluded.year',
        cid,
        year,
      );
    else this.run('DELETE FROM class_years WHERE cid=?', cid);
  }
  safeUser(u) {
    // A class without a configured year is still a class. Expose neither its
    // ID nor its roster just to choose the student's landing page.
    const study =
      u.role === 'estudante'
        ? this.get(
            `SELECT count(*) AS classes, count(DISTINCT y.year) AS years, min(y.year) AS year
          FROM members m JOIN classes c ON c.id=m.cid LEFT JOIN class_years y ON y.cid=c.id
          WHERE m.uid=? AND c.sid=?`,
            u.id,
            u.sid,
          )
        : null;
    return {
      id: u.id,
      name: u.name,
      role: u.role,
      ...(study?.years === 1 ? { year: study.year } : {}),
      ...(study?.classes === 0 ? { noClass: true } : {}),
    };
  }
  classList(u) {
    if (u.role === 'coordenacao')
      return this.all(
        'SELECT c.id,c.name,c.stage,y.year FROM classes c LEFT JOIN class_years y ON y.cid=c.id WHERE c.sid=? ORDER BY c.name',
        u.sid,
      );
    if (u.role === 'familia')
      return this.all(
        'SELECT DISTINCT c.id,c.name,c.stage,y.year FROM classes c LEFT JOIN class_years y ON y.cid=c.id JOIN members m ON m.cid=c.id JOIN family f ON f.child=m.uid WHERE f.parent=? AND c.sid=? ORDER BY c.name',
        u.id,
        u.sid,
      );
    return this.all(
      'SELECT c.id,c.name,c.stage,y.year FROM classes c LEFT JOIN class_years y ON y.cid=c.id JOIN members m ON m.cid=c.id WHERE m.uid=? AND c.sid=? ORDER BY c.name',
      u.id,
      u.sid,
    );
  }
  allowedClass(u, cid) {
    insist(
      this.classList(u).some((c) => c.id === cid),
      'Turma indisponível para este acesso.',
      403,
    );
  }
  requireStaff(u) {
    insist(isStaff(u), 'Este recurso é da equipe pedagógica.', 403);
  }
  requireAdmin(u) {
    insist(u.role === 'coordenacao', 'Apenas a coordenação pode realizar esta ação.', 403);
  }
  linkTarget(u, role, target) {
    this.requireAdmin(u);
    insist(['docente', 'estudante', 'familia'].includes(role), 'Perfil inválido.');
    if (role === 'familia')
      insist(
        !!this.get("SELECT id FROM users WHERE id=? AND sid=? AND role='estudante'", target, u.sid),
        'Selecione um estudante desta escola.',
      );
    else this.allowedClass(u, target);
  }
  attach(role, target, uid) {
    if (role === 'familia') this.run('INSERT OR IGNORE INTO family VALUES(?,?)', uid, target);
    else this.run('INSERT OR IGNORE INTO members VALUES(?,?)', target, uid);
  }
  bankFor(sid) {
    return [
      ...bank,
      ...this.all('SELECT data FROM questions WHERE sid=? ORDER BY rowid', sid).map((r) =>
        JSON.parse(r.data),
      ),
    ];
  }
  newQuestion(u, b, variant) {
    this.requireStaff(u);
    insist(stages.includes(b.stage), 'Etapa inválida.');
    insist(['objetiva', 'aberta'].includes(b.kind), 'Selecione o tipo da questão.');
    const choices = b.kind === 'objetiva' ? b.choices : [];
    insist(
      Array.isArray(choices) &&
        (b.kind === 'aberta' || (choices.length >= 2 && choices.length <= 5)),
      'Use de duas a cinco alternativas.',
    );
    const labels = choices.map((v) => text(v, 350, 1, 'Alternativa'));
    insist(new Set(labels).size === labels.length, 'As alternativas precisam ser diferentes.');
    const correct = b.kind === 'objetiva' ? b.correct : null;
    insist(
      (correct === null && b.kind === 'aberta') ||
        (Number.isInteger(correct) && correct >= 0 && correct < labels.length),
      'Selecione uma alternativa correta.',
    );
    const q = {
      id: id(),
      source: variant ? 'Escola · adaptação revisada' : 'Escola',
      ...(variant || {}),
      reference: text(b.reference ?? '', 80, 0, 'Referência curricular'),
      stage: b.stage,
      kind: b.kind,
      subject: text(b.subject, 60, 2, 'Disciplina'),
      skill: text(b.skill, 90, 2, 'Habilidade'),
      prompt: text(b.prompt, 2000, 6, 'Enunciado'),
      guide: text(b.guide, 2000, 4, 'Critério de correção'),
      choices: labels,
      correct,
    };
    this.run('INSERT INTO questions VALUES(?,?,?)', q.id, u.sid, JSON.stringify(q));
    return q.id;
  }
  getWork(u, wid) {
    wid = text(wid, 80, 1, 'Identificador da publicação');
    const w = this.get('SELECT * FROM works WHERE sid=? AND id=?', u.sid, wid);
    insist(w, 'Atividade não encontrada.', 404);
    this.allowedClass(u, w.cid);
    return { ...w, items: JSON.parse(w.items) };
  }
  saveWork(u, b, day) {
    this.requireStaff(u);
    this.allowedClass(u, b.classId);
    const existing = b.id ? this.getWork(u, b.id) : null;
    insist(!existing || !existing.published, 'Uma publicação não pode ser editada.', 409);
    insist(
      ['aula', 'tarefa', 'prova', 'simulado'].includes(b.kind),
      'Tipo de publicação inválido.',
    );
    insist(
      validDay(b.opens) && validDay(b.due) && b.opens <= b.due,
      'Confira as datas de abertura e encerramento.',
    );
    insist(
      b.publish !== true || b.due >= day,
      'O prazo de uma nova publicação não pode ter passado.',
    );
    insist(Object.hasOwn(resources, b.resource), 'Material de apoio inválido.');
    const chapter = b.chapter ?? '',
      place = b.place ?? 'casa';
    insist(
      chapter === '' || (typeof chapter === 'string' && Object.hasOwn(chapters, chapter)),
      'Capítulo de estudo inválido.',
    );
    insist(['sala', 'casa', 'projeto'].includes(place), 'Finalidade da tarefa inválida.');
    const sequence = b.sequence === undefined ? undefined : validateSequence(b.sequence);
    const ask = b.items;
    insist(
      Array.isArray(ask) &&
        ask.length <= 24 &&
        (b.kind === 'aula' ? ask.length === 0 : b.publish !== true || ask.length > 0),
      'Selecione de 1 a 24 questões, ou um plano de aula sem questões.',
    );
    const list = this.bankFor(u.sid),
      chosen = new Set();
    const items = ask.map((x) => {
      const q = list.find((q) => q.id === x?.id);
      insist(q && !chosen.has(q.id), 'Questão indisponível ou repetida.');
      insist(
        Number.isInteger(x.points) && x.points >= 1 && x.points <= 20,
        'Cada questão vale de 1 a 20 pontos.',
      );
      chosen.add(q.id);
      return { ...q, points: x.points };
    });
    const title = text(b.title, 120, 3, 'Título'),
      plan = text(b.plan, 5000, 3, 'Orientações'),
      wid = existing?.id || id();
    this.run(
      `INSERT INTO works(id,sid,cid,author,title,kind,plan,resource,opens,due,published,items) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET cid=excluded.cid,title=excluded.title,kind=excluded.kind,plan=excluded.plan,resource=excluded.resource,opens=excluded.opens,due=excluded.due,published=excluded.published,items=excluded.items`,
      wid,
      u.sid,
      b.classId,
      existing?.author || u.id,
      title,
      b.kind,
      plan,
      b.resource,
      b.opens,
      b.due,
      Number(b.publish === true),
      JSON.stringify(items),
    );
    this.run(
      `INSERT INTO study_work_tags(wid,chapter,place) VALUES(?,?,?) ON CONFLICT(wid) DO UPDATE SET chapter=excluded.chapter,place=excluded.place`,
      wid,
      chapter,
      place,
    );
    // Omitting the field (older clients) keeps the draft's route; [] explicitly clears it.
    if (sequence !== undefined) {
      if (sequence.length)
        this.run(
          'INSERT INTO work_sequences(wid,steps) VALUES(?,?) ON CONFLICT(wid) DO UPDATE SET steps=excluded.steps',
          wid,
          JSON.stringify(sequence),
        );
      else this.run('DELETE FROM work_sequences WHERE wid=?', wid);
    }
    return wid;
  }
  saveAnswers(u, b, day, now) {
    insist(typeof b.submit === 'boolean', 'Informe se deseja salvar ou entregar.');
    insist(u.role === 'estudante', 'A entrega é do estudante.', 403);
    const w = this.getWork(u, b.workId);
    insist(
      phase(w, day) === 'aberta' && w.kind !== 'aula',
      'Esta atividade não está aberta para entrega.',
      409,
    );
    const prior = this.get('SELECT submitted FROM attempts WHERE wid=? AND uid=?', w.id, u.id);
    insist(!prior?.submitted, 'A entrega já foi registrada.', 409);
    insist(
      Array.isArray(b.answers) && b.answers.length === w.items.length,
      'Confira o número de respostas.',
    );
    const answers = w.items.map((q, i) => {
      const a = b.answers[i];
      if (a === null || a === '') {
        insist(!b.submit, 'Responda a todas as questões antes de entregar.');
        return null;
      }
      if (q.kind === 'aberta') return text(a, 4000, 1, 'Resposta');
      insist(Number.isInteger(a) && a >= 0 && a < q.choices.length, 'Alternativa inválida.');
      return a;
    });
    const earned = w.items.map((q, i) =>
      b.submit === true && q.kind === 'objetiva' ? (answers[i] === q.correct ? q.points : 0) : null,
    );
    this.run(
      `INSERT INTO attempts(wid,uid,answers,earned,submitted,updated) VALUES(?,?,?,?,?,?) ON CONFLICT(wid,uid) DO UPDATE SET answers=excluded.answers,earned=excluded.earned,submitted=excluded.submitted,updated=excluded.updated`,
      w.id,
      u.id,
      JSON.stringify(answers),
      JSON.stringify(earned),
      b.submit === true ? now : null,
      now,
    );
  }
  grade(u, b, now) {
    this.requireStaff(u);
    const w = this.getWork(u, b.workId),
      a = this.get('SELECT * FROM attempts WHERE wid=? AND uid=?', w.id, b.studentId);
    insist(a?.submitted && !a.released, 'Entrega indisponível ou já devolvida.', 409);
    insist(Array.isArray(b.earned) && b.earned.length === w.items.length, 'Confira a pontuação.');
    const auto = JSON.parse(a.earned);
    const earned = w.items.map((q, i) => {
      if (q.kind === 'objetiva') return auto[i];
      const x = b.earned[i];
      insist(
        typeof x === 'number' &&
          Number.isFinite(x) &&
          x >= 0 &&
          x <= q.points &&
          Number.isInteger(x * 2),
        'A nota da questão deve estar no intervalo indicado, em passos de meio ponto.',
      );
      return x;
    });
    const note = text(b.note, 3000, 0, 'Devolutiva');
    if (b.itemNotes !== undefined) {
      insist(
        Array.isArray(b.itemNotes) && b.itemNotes.length === w.items.length,
        'Confira os comentários das questões.',
      );
      const notes = b.itemNotes.map((n) => text(n, 500, 0, 'Comentário da questão'));
      if (notes.some(Boolean))
        this.run(
          'INSERT INTO item_comments(wid,uid,notes) VALUES(?,?,?)',
          w.id,
          b.studentId,
          JSON.stringify(notes),
        );
    }
    this.run(
      'UPDATE attempts SET earned=?,note=?,released=?,updated=? WHERE wid=? AND uid=?',
      JSON.stringify(earned),
      note,
      now,
      now,
      w.id,
      b.studentId,
    );
  }
  snapshot(u, day) {
    const s = this.get('SELECT name,code,demo FROM schools WHERE id=?', u.sid);
    const classes = this.classList(u),
      ids = new Set(classes.map((c) => c.id)),
      staff = isStaff(u);
    const members = this.all(
      'SELECT m.cid,m.uid FROM members m JOIN classes c ON c.id=m.cid WHERE c.sid=?',
      u.sid,
    );
    const kids =
      u.role === 'familia'
        ? new Set(this.all('SELECT child FROM family WHERE parent=?', u.id).map((x) => x.child))
        : new Set([u.id]);
    const people = this.all('SELECT id,name,role FROM users WHERE sid=? ORDER BY name', u.sid)
      .filter(
        (p) =>
          u.role === 'coordenacao' ||
          (staff ? members.some((m) => m.uid === p.id && ids.has(m.cid)) : kids.has(p.id)),
      )
      .map((p) => ({
        ...p,
        classIds: members.filter((m) => m.uid === p.id && ids.has(m.cid)).map((m) => m.cid),
      }));
    const visible = this.all(
      "SELECT w.*,t.chapter,COALESCE(t.place,'casa') place,seq.steps FROM works w LEFT JOIN study_work_tags t ON t.wid=w.id LEFT JOIN work_sequences seq ON seq.wid=w.id WHERE w.sid=? ORDER BY w.due,w.title",
      u.sid,
    ).filter((w) => ids.has(w.cid) && (staff || w.published));
    const allowed = new Set(visible.map((w) => w.id));
    const raw = this.all(
      'SELECT a.*,c.notes AS itemNotes FROM attempts a JOIN works w ON w.id=a.wid LEFT JOIN item_comments c ON c.wid=a.wid AND c.uid=a.uid WHERE w.sid=?',
      u.sid,
    ).filter(
      (a) =>
        allowed.has(a.wid) &&
        (staff ? !!a.submitted : kids.has(a.uid) && (u.role !== 'familia' || !!a.submitted)),
    );
    const works = visible.map((w) => {
      const all = JSON.parse(w.items),
        status = phase(w, day);
      const seen = raw.some((a) => a.wid === w.id && a.released);
      const showItems =
        staff ||
        (u.role === 'estudante' &&
          (status === 'aberta' || raw.some((a) => a.wid === w.id && a.submitted))) ||
        (u.role === 'familia' && seen);
      const items = showItems
        ? all.map((q) => {
            const item = {
              id: q.id,
              kind: q.kind,
              prompt: q.prompt,
              choices: q.choices,
              points: q.points,
              subject: q.subject,
              skill: q.skill,
              reference: q.reference || '',
            };
            // A learner-facing explanation is distinct from a staff grading guide.
            if (q.explanation && (staff || (u.role === 'estudante' && seen)))
              item.explanation = q.explanation;
            return staff ? { ...item, correct: q.correct, guide: q.guide } : item;
          })
        : [];
      return {
        id: w.id,
        classId: w.cid,
        title: w.title,
        kind: w.kind,
        plan: w.plan,
        resource: w.resource,
        sequence: w.steps && (staff || w.opens <= day) ? JSON.parse(w.steps) : [],
        chapter: w.chapter || '',
        place: w.place,
        opens: w.opens,
        due: w.due,
        phase: status,
        total: all.reduce((n, q) => n + q.points, 0),
        count: all.length,
        items,
      };
    });
    const attempts = raw.map((a) => ({
      workId: a.wid,
      studentId: a.uid,
      submitted: a.submitted,
      released: a.released,
      updated: a.updated,
      answers: u.role === 'familia' ? [] : JSON.parse(a.answers),
      earned: staff || a.released ? JSON.parse(a.earned) : [],
      note: staff || a.released ? a.note : '',
      ...(a.itemNotes && a.released && (staff || u.role === 'estudante')
        ? { itemNotes: JSON.parse(a.itemNotes) }
        : {}),
    }));
    return {
      me: this.safeUser(u),
      school: { name: s.name, code: s.code, demo: !!s.demo },
      today: day,
      classes,
      people,
      works,
      attempts,
      bank: staff ? this.bankFor(u.sid) : [],
      links:
        u.role === 'coordenacao'
          ? this.all(
              'SELECT f.parent,f.child FROM family f JOIN users u ON u.id=f.parent WHERE u.sid=?',
              u.sid,
            )
          : [],
    };
  }
}
