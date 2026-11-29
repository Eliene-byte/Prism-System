import { test, expect, type Page } from '@playwright/test';
import { portalRelease } from './fixtures/portal-release';

const entry = (p: Page) =>
  p.getByRole('banner').getByRole('link', { name: 'Abrir Chat Prisma', exact: true });
const draft = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const horde = 'https://oai.aihorde.net/v1';

test('visitante: acesso fixo após recarga, conversa preservada na aba, sem inscrição offline nem reenvio', async ({
  page,
}) => {
  let catalogues = 0,
    generations = 0;
  await page.route(horde + '/models', (r) => {
    catalogues++;
    return r.fulfill({
      json: {
        data: [
          {
            id: 'teste',
            owned_by: 'aihorde',
            context_length: 8192,
            top_provider: { max_completion_tokens: 512 },
            supported_parameters: [],
            x_horde: { workers: 1, queued: 0 },
          },
        ],
      },
    });
  });
  await page.route(horde + '/chat/completions', (r) => {
    generations++;
    return r.fulfill({
      json: {
        model: 'teste',
        choices: [
          {
            finish_reason: 'stop',
            message: { role: 'assistant', content: 'A refração muda a direção da luz.' },
          },
        ],
      },
    });
  });
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/#/acervo');
  await page.reload();
  await expect(entry(page)).toBeInViewport();
  await expect(entry(page)).toHaveAttribute('href', '#/assistente');
  await entry(page).focus();
  await page.keyboard.press('Enter');
  await expect(draft(page)).toBeVisible();
  expect([catalogues, generations]).toEqual([0, 0]);
  await page.getByLabel('Modo de IA').selectOption('rapido');
  await draft(page).fill('O que é refração?');
  await draft(page).press('Enter');
  await expect(page.locator('.chat-reply')).toContainText('direção da luz');
  await page.reload();
  await expect(page).toHaveURL(/#\/assistente$/);
  await expect(page.getByLabel('Modo de IA')).toHaveValue('rapido');
  await expect(page.locator('.chat-reply')).toContainText('direção da luz');
  expect(
    await page.evaluate(async () => ({
      registered: !!(await navigator.serviceWorker.getRegistration('/')),
      packs: (await caches.keys()).filter((k) => k.startsWith('prisma-estudo-publico-')),
    })),
  ).toEqual({ registered: false, packs: [] });
  expect([catalogues, generations]).toEqual([1, 1]);
});

for (const [role, width] of [
  ['estudante', 320],
  ['familia', 390],
  ['familia', 521],
  ['docente', 1024],
  ['coordenacao', 1360],
] as const)
  test(`${role}: o mural mantém o atalho do chat após atualizar a plataforma, a ${width} px`, async ({
    page,
  }) => {
    let outside = 0;
    await page.route('https://oai.aihorde.net/**', (r) => {
      outside++;
      return r.abort();
    });
    await page.setViewportSize({ width, height: 800 });
    const scheme = width < 400 || role === 'docente' ? 'dark' : 'light';
    await page.emulateMedia({ colorScheme: scheme });
    const site = await portalRelease();
    site.state.web = 1;
    const headers = { 'X-Prisma-Escola': '1' };
    try {
      expect(
        (await page.request.post(site.origin + '/api/escola/demo', { headers, data: {} })).ok(),
      ).toBe(true);
      const chosen = await page.request.post(site.origin + '/api/escola/papel', {
        headers,
        data: { role },
      });
      expect(chosen.ok()).toBe(true);
      expect((await chosen.json()).me.role).toBe(role);
      await page.goto(site.origin);
      await expect(page.locator('.mural-focus')).toHaveCSS(
        'background-color',
        scheme === 'dark' ? 'rgb(48, 48, 48)' : 'rgb(244, 244, 244)',
      );
      await page.reload();
      await expect(page.getByLabel('Personagem da demonstração')).toHaveValue(role);
      await expect(entry(page)).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await entry(page).click();
      await expect(draft(page)).toBeVisible();
      await page.reload();
      await expect(draft(page)).toBeVisible();
      expect(outside).toBe(0);
    } finally {
      await site.close();
    }
  });

test('leitura infantil e atalho do app instalado levam à mesma conversa sem trocar a página inicial', async ({
  page,
  request,
}) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({
    id: '/',
    start_url: '/',
    shortcuts: [{ name: 'Chat Prisma', url: '/#/assistente' }],
  });
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/#/livros/nivel-1/brincar');
  await page.reload();
  await expect(entry(page)).toBeInViewport();
  await page.getByRole('button', { name: 'Abrir menu do estudante' }).click();
  const menu = page.getByRole('dialog');
  await menu.getByRole('link', { name: 'Chat Prisma', exact: true }).click();
  await expect(draft(page)).toBeVisible();
  await page.goto(manifest.shortcuts[0].url);
  await page.reload();
  await expect(draft(page)).toBeVisible();
});

test('import antigo retirado: há uma ação de recuperação, sem tela branca, redirecionamento ou recarga em laço', async ({
  page,
}) => {
  const chunk = '**/assets/AssistantRoom-*.js';
  let documents = 0,
    sends = 0;
  page.on('request', (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) documents++;
  });
  await page.route(horde + '/**', (r) => {
    sends++;
    return r.abort();
  });
  await page.route(chunk, (r) => r.fulfill({ status: 404, body: 'Arquivo descontinuado' }));
  await page.goto('/#/cadernos');
  await entry(page).click();
  await expect(page.getByRole('heading', { name: 'O Chat Prisma não carregou.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Voltar ao portal' })).toHaveAttribute(
    'href',
    '#/inicio',
  );
  expect(documents).toBe(1);
  await page.unroute(chunk);
  await page.getByRole('button', { name: 'Recarregar o chat' }).click();
  await expect(draft(page)).toBeVisible();
  await expect(page).toHaveURL(/#\/assistente$/);
  expect(documents).toBe(2);
  expect(sends).toBe(0);
});
