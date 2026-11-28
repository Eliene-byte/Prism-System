import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { createSchoolApi } from '../../server/api.mjs';
export const password = () => randomBytes(15).toString('hex');
export async function host(filename = ':memory:', initial = '2026-11-27T12:00:00Z') {
  let now = Date.parse(initial);
  const api = createSchoolApi({ filename, clock: () => now });
  const server = createServer((req, res) => void api.handle(req, res));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return {
    set(t) {
      now = Date.parse(t);
    },
    async close() {
      await new Promise((r) => server.close(r));
      api.close();
    },
    client() {
      let cookie = '';
      async function call(path = '', b) {
        const res = await fetch(`http://127.0.0.1:${server.address().port}/api/escola${path}`, {
          method: b ? 'POST' : 'GET',
          headers: {
            ...(b ? { 'Content-Type': 'application/json', 'X-Prisma-Escola': '1' } : {}),
            ...(cookie ? { Cookie: cookie } : {}),
          },
          body: b ? JSON.stringify(b) : undefined,
        });
        const set = res.headers.get('set-cookie');
        if (set) cookie = set.split(';')[0];
        return { status: res.status, body: await res.json(), headers: res.headers };
      }
      return {
        call,
        async ok(path = '', b) {
          const r = await call(path, b);
          assert.equal(r.status, 200, JSON.stringify(r.body));
          return r.body;
        },
      };
    },
  };
}
export async function setup(t, initial) {
  const h = await host(':memory:', initial);
  t.after(() => h.close());
  const admin = h.client(),
    adminPass = password();
  await admin.ok('/cadastrar', {
    school: 'Escola de ensaio',
    name: 'Coordenação',
    handle: 'direcao',
    password: adminPass,
  });
  const { id: cid } = await admin.ok('/turma', { stage: 'iniciais', name: '5º ano' });
  async function enter(role, target, name) {
    const { invite } = await admin.ok('/convite', { role, target });
    const c = h.client(),
      pass = password(),
      u = (await c.ok('/aceitar', { invite, name, handle: name.toLowerCase(), password: pass })).me;
    return { c, u, pass, invite };
  }
  return { h, admin, cid, enter, adminPass };
}
export const publish = (cid, opts = {}) => ({
  classId: cid,
  kind: 'prova',
  title: 'Avaliação do jardim',
  plan: 'Compare a superfície e a cerca.',
  resource: 'horta',
  opens: '2026-11-27',
  due: '2026-11-30',
  publish: true,
  items: [
    { id: 'p1', points: 2 },
    { id: 'p2', points: 3 },
  ],
  ...opts,
});
