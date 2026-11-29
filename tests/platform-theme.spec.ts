import { expect, test } from '@playwright/test';

// Exercise eagerly loaded routes, lazy styles (also after returning from chat),
// a separate reader, native dialogs and school-account UI against the real canvas.
for (const scheme of ['light', 'dark'] as const) {
  test(`o portal compartilha superfícies, fonte e sprite do chat no modo ${scheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/#/assistente');
    const chat = page.locator('.chat-main');
    await expect(chat).toBeVisible();
    const [canvas, font] = await chat.evaluate((e) => [
      getComputedStyle(e).backgroundColor,
      getComputedStyle(e).fontFamily,
    ]);
    const glyphs = (await page.locator('.room-mini-rail use').first().getAttribute('href'))!.split(
      '#',
    )[0];
    const card = scheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(38, 38, 38)';
    const routes = [
      ['inicio', '.lesson-feature'],
      ['estudo-livre', '.free-volume'],
      ['livros', '.shelf-choose'],
      ['livros/ano-6/pagina/1', '.folio-paper'],
      ['acervo', '.resource-tile'],
      ['filme/luz', '.portal-film'],
      ['aula/caminho-da-luz/observar', '.notebook-sheet'],
      ['prisma-online', '.pixel-bench'],
      ['trilha', '.trail-sheet'],
      ['escola', '.secretary-strip'],
    ];
    for (const [route, panel] of routes) {
      await page.goto('/#/' + route);
      await expect(page.locator(panel).first()).toHaveCSS('background-color', card);
      await expect(page.locator('.workspace')).toHaveCSS('background-color', canvas);
      await expect(page.locator('.topbar')).toHaveCSS('font-family', font);
    }
    const nav = page.locator('.sidebar');
    const glyph = nav.getByRole('link', { name: 'Meu percurso', exact: true }).locator('use');
    await expect(glyph).toHaveAttribute('href', glyphs + '#compass');
    await expect
      .poll(() => glyph.evaluate((e) => (e as SVGGraphicsElement).getBBox().width))
      .toBeGreaterThan(0);
    await nav.getByRole('button', { name: 'Recolher barra lateral' }).press('Enter');
    await expect(nav).toHaveCSS('width', '56px');
    await nav.getByRole('link', { name: 'Laboratórios', exact: true }).press('Enter');
    await expect(page.locator('.lab-cover').first()).toBeVisible();
    await nav.getByRole('button', { name: 'Mostrar barra lateral' }).press('Enter');
    await expect(nav.getByRole('link', { name: 'Ensino Médio', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Personalizar meu perfil local' }).click();
    const profile = page.getByRole('dialog', { name: 'Perfil do estudante' });
    await expect(profile).toHaveCSS('background-color', card);
    await profile.getByRole('button', { name: 'Fechar janela' }).press('Escape');
    await expect(page.getByRole('button', { name: 'Personalizar meu perfil local' })).toBeFocused();
  });
}

test('menu móvel acompanha o aparelho; a impressão não herda o modo escuro', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/#/inicio');
  const trigger = page.getByRole('button', { name: 'Abrir menu do estudante' });
  await trigger.click();
  const drawer = page.getByRole('dialog', { name: 'Navegação' });
  await expect(drawer).toHaveCSS('background-color', 'rgb(24, 24, 24)');
  await expect(drawer.locator('[aria-current="page"]')).toHaveText('Mesa de estudos');
  await drawer.getByRole('link', { name: 'Atividades', exact: true }).click();
  await expect(page.locator('.practice-summary')).toBeVisible();
  expect(await page.locator('html').evaluate((e) => e.scrollWidth)).toBe(320);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  await page.emulateMedia({ media: 'screen' });
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
});
