import { test, expect, type Page } from '@playwright/test';
import { oldChat, oldEntry, oldShell, portalRelease } from './fixtures/portal-release';

async function install(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/estudo-worker.js', {
      scope: '/',
      updateViaCache: 'none',
    });
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}
const savedShell = (p: Page, pack: string) =>
  p.evaluate(async (key) => (await caches.match('/', { cacheName: key }))?.text(), pack);
const message = (p: Page) => p.getByLabel('Sua mensagem ao assistente');

test('mesmo endereço: recarregar usa o portal publicado, sem misturar seu HTML com o pacote offline anterior', async ({
  page,
  context,
}) => {
  const site = await portalRelease(),
    { oldPack } = site;
  try {
    await page.goto(site.origin + '/#/assistente');
    await install(page);
    expect(await savedShell(page, oldPack)).toBe(oldShell);
    // New web release, old pack still installed. A plain refresh, NOT a hard
    // refresh, must load B's actual Chat Prisma and its versioned imports.
    site.state.web = 1;
    await page.reload();
    await expect(message(page)).toBeVisible();
    await expect(page.getByLabel('Modo de IA').locator('option')).toHaveText([
      'Auto',
      'Rápido',
      'Pro',
    ]);
    expect(await savedShell(page, oldPack)).toBe(oldShell);
    site.state.disconnected = true;
    await context.setOffline(true);
    await page.goto(site.origin + '/index.html#/assistente');
    await expect(page.getByLabel('Exercício em andamento')).toBeVisible();
    await page.reload();
    await expect(page).toHaveTitle('Edição A');
    site.state.disconnected = false;
    site.state.status = 503;
    await context.setOffline(false);
    await page.reload();
    await expect(page).toHaveTitle('Edição A');
    // An auth failure is not offline and must never be replaced by public UI.
    site.state.status = 403;
    const denied = await page.reload();
    expect(denied?.status()).toBe(403);
    await expect(page.locator('body')).toHaveText('Resposta HTTP 403');
  } finally {
    await site.close();
  }
});

test('migra o cache antigo com duas abas abertas; não recarrega o exercício e o chat novo reabre offline', async ({
  page,
  context,
}) => {
  const site = await portalRelease(true),
    { oldPack, newPack } = site;
  try {
    await page.goto(site.origin + '/#/assistente');
    await install(page);
    const lesson = await context.newPage();
    await lesson.goto(site.origin + '/#/aula');
    await lesson.getByLabel('Exercício em andamento').fill('Meu rascunho, ainda não enviado.');
    // Also exercise a deployment in flight: ALL asset URLs exist but the
    // document still points to A. Reject B instead of replacing the usable A.
    site.state.worker = 1;
    const outcome = () =>
      page.evaluate(async () => {
        const r = (await navigator.serviceWorker.getRegistration('/'))!;
        const failed = new Promise<string>((resolve) =>
          r.addEventListener(
            'updatefound',
            () => {
              const w = r.installing!;
              w.addEventListener('statechange', () => {
                if (w.state === 'redundant' || w.state === 'activated') resolve(w.state);
              });
            },
            { once: true },
          ),
        );
        await r.update();
        return failed;
      });
    expect(await outcome()).toBe('redundant');
    expect(await savedShell(page, oldPack)).toBe(oldShell);
    expect(await page.evaluate(() => caches.keys())).not.toContain(newPack);
    site.state.web = 1;
    // Even a successful HTTP response must contain the file from this release.
    site.state.brokenFile = true;
    expect(await outcome()).toBe('redundant');
    expect(await savedShell(page, oldPack)).toBe(oldShell);
    expect(await page.evaluate(() => caches.keys())).not.toContain(newPack);
    site.state.brokenFile = false;
    await page.evaluate(async () => {
      const changed = new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), {
          once: true,
        }),
      );
      await (await navigator.serviceWorker.getRegistration('/'))!.update();
      await changed;
    });
    const backup = 'prisma-estudo-publico-bundles-anteriores';
    await expect.poll(() => page.evaluate(() => caches.keys())).not.toContain(oldPack);
    expect(
      await page.evaluate(
        async (k) =>
          (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname).sort(),
        backup,
      ),
    ).toEqual([oldChat, oldEntry]);
    await expect(lesson.getByLabel('Exercício em andamento')).toHaveValue(
      'Meu rascunho, ainda não enviado.',
    );
    // Removed from the host (and HTTP cache disabled in this fixture), still
    // available by exact fingerprint to an old tab. No new runtime cache entry.
    expect(
      await lesson.evaluate(
        async (path) => (await fetch(path, { cache: 'no-store' })).text(),
        oldChat,
      ),
    ).toContain('anterior');
    await page.reload();
    await expect(message(page)).toBeVisible();
    await page.getByLabel('Modo de IA').selectOption('pro');
    site.state.disconnected = true;
    await context.setOffline(true);
    await page.reload();
    await expect(message(page)).toBeVisible();
    await expect(page.getByLabel('Modo de IA')).toHaveValue('pro');
    // The exact icon geometry is local, not substituted or missing offline.
    const glyph = page.getByRole('button', { name: 'Adicionar e ferramentas' }).locator('use');
    await expect
      .poll(() => glyph.evaluate((el) => (el as SVGGraphicsElement).getBBox().width))
      .toBeGreaterThan(0);
    const sprite = (await glyph.getAttribute('href'))!.split('#')[0];
    await page.goto(site.origin + '/#/anotacoes');
    const portalGlyph = page.locator('.sidebar .nav-item.active use');
    await expect(portalGlyph).toHaveAttribute('href', sprite + '#notes');
    await expect
      .poll(() => portalGlyph.evaluate((el) => (el as SVGGraphicsElement).getBBox().width))
      .toBeGreaterThan(0);
    expect(
      await page.evaluate(async () => {
        const keys = await caches.keys();
        const paths = (
          await Promise.all(
            keys.map(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url))),
          )
        ).flat();
        return paths.every(
          (u) => u.origin === location.origin && !u.search && !u.pathname.startsWith('/api/'),
        );
      }),
    ).toBe(true);
    await expect(lesson.getByLabel('Exercício em andamento')).toHaveValue(
      'Meu rascunho, ainda não enviado.',
    );
  } finally {
    await site.close();
  }
});

test('ao reconectar, só o pacote já escolhido se atualiza; não perde o rascunho aberto nem se reinstala após remoção', async ({
  page,
  context,
}) => {
  const site = await portalRelease(),
    { newPack, nextPack } = site;
  try {
    site.state.web = 1;
    site.state.worker = 1;
    let sends = 0;
    await page.route('https://oai.aihorde.net/**', (r) => {
      sends++;
      return r.abort();
    });
    await page.goto(site.origin + '/#/inicio/portal');
    const profile = page.getByRole('button', { name: 'Personalizar meu perfil local' });
    await profile.click();
    await page.getByRole('button', { name: 'Guardar material sem internet' }).click();
    await expect(page.getByRole('button', { name: 'Remover pacote de estudo' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: 'Abrir Chat Prisma', exact: true }).click();
    await message(page).fill('Pergunta ainda não enviada.');
    await context.setOffline(true);
    site.state.worker = 2;
    await context.setOffline(false);
    // No register(), update(), postMessage() or reload from the test: the real
    // app checks the existing registration when the connection returns.
    await expect
      .poll(() =>
        page.evaluate(
          async (k) => (await caches.match('/folha.txt', { cacheName: k }))?.text(),
          nextPack,
        ),
      )
      .toBe('Ficha da nova edição.');
    await expect.poll(() => page.evaluate(() => caches.keys())).not.toContain(newPack);
    await expect(message(page)).toHaveValue('Pergunta ainda não enviada.');
    expect(sends).toBe(0);
    await page.goto(site.origin + '/#/inicio/portal');
    await profile.click();
    await page.getByRole('button', { name: 'Remover pacote de estudo' }).click();
    await expect(
      page.getByText('Pacote removido. Suas anotações não foram apagadas.'),
    ).toBeVisible();
    await page.reload();
    await expect(profile).toBeVisible();
    await context.setOffline(true);
    await context.setOffline(false);
    expect(
      await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration('/'))),
    ).toBe(false);
    expect(await page.evaluate(() => caches.keys())).toEqual([]);
    expect(sends).toBe(0);
  } finally {
    await site.close();
  }
});
