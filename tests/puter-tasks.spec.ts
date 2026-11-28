import { test, expect, type Page } from '@playwright/test';
import type { Task } from '../src/trail/tasks';

// Real installed SDK, popup, HTTP serialization and UI. Only the external
// services are test doubles. No credentials, account or provider quota needed.
test('Puter.js: conexão explícita, cópia autorizada, gravação por tarefa, falha recuperável e separação entre perfis', async ({
  page,
  context,
  baseURL,
}) => {
  const store = new Map<string, Task>();
  let owner = 'pessoa-de-teste',
    failed = false;
  const methods: string[] = [];
  await context.route('https://puter.com/action/sign-in?**', async (r) => {
    const query = new URL(r.request().url()).searchParams;
    expect(query.get('request_auth')).toBe('true');
    await r.fulfill({
      contentType: 'text/html',
      body: `<button onclick="confirmar()">Confirmar conta de teste</button><script>function confirmar(){window.opener.postMessage({msg:'puter.token',msg_id:${JSON.stringify(query.get('msg_id'))},token:'sessao-ficticia-para-o-contrato',success:true},${JSON.stringify(baseURL)})}</script>`,
    });
  });
  await context.route('https://api.puter.com/**', async (r) => {
    const req = r.request(),
      path = new URL(req.url()).pathname;
    if (path === '/whoami') return r.fulfill({ json: { username: owner, uuid: owner } });
    if (path !== '/drivers/call') return r.abort();
    const { method, args, interface: iface } = req.postDataJSON();
    expect(iface).toBe('puter-kvstore');
    methods.push(method);
    let result: unknown;
    if (method === 'list') {
      expect(args.pattern).toMatch(/^prisma-tarefa:[0-9a-f]{64}:$/);
      result = {
        items: [...store]
          .filter(([k]) => k.startsWith(args.pattern))
          .map(([key, value]) => ({ key, value })),
      };
    } else if (method === 'set') {
      expect(args.optConfig.disableSharing).toBe(true);
      if (failed)
        return r.fulfill({
          status: 403,
          json: { success: false, error: { code: 'insufficient_quota' } },
        });
      result = !(args.optConfig.onlyIfAbsent && store.has(args.key));
      if (result) store.set(args.key, args.value);
    } else if (method === 'del') {
      result = store.delete(args.key);
    } else throw Error('Operação KV inesperada: ' + method);
    return r.fulfill({ json: { success: true, result } });
  });
  async function connect(p: Page) {
    await p.getByRole('button', { name: /Usar Puter.js/ }).click();
    const wait = p.waitForEvent('popup');
    await p.getByRole('button', { name: 'Conectar ao Puter' }).click();
    const popup = await wait;
    await popup.getByRole('button', { name: 'Confirmar conta de teste' }).click();
    // postMessage is queued. Close the fixture only after the actual SDK has
    // consumed the success message, not while its cancellation poll can win.
    await expect(p.getByRole('status')).toContainText('Lista do Puter aberta');
    if (!popup.isClosed()) await popup.close();
  }
  async function add(title: string) {
    await page.getByLabel('O que vou fazer?').fill(title);
    await page.getByRole('button', { name: 'Adicionar tarefa' }).click();
  }
  await page.goto('/#/trilha/tarefas');
  await add('No aparelho');
  expect(methods).toHaveLength(0);
  await connect(page);
  await expect(page.getByText('Nenhuma tarefa por enquanto.')).toBeVisible();
  expect(store.size).toBe(0);
  await page.getByRole('button', { name: /Copiar tarefas deste aparelho/ }).click();
  await page.getByRole('button', { name: 'Não copiar' }).click();
  expect(store.size).toBe(0);
  await page.getByRole('button', { name: /Copiar tarefas deste aparelho/ }).click();
  await page.getByRole('button', { name: 'Confirmar cópia' }).click();
  await expect(page.getByRole('checkbox', { name: 'No aparelho' })).toBeEnabled();
  expect(store.size).toBe(1);
  await add('Só na nuvem');
  const cb = page.getByRole('checkbox', { name: 'Só na nuvem' });
  await expect(cb).toBeEnabled();
  await cb.click();
  await expect(cb).toBeChecked();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Só na nuvem' })).toHaveCount(0);
  await connect(page);
  await expect(cb).toBeChecked();
  failed = true;
  await add('Tarefa sem confirmação');
  await expect(page.getByRole('status')).toContainText('Não foi possível confirmar');
  await expect(page.getByRole('checkbox', { name: 'Tarefa sem confirmação' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Adicionar tarefa' })).toBeDisabled();
  failed = false;
  await page.getByRole('button', { name: 'Reler do Puter' }).click();
  await expect(cb).toBeEnabled();
  await page.getByRole('button', { name: 'Excluir tarefa: Só na nuvem' }).click();
  await expect(cb).toHaveCount(0);
  expect(store.size).toBe(1);
  owner = 'outra-conta';
  await page.getByRole('button', { name: 'Reler do Puter' }).click();
  await expect(page.getByRole('status')).toContainText('conta Puter mudou');
  await page.getByRole('button', { name: 'Fechar lista do Puter' }).click();
  await connect(page);
  await expect(page.getByText('Nenhuma tarefa por enquanto.')).toBeVisible();
  owner = 'pessoa-de-teste';
  await page.request.post('/api/escola/demo', {
    data: { role: 'estudante' },
    headers: { 'X-Prisma-Escola': '1' },
  });
  await page.reload();
  await connect(page);
  await expect(page.getByText('Nenhuma tarefa por enquanto.')).toBeVisible();
  expect(store.size).toBe(1);
});
