import { readMarks, writeMark } from './reading-marks.mjs';
import { creationRecipe } from './creation.mjs';
import {
  Store,
  credentials,
  dayAt,
  digest,
  hashPassword,
  insist,
  text,
  token,
  verifyPassword,
} from './store.mjs';
import {
  studyDesk,
  studyArchive,
  getSeries,
  getEdition,
  createEdition,
  markReading,
  retrySource,
  startSeries,
  changeStep,
  freeShelf,
  freePractice,
} from './study.mjs';
import { adaptationContext, saveVariant } from './adaptation.mjs';
import { trailEvidence } from './trail-evidence.mjs';
import { seedDemo, seedStudyExamples } from './demo.mjs';
import {
  readRhythm,
  saveRhythm,
  markRhythm,
  reserveRhythm,
  assistantWeek,
  applyAssistantWeek,
} from './rhythm.mjs';
import {
  directory,
  thread,
  post,
  markRead,
  block,
  report,
  reviewDesk,
  moderate,
  setPeerPolicy,
} from './conversations.mjs';
const base = '/api/escola',
  cookieName = 'prisma_escola',
  week = 7 * 86400000;
async function body(req) {
  insist(
    (req.headers['content-type'] || '').split(';')[0] === 'application/json' &&
      req.headers['x-prisma-escola'] === '1',
    'Formato de requisição inválido.',
    415,
  );
  let size = 0;
  const parts = [];
  for await (const chunk of req) {
    size += chunk.length;
    insist(size <= 180000, 'Dados enviados excedem o limite.', 413);
    parts.push(chunk);
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(parts).toString('utf8'));
  } catch {
    insist(false, 'JSON inválido.');
  }
  insist(data && typeof data === 'object' && !Array.isArray(data), 'Requisição inválida.');
  return data;
}
export function createSchoolApi(opts = {}) {
  const store = new Store(opts.filename),
    clock = opts.clock || Date.now,
    buckets = new Map();
  let swept = 0;
  const sweep = (now) => {
    if (now - swept < 3600000) return;
    swept = now;
    store.run('DELETE FROM sessions WHERE expires<=?', now);
    store.run('DELETE FROM invites WHERE expires<=?', now);
    store.run('DELETE FROM schools WHERE demo=1 AND created<?', now - 2 * week);
    for (const [k, v] of buckets) if (v.until <= now) buckets.delete(k);
  };
  const limit = (key, max, now) => {
    const b = buckets.get(key);
    if (!b || b.until <= now) {
      buckets.set(key, { n: 1, until: now + 600000 });
      return;
    }
    insist(++b.n <= max, 'Muitas tentativas. Aguarde alguns minutos.', 429);
  };
  async function handle(req, res, next) {
    const pathname = (req.url || '').split('?')[0];
    if (pathname !== base && !pathname.startsWith(base + '/')) {
      next?.();
      return false;
    }
    const path = pathname.slice(base.length) || '/',
      now = clock(),
      day = dayAt(now),
      stamp = new Date(now).toISOString();
    const send = (data, status = 200) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, private');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.end(JSON.stringify(data));
    };
    try {
      sweep(now);
      const cookie =
        (req.headers.cookie || '')
          .split(';')
          .map((s) => s.trim())
          .find((s) => s.startsWith(cookieName + '='))
          ?.slice(cookieName.length + 1) || '';
      const h = digest(cookie);
      const user =
        (cookie &&
          store.get(
            'SELECT u.* FROM users u JOIN sessions s ON s.uid=u.id WHERE s.hash=? AND s.expires>?',
            h,
            now,
          )) ||
        null;
      const setCookie = (value, age) => {
        const secure =
          process.env.PRISMA_SECURE_COOKIE === '1' ||
          !!req.socket.encrypted ||
          String(req.headers['x-forwarded-proto'] || '')
            .split(',')[0]
            .trim() === 'https' ||
          [req.headers.host, req.headers['x-forwarded-host']].some((host) =>
            String(host || '')
              .split(',')[0]
              .trim()
              .endsWith('.e2b.app'),
          );
        res.setHeader(
          'Set-Cookie',
          `${cookieName}=${value}; Path=${base}; HttpOnly; Max-Age=${age}; ${secure ? 'Secure; SameSite=None; Partitioned' : 'SameSite=Lax'}`,
        );
      };
      const login = (u) => {
        const secret = token();
        store.tx(() => {
          if (cookie) store.run('DELETE FROM sessions WHERE hash=?', h);
          store.run('INSERT INTO sessions VALUES(?,?,?)', digest(secret), u.id, now + week);
        });
        setCookie(secret, week / 1000);
        return { me: store.safeUser(u) };
      };
      if (req.headers['x-prisma-pessoa'])
        insist(
          user && req.headers['x-prisma-pessoa'] === user.id,
          'A sessão mudou. Atualize a escola.',
          401,
        );
      if (
        user &&
        path === '/estudo' &&
        req.method === 'GET' &&
        store.get(
          'SELECT id FROM schools WHERE id=? AND demo=1 AND NOT EXISTS (SELECT 1 FROM study_demo_seeds WHERE sid=schools.id)',
          user.sid,
        )
      )
        store.tx(() => seedStudyExamples(store, user.sid, day));
      if (req.method === 'GET') {
        if (path === '/destaques') {
          insist(user, 'Entre novamente na escola.', 401);
          send(
            readMarks(
              store,
              user,
              new URLSearchParams((req.url || '').split('?')[1]).get('caderno'),
            ),
          );
          return true;
        }
        if (path === '/sessao') {
          send({ me: user ? store.safeUser(user) : null });
          return true;
        }
        if (path === '/assistente/criacao') {
          send(creationRecipe(user));
          return true;
        }
        if (path === '/assistente/semana') {
          insist(user, 'Entre novamente na escola.', 401);
          send(assistantWeek(store, user, day));
          return true;
        }
        if (path === '/adaptacao') {
          insist(user, 'Entre novamente na escola.', 401);
          const q = new URLSearchParams((req.url || '').split('?')[1]);
          send(
            adaptationContext(store, user, q.get('questao'), q.get('turma'), q.get('aluno'), day),
          );
          return true;
        }
        if (path === '/trilha/indicios') {
          insist(user, 'Entre novamente na escola.', 401);
          send(trailEvidence(store, user, day));
          return true;
        }
        if (path === '/') {
          const snapshot = user ? store.snapshot(user, day) : { me: null };
          if (user?.role === 'estudante') snapshot.rhythm = readRhythm(store, user, snapshot);
          if (user && ['estudante', 'docente'].includes(user.role))
            snapshot.unread = directory(store, user).unread;
          if (user?.role === 'coordenacao')
            snapshot.invites = store.all(
              'SELECT substr(hash,1,16) AS id,role,target,expires FROM invites WHERE sid=? AND expires>? ORDER BY expires DESC',
              user.sid,
              now,
            );
          send(snapshot);
          return true;
        }
        if (
          [
            '/estudo',
            '/estudo/edicao',
            '/estudo/serie',
            '/estudo/acervo',
            '/estudo/arquivo',
          ].includes(path)
        ) {
          insist(user, 'Entre novamente na escola.', 401);
          const q = new URLSearchParams((req.url || '').split('?')[1]);
          send(
            path === '/estudo/arquivo'
              ? studyArchive(store, user, q.get('tipo'), q.get('antes'))
              : path === '/estudo/acervo'
                ? freeShelf(store, user)
                : path === '/estudo'
                  ? studyDesk(store, user, day, q.get('simulado'))
                  : path === '/estudo/edicao'
                    ? getEdition(store, user, q.get('id'))
                    : getSeries(store, user, q.get('id')),
          );
          return true;
        }
        if (['/conversas', '/conversas/fio', '/convivencia'].includes(path)) {
          insist(user, 'Entre novamente na escola.', 401);
          const q = new URLSearchParams((req.url || '').split('?')[1]);
          send(
            path === '/conversas'
              ? directory(store, user)
              : path === '/convivencia'
                ? reviewDesk(store, user)
                : thread(store, user, q.get('canal'), q.get('antes')),
          );
          return true;
        }
        insist(false, 'Recurso não encontrado.', 404);
      }
      insist(req.method === 'POST', 'Método indisponível.', 405);
      const b = await body(req);
      let result = { ok: true };
      if (['/demo', '/cadastrar', '/entrar', '/aceitar'].includes(path)) {
        insist(!user, 'Saia da conta atual antes de iniciar outro acesso.', 409);
        const ip = req.socket.remoteAddress || 'local';
        limit(path + ip, path === '/demo' ? 40 : 60, now);
        if (path === '/demo') {
          const teacher = seedDemo(store, day);
          result = login(
            b.role === 'estudante'
              ? store.get("SELECT * FROM users WHERE sid=? AND handle='lia'", teacher.sid)
              : teacher,
          );
        }
        if (path === '/cadastrar') {
          insist(
            process.env.PRISMA_OPEN_SCHOOLS !== '0',
            'A criação de escolas está desativada nesta instalação.',
            403,
          );
          const c = credentials(b),
            name = text(b.school, 90, 3, 'Nome da escola'),
            hash = await hashPassword(c.password);
          const u = store.tx(() =>
            store.user(store.school(name), c.name, 'coordenacao', c.handle, hash),
          );
          result = login(u);
        }
        if (path === '/entrar') {
          const code = text(b.code, 20, 3, 'Código').toUpperCase(),
            handle = text(b.handle, 40, 3, 'Usuário').toLowerCase();
          insist(
            typeof b.password === 'string' && b.password.length <= 128,
            'Dados de acesso inválidos.',
            401,
          );
          limit('user:' + code + ':' + handle, 12, now);
          const u = store.get(
            'SELECT u.* FROM users u JOIN schools s ON s.id=u.sid WHERE s.demo=0 AND s.code=? AND u.handle=?',
            code,
            handle,
          );
          insist(
            await verifyPassword(b.password, u?.pass),
            'Escola, usuário ou senha não conferem.',
            401,
          );
          result = login(u);
        }
        if (path === '/aceitar') {
          const c = credentials(b),
            invite = text(b.invite, 100, 12, 'Convite'),
            key = digest(invite),
            lookup = () =>
              store.get('SELECT * FROM invites WHERE hash=? AND expires>?', key, clock());
          insist(lookup(), 'Convite inexistente, usado ou vencido.', 410);
          const hash = await hashPassword(c.password);
          const u = store.tx(() => {
            const inv = lookup();
            insist(inv, 'Convite inexistente, usado ou vencido.', 410);
            const u = store.user(inv.sid, c.name, inv.role, c.handle, hash);
            store.attach(inv.role, inv.target, u.id);
            store.run('DELETE FROM invites WHERE hash=?', key);
            return u;
          });
          result = login(u);
        }
      } else if (path === '/sair') {
        store.run('DELETE FROM sessions WHERE hash=?', h);
        setCookie('', 0);
      } else {
        insist(user, 'Entre novamente na escola.', 401);
        const demo = !!store.get('SELECT demo FROM schools WHERE id=?', user.sid)?.demo;
        switch (path) {
          case '/papel': {
            insist(demo, 'A troca de personagens é exclusiva da escola de exemplo.', 403);
            const handles = {
              docente: 'marina',
              coordenacao: 'rosa',
              estudante: 'lia',
              colega: 'caio',
              familia: 'alex',
            };
            insist(Object.hasOwn(handles, b.role), 'Perfil inexistente.');
            result = login(
              store.get('SELECT * FROM users WHERE sid=? AND handle=?', user.sid, handles[b.role]),
            );
            break;
          }
          case '/estudo/criar':
            result = store.tx(() => createEdition(store, user, b, day));
            break;
          case '/estudo/retentar':
            result = store.tx(() => retrySource(store, user, b));
            break;
          case '/estudo/material':
            result = store.tx(() => markReading(store, user, b));
            break;
          case '/estudo/livre':
            result = store.tx(() => freePractice(store, user, b, day));
            break;
          case '/estudo/iniciar':
            result = store.tx(() => startSeries(store, user, b));
            break;
          case '/estudo/passo':
            result = store.tx(() => changeStep(store, user, b, day));
            break;
          case '/assistente/semana':
            result = store.tx(() => applyAssistantWeek(store, user, b, day));
            break;
          case '/ritmo/organizar':
            store.tx(() => saveRhythm(store, user, b, day));
            break;
          case '/ritmo/reservar':
            store.tx(() => reserveRhythm(store, user, b, day));
            break;
          case '/ritmo/marcar':
            store.tx(() => markRhythm(store, user, b, day, stamp));
            break;
          case '/conversas/enviar':
            limit('enviar:' + user.id, 90, now);
            result = store.tx(() => post(store, user, b, stamp));
            break;
          case '/conversas/ler':
            markRead(store, user, b);
            break;
          case '/conversas/pausar':
            block(store, user, b);
            break;
          case '/conversas/sinalizar':
            limit('sinalizar:' + user.id, 24, now);
            store.tx(() => report(store, user, b, stamp));
            break;
          case '/convivencia/decidir':
            store.tx(() => moderate(store, user, b, stamp));
            break;
          case '/convivencia/regra':
            setPeerPolicy(store, user, b);
            break;
          case '/turma':
            store.requireAdmin(user);
            result = { id: store.tx(() => store.classroom(user.sid, b.name, b.stage, b.year)) };
            break;
          case '/turma-ano':
            store.requireAdmin(user);
            store.setClassYear(user.sid, b.classId, b.year);
            break;
          case '/convite': {
            store.linkTarget(user, b.role, text(b.target, 80, 1, 'Vínculo'));
            insist(
              !demo,
              'Convites de acesso só existem em escolas próprias. Na demonstração, use os personagens.',
              403,
            );
            const raw = token(),
              expires = now + week;
            store.run(
              'INSERT INTO invites VALUES(?,?,?,?,?)',
              digest(raw),
              user.sid,
              b.role,
              b.target,
              expires,
            );
            result = { invite: raw, expires };
            break;
          }
          case '/revogar':
            store.requireAdmin(user);
            store.run(
              'DELETE FROM invites WHERE sid=? AND substr(hash,1,16)=?',
              user.sid,
              text(b.id, 16, 16, 'Identificador'),
            );
            break;
          case '/vincular': {
            store.requireAdmin(user);
            const p = store.get(
              'SELECT id,role FROM users WHERE id=? AND sid=?',
              text(b.person, 80, 1, 'Pessoa'),
              user.sid,
            );
            insist(p, 'Pessoa indisponível.');
            store.linkTarget(user, p.role, text(b.target, 80, 1, 'Vínculo'));
            store.attach(p.role, b.target, p.id);
            break;
          }
          case '/desvincular-turma': {
            store.requireAdmin(user);
            const person = text(b.person, 80, 1, 'Pessoa'),
              target = text(b.target, 80, 1, 'Turma');
            store.allowedClass(user, target);
            insist(
              store.get(
                "SELECT id FROM users WHERE id=? AND sid=? AND role IN ('docente','estudante')",
                person,
                user.sid,
              ),
              'Pessoa indisponível.',
            );
            store.run('DELETE FROM members WHERE uid=? AND cid=?', person, target);
            break;
          }
          case '/desvincular-familia': {
            store.requireAdmin(user);
            const parent = text(b.parent, 80, 1, 'Responsável'),
              child = text(b.child, 80, 1, 'Estudante');
            store.linkTarget(user, 'familia', child);
            insist(
              store.get(
                "SELECT id FROM users WHERE id=? AND sid=? AND role='familia'",
                parent,
                user.sid,
              ),
              'Responsável indisponível.',
            );
            store.run('DELETE FROM family WHERE parent=? AND child=?', parent, child);
            break;
          }
          case '/questao/adaptar':
            result = { id: saveVariant(store, user, b) };
            break;
          case '/questao':
            result = { id: store.newQuestion(user, b) };
            break;
          case '/destaques':
            result = store.tx(() => writeMark(store, user, b));
            break;
          case '/planejar':
            result = { id: store.tx(() => store.saveWork(user, b, day)) };
            break;
          case '/encerrar': {
            store.requireStaff(user);
            const w = store.getWork(user, text(b.id, 80, 1, 'Publicação'));
            insist(w.published && !w.closed, 'A publicação não pode ser encerrada.', 409);
            store.tx(() => {
              store.run('UPDATE works SET closed=1 WHERE id=?', w.id);
              store.run(
                'INSERT INTO study_work_tags(wid,ended) VALUES(?,?) ON CONFLICT(wid) DO UPDATE SET ended=excluded.ended',
                w.id,
                w.due < day ? w.due : day,
              );
            });
            break;
          }
          case '/descartar': {
            store.requireStaff(user);
            const w = store.getWork(user, text(b.id, 80, 1, 'Rascunho'));
            insist(!w.published, 'Somente rascunhos podem ser descartados.', 409);
            store.run('DELETE FROM works WHERE id=?', w.id);
            break;
          }
          case '/responder':
            store.tx(() => store.saveAnswers(user, b, day, stamp));
            break;
          case '/devolver':
            store.tx(() => store.grade(user, b, stamp));
            break;
          default:
            insist(false, 'Recurso não encontrado.', 404);
        }
      }
      send(result);
    } catch (e) {
      const status = e.status || 500;
      if (status === 500)
        console.error('[Prisma] Falha ao processar operação escolar:', e.code || e.name);
      if (!res.headersSent)
        send(
          {
            error:
              status === 500 ? 'Não foi possível concluir a operação. Tente novamente.' : e.message,
          },
          status,
        );
    }
    return true;
  }
  return { handle, close: () => store.db.close() };
}
