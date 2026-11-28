import { test, expect, type APIRequestContext } from '@playwright/test';

const origin = 'https://oai.aihorde.net/v1';
const headers = { 'X-Prisma-Escola': '1' };
async function post(api: APIRequestContext, path: string, data = {}) {
  const r = await api.post('/api/escola' + path, { headers, data });
  expect(r.ok()).toBe(true);
  return r.json();
}

for (const width of [320, 768, 1360])
  test(`estudo livre a ${width}px: sem conta nem turma, lê, retoma e pratica`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    const school: string[] = [],
      errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      const path = new URL(r.url()).pathname;
      if (path.startsWith('/api/escola') && path !== '/api/escola/sessao') school.push(path);
    });
    if (width === 320) await page.route('**/api/escola/sessao', (r) => r.abort('failed'));
    await page.goto('/');
    await page.getByRole('link', { name: 'Começar estudo livre' }).click();
    const shelf = page.getByLabel('Qual ano você quer explorar?');
    await expect(shelf).toHaveValue('todos');
    await shelf.selectOption('ano-6');
    await expect(page.locator('#free-volume-title')).toHaveText('O arquivo das pedras');
    await expect(page.getByRole('link', { name: /Experimentar na bancada/ })).toHaveAttribute(
      'href',
      '#/livros/ano-6/bancada',
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.getByRole('link', { name: 'Começar a leitura' }).click();
    await expect(page.locator('.folio-counter')).toHaveText('Página 1 de 500');
    await page.getByRole('link', { name: 'Próxima página' }).click();
    await expect(page.locator('.folio-counter')).toHaveText('Página 2 de 500');
    await page.goto('/#/estudo-livre/ano-6');
    await expect(page.getByRole('link', { name: 'Retomar na página 2' })).toHaveAttribute(
      'href',
      '#/livros/ano-6/pagina/2',
    );
    await shelf.selectOption('nivel-1');
    await page.getByRole('link', { name: /Brincar com voz/ }).click();
    await expect(page.getByRole('button', { name: 'Escolher flor' })).toBeEnabled();
    expect(school).toEqual([]);
    expect(errors).toEqual([]);
  });

test('o acesso da escola aponta para o material aberto; aluno sem matrícula estuda sem criar vínculo', async ({
  page,
  request,
}) => {
  await page.goto('/#/escola/entrar');
  await page.getByRole('link', { name: 'Estudar sem turma', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Estudo livre.' })).toBeVisible();
  // Independent contexts in a real school: removing a class is not signing out.
  await post(request, '/cadastrar', {
    school: 'Escola de leitura',
    name: 'Direção',
    handle: 'direcao',
    password: crypto.randomUUID(),
  });
  const { id: target } = await post(request, '/turma', {
    name: 'Grupo de leitura',
    stage: 'iniciais',
  });
  const { invite } = await post(request, '/convite', { role: 'estudante', target });
  const { me } = await post(page.request, '/aceitar', {
    invite,
    name: 'Rita',
    handle: 'rita',
    password: crypto.randomUUID(),
  });
  await page.goto('/');
  await expect(page.locator('.mural-focus')).toBeVisible();
  await post(request, '/desvincular-turma', { person: me.id, target });
  expect((await (await page.request.get('/api/escola')).json()).classes).toHaveLength(0);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Estudo livre.' })).toBeVisible();
  await page.goto('/#/assistente/plano');
  await page.getByRole('link', { name: 'Montar uma trilha individual' }).click();
  await page.getByRole('button', { name: 'Montar sem IA' }).click();
  await expect(page.locator('.trail-itinerary li')).toHaveCount(6);
  await page.goto('/#/escola/praticar');
  await page.getByRole('link', { name: 'Estudar sem turma', exact: true }).click();
  await page.getByRole('link', { name: /Explorar o acervo/ }).click();
  await expect(page.locator('.resource-tile')).toHaveCount(21);
  await page.getByRole('button', { name: /^Práticas/ }).click();
  await page.locator('.resource-tile').first().click();
  await expect(page.locator('.reader h1')).toBeVisible();
  expect((await (await page.request.get('/api/escola')).json()).classes).toHaveLength(0);
});

const baseCard = {
  owned_by: 'aihorde',
  context_length: 8192,
  top_provider: { max_completion_tokens: 1536 },
  supported_parameters: ['reasoning_effort'],
  x_horde: { workers: 2, queued: 2 },
};
const ids = ['internal-free-balanced', 'internal-free-fast', 'internal-free-large'];
test('Auto, Rápido e Pro escolhem trabalhadores compatíveis sem expor identificadores e sem enviar ao mudar a preferência', async ({
  page,
}) => {
  let catalogues = 0;
  const sends: {
    models?: string[];
    model?: string;
    max_tokens: number;
    reasoning_effort: string;
  }[] = [];
  await page.route(origin + '/models', (r) => {
    catalogues++;
    return r.fulfill({
      json: {
        data: [
          {
            ...baseCard,
            id: 'not-free',
            owned_by: 'outro',
            context_length: 262144,
            x_horde: { workers: 10, queued: 0 },
          },
          { ...baseCard, id: ids[0] },
          {
            ...baseCard,
            id: ids[1],
            supported_parameters: ['reasoning_effort'],
            top_provider: { max_completion_tokens: 512 },
            x_horde: { workers: 4, queued: 0 },
          },
          { ...baseCard, id: ids[2], context_length: 32768, x_horde: { workers: 1, queued: 4 } },
        ],
      },
    });
  });
  await page.route(origin + '/chat/completions', (r) => {
    const body = r.request().postDataJSON();
    sends.push(body);
    return r.fulfill({
      json: {
        model: body.models?.at(-1) ?? body.model,
        choices: [
          {
            finish_reason: 'stop',
            message: { role: 'assistant', content: 'A diagonal liga dois vértices não vizinhos.' },
          },
        ],
      },
    });
  });
  await page.setViewportSize({ width: 320, height: 785 });
  await page.goto('/#/assistente');
  const select = page.getByRole('combobox', { name: 'Modo de IA' });
  await expect(select.locator('option')).toHaveText(['Auto', 'Rápido', 'Pro']);
  await expect(select).toHaveValue('auto');
  const choices = [
    ['auto', 'Auto'],
    ['rapido', 'Rápido'],
    ['pro', 'Pro'],
  ] as const;
  for (const [i, [choice, label]] of choices.entries()) {
    await select.selectOption(choice);
    expect(catalogues).toBe(i === 0 ? 0 : 1);
    expect(sends).toHaveLength(i);
    await page.getByLabel('Sua mensagem ao assistente').fill('O que é uma diagonal?');
    await page.getByRole('button', { name: 'Enviar mensagem' }).click();
    await expect(page.locator('.reply-source')).toHaveCount(i + 1);
    await expect(page.locator('.reply-source').last()).toContainText('IA · ' + label);
    expect(sends[i].models).toEqual(
      i === 0 ? [ids[1], ids[0], ids[2]] : i === 1 ? [ids[1], ids[0]] : undefined,
    );
    expect(sends[i].model).toBe(i === 2 ? ids[2] : undefined);
    expect(sends[i].max_tokens).toBe([512, 256, 1024][i]);
    expect(sends[i].reasoning_effort).toBe(i === 2 ? 'low' : 'none');
    expect(await page.locator('body').textContent()).not.toMatch(/internal-free-/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
  await page.reload();
  await expect(select).toHaveValue('pro');
  await expect(page.locator('.reply-source')).toHaveCount(3);
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toMatch(/internal-free-/);
  await page.goto('/#/trilha');
  await expect(select).toHaveValue('pro');
  await page.getByRole('button', { name: 'Preparar trilha com IA' }).click();
  await expect(page.getByRole('dialog')).toContainText('Modo de IA: Pro');
  await page.getByRole('button', { name: 'Voltar sem enviar' }).click();
  expect(catalogues).toBe(1);
  const account = { name: 'Direção', handle: 'direcao', password: crypto.randomUUID() };
  await post(page.request, '/cadastrar', { school: 'Escola de teste', ...account });
  const {
    school: { code },
  } = await (await page.request.get('/api/escola')).json();
  await page.reload();
  await expect(select).toHaveValue('auto');
  await select.selectOption('rapido');
  await post(page.request, '/sair');
  await page.reload();
  await expect(select).toHaveValue('pro');
  await post(page.request, '/entrar', { code, handle: account.handle, password: account.password });
  await page.reload();
  await expect(select).toHaveValue('rapido');
});

test('armazenamento bloqueado: escolha dura na navegação e modos funcionam com uma só opção disponível', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('indisponível');
    };
  });
  const sent: string[] = [];
  await page.route(origin + '/models', (r) =>
    r.fulfill({ json: { data: [{ ...baseCard, id: ids[0] }] } }),
  );
  await page.route(origin + '/chat/completions', (r) => {
    sent.push(r.request().postDataJSON().model);
    return r.fulfill({
      json: {
        model: ids[0],
        choices: [
          {
            finish_reason: 'stop',
            message: { content: 'Uma figura com três lados é um triângulo.' },
          },
        ],
      },
    });
  });
  await page.goto('/#/assistente');
  const select = page.getByLabel('Modo de IA');
  await select.selectOption('rapido');
  await page.goto('/#/trilha');
  await expect(select).toHaveValue('rapido');
  await page.goto('/#/assistente');
  await page.getByLabel('Sua mensagem ao assistente').fill('O que é um triângulo?');
  await page.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(page.locator('.reply-source')).toContainText('Rápido');
  expect(sent).toEqual([ids[0]]);
  await page.reload();
  await expect(select).toHaveValue('auto');
});
