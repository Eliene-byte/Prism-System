import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('a prancha abre a aula exibida e as etapas filtram a estante', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Mesa de estudos.' })).toBeVisible();
  await page.getByRole('button', { name: 'Próxima aula em destaque' }).click();
  await expect(
    page.getByRole('heading', { name: 'A mesma horta pede a mesma cerca?' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Estudar agora', exact: true }).click();
  await expect(page.locator('.reader h1')).toHaveText('Formas e medidas');
  await expect(page.getByText('Objetivo da aula', { exact: true })).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: 'Ensino Médio', exact: true }).click();
  await expect(page.locator('.home-book-grid .book-card')).toHaveCount(2);
  await page.getByRole('link', { name: 'Ver estante completa' }).click();
  await expect(page.getByRole('combobox', { name: 'Etapa de ensino' })).toHaveValue('medio');
  await expect(page.locator('.catalogue .book-card')).toHaveCount(2);
  await page
    .getByRole('navigation', { name: 'Coleções por etapa' })
    .getByRole('link', { name: 'Fundamental II' })
    .click();
  await expect(page.locator('.catalogue .book-card')).toHaveCount(1);
});

test('a cidade e o mapa giram juntos; a luz não gira e a seta do teclado não troca a aula', async ({
  page,
}) => {
  const plate = page.getByRole('region', { name: 'Aulas em destaque' });
  const slider = plate.getByRole('slider', { name: 'Girar a Terra' });
  const light = await plate.locator('.sun-beams').innerHTML();
  await slider.focus();
  for (const [hour, text] of [
    [6, 'O Sol se põe'],
    [12, 'Meia-noite'],
    [18, 'O Sol nasce'],
    [24, 'Meio-dia'],
  ] as const) {
    for (let i = 0; i < 6; i++) await slider.press('ArrowRight');
    await expect(slider).toHaveValue(String(hour));
    await expect(slider).toHaveAttribute('aria-valuetext', new RegExp(text));
    await expect(plate.locator('.plate-observation')).toContainText(`${hour * 15}°`);
    await expect(plate.locator('[data-disc-angle]')).toHaveAttribute(
      'transform',
      `rotate(${-hour * 15})`,
    );
    const [x, y] = await plate
      .locator('.city-marker circle')
      .evaluate((circle) => ['cx', 'cy'].map((attr) => Number(circle.getAttribute(attr))));
    const angle = ((180 - hour * 15) * Math.PI) / 180;
    expect(x).toBeCloseTo(288 + 105 * Math.cos(angle), 3);
    expect(y).toBeCloseTo(140 + 105 * Math.sin(angle), 3);
    expect(await plate.locator('.sun-beams').innerHTML()).toBe(light);
  }
  await slider.press('Home');
  await expect(plate.locator('.plate-observation')).toContainText(
    'A cidade está voltada para o Sol.',
  );
  await expect(plate.getByRole('link', { name: 'Estudar agora' })).toHaveAttribute(
    'href',
    /terra-em-movimento\/observar$/,
  );
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('sistema-prisma:leituras:v1')!).progress,
    ),
  ).toEqual({});
});

test('na mesa estreita dá para medir a cerca e mover a lupa sem perder a posição dos instrumentos', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  const plate = page.getByRole('region', { name: 'Aulas em destaque' });
  const next = plate.getByRole('button', { name: 'Próxima aula em destaque' });
  await next.press('ArrowRight');
  await expect(plate.locator('.plate-observation')).toContainText('18 m de cerca');
  await plate.getByRole('button', { name: '9 × 2 m' }).click();
  await expect(plate.getByRole('img')).toHaveAccessibleName(/9 por 2 metros.*22 metros/);
  await expect(plate.locator('.plate-observation')).toContainText('22 m de cerca');
  await next.click();
  await plate.getByRole('button', { name: 'Borda', exact: true }).click();
  await expect(plate.getByRole('img')).toHaveAccessibleName(/contorno contínuo/);
  await expect(plate.getByRole('link', { name: 'Estudar agora' })).toHaveAttribute(
    'href',
    /mundo-das-folhas\/observar$/,
  );
  await next.press('ArrowLeft');
  await expect(plate.getByRole('button', { name: '9 × 2 m' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('a busca global encontra matérias sem acentos e o acervo permite limpar os filtros', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Buscar no material', exact: true }).press('/');
  const dialog = page.getByRole('dialog');
  const input = dialog.getByRole('searchbox');
  await input.fill('MATEMATICA');
  await expect(dialog.locator('.search-results a[href^="#/aula/"]')).toHaveCount(1);
  await expect(dialog.locator('.search-results a[href^="#/laboratorios/"]')).toHaveCount(1);
  await expect(dialog.locator('.search-results a[href^="#/livros/"]')).toHaveCount(12);
  await expect(dialog.getByRole('link', { name: /O arquivo das pedras/ })).toHaveAttribute(
    'href',
    '#/livros/ano-6/pagina/101',
  );
  await expect(dialog.getByRole('link', { name: /A horta em malha/ })).toBeVisible();
  await dialog.getByRole('link', { name: /Formas e medidas/ }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.reader h1')).toHaveText('Formas e medidas');
  await page.getByRole('link', { name: 'Minha estante', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Buscar cadernos' }).fill('inexistente');
  await expect(page.getByRole('heading', { name: 'Nenhum caderno nesta seleção.' })).toBeVisible();
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(page.locator('.catalogue .book-card')).toHaveCount(6);
});

test('corrige uma atividade, permite nova tentativa e preserva conclusão e marcadores', async ({
  page,
}) => {
  await page
    .getByRole('navigation', { name: 'Menu do estudante' })
    .getByRole('link', { name: 'Atividades', exact: true })
    .click();
  await page
    .locator('.practice-row')
    .filter({ hasText: 'O caminho da luz' })
    .getByRole('link', { name: 'Resolver' })
    .click();
  await expect(page.getByRole('link', { name: '03 Praticar' })).toHaveAttribute(
    'aria-current',
    'step',
  );
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  const verify = page.getByRole('button', { name: 'Verificar resposta' });
  await expect(verify).toBeDisabled();
  await page
    .getByText('O vidro produz novas cores que não existiam no feixe.', { exact: true })
    .click();
  await verify.click();
  await expect(page.getByRole('status')).toContainText('Vale olhar de novo.');
  await page
    .getByText('O índice de refração do vidro varia com o comprimento de onda.', { exact: true })
    .click();
  await verify.click();
  await expect(page.getByRole('status')).toContainText('Isso mesmo.');
  await page.getByRole('button', { name: 'Concluir atividade' }).click();
  await expect(page.locator('.reader h1')).toHaveText('Caderno concluído!');
  await page
    .getByRole('navigation', { name: 'Menu do estudante' })
    .getByRole('link', { name: /Cadernos salvos/ })
    .click();
  await page.reload();
  await expect(page.locator('.book-card')).toHaveCount(1);
  await expect(page.locator('.book-card')).toContainText('Concluído');
  await expect(page.locator('.mini-progress small')).toHaveText('1 de 6 cadernos concluídos');
  await page.getByRole('button', { name: 'Remover dos salvos: O caminho da luz' }).click();
  await expect(
    page.getByRole('heading', { name: 'Sua estante de favoritos começa aqui.' }),
  ).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Menu do estudante' })
    .getByRole('link', { name: 'Atividades', exact: true })
    .click();
  await page.getByRole('button', { name: 'Concluídas', exact: true }).click();
  await expect(page.locator('.practice-row')).toHaveCount(1);
});

test('retoma a página de uma leitura em andamento e aceita um link direto', async ({ page }) => {
  await page.getByRole('link', { name: 'Estudar agora', exact: true }).click();
  await page.getByRole('link', { name: 'Próxima página' }).click();
  await expect(page).toHaveURL(/terra-em-movimento\/compreender$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'O giro que marca os dias' })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Menu do estudante' })
    .getByRole('link', { name: 'Mesa de estudos', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Continue de onde parou' })).toBeVisible();
  await page.locator('.route-list a').first().click();
  await expect(page.getByRole('link', { name: '02 Compreender' })).toHaveAttribute(
    'aria-current',
    'step',
  );
});

test('uma anotação feita na aula pode ser reencontrada, editada e excluída', async ({ page }) => {
  await page.getByRole('link', { name: 'Estudar agora', exact: true }).click();
  await page.getByRole('button', { name: 'Anotar', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Caderno relacionado')).toHaveValue('terra-em-movimento');
  await expect(dialog.getByRole('button', { name: 'Salvar anotação' })).toBeDisabled();
  await dialog.getByLabel('Título', { exact: true }).fill('Minha hipótese');
  await dialog
    .getByLabel('Minha anotação', { exact: true })
    .fill('A rotação muda a região que recebe luz.');
  await dialog.getByRole('button', { name: 'Salvar anotação' }).click();
  await expect(dialog).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Menu do estudante' })
    .getByRole('link', { name: /Minhas anotações/ })
    .click();
  await page.reload();
  await expect(page.locator('.written-note')).toContainText('Uma Terra em movimento');
  await page.locator('.written-note').click();
  await dialog.getByLabel('Título', { exact: true }).fill('Registro de geografia');
  await dialog.getByRole('button', { name: 'Salvar anotação' }).click();
  await page.getByRole('searchbox').fill('geografia');
  await expect(page.locator('.written-note')).toHaveCount(1);
  await page.locator('.written-note').click();
  await dialog.getByRole('button', { name: 'Excluir', exact: true }).click();
  await dialog.getByRole('button', { name: 'Manter', exact: true }).click();
  await expect(dialog.getByLabel('Minha anotação', { exact: true })).toHaveValue(
    'A rotação muda a região que recebe luz.',
  );
  await dialog.getByRole('button', { name: 'Excluir', exact: true }).click();
  await dialog.getByRole('button', { name: 'Sim, excluir' }).click();
  await expect(page.locator('.written-note')).toHaveCount(0);
});

test('as preferências ajustam a mesa e preservam leituras da biblioteca anterior', async ({
  page,
}) => {
  await page.evaluate(() =>
    localStorage.setItem(
      'sistema-prisma:leituras:v1',
      JSON.stringify({
        saved: ['mundo-das-folhas'],
        progress: { 'mundo-das-folhas': { page: 1, done: false } },
      }),
    ),
  );
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Continue de onde parou' })).toBeVisible();
  await page.getByRole('button', { name: 'Personalizar meu perfil local' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Como quer ser chamado?').fill('Lia');
  await dialog.getByRole('combobox').selectOption('iniciais');
  await dialog.getByRole('button', { name: 'Salvar preferências' }).click();
  await page.reload();
  await expect(page.locator('.desk-heading p')).toContainText('Olá, Lia!');
  await expect(page.locator('.home-book-grid .book-card')).toHaveCount(2);
  await expect(
    page
      .locator('.home-book-grid .book-card')
      .filter({ hasText: 'O mundo das folhas' })
      .getByRole('button'),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.route-list a').first().click();
  await expect(page).toHaveURL(/mundo-das-folhas\/compreender$/);
});

test('menu móvel, busca por teclado e download do guia', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.getByRole('button', { name: 'Abrir menu do estudante' }).click();
  const dialog = page.getByRole('dialog');
  const guide = dialog.getByRole('link', { name: 'Guia do educador' });
  const response = await request.get((await guide.getAttribute('href'))!);
  expect(response.status()).toBe(200);
  expect((await response.body()).subarray(0, 4).toString()).toBe('%PDF');
  const download = page.waitForEvent('download');
  await guide.click();
  expect((await download).suggestedFilename()).toBe('Sistema-Prisma-Guia-do-Educador.pdf');
  await dialog
    .getByRole('navigation', { name: 'Coleções por etapa' })
    .getByRole('link', { name: 'Educação Infantil' })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.catalogue .book-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Buscar no material', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Buscar no material', exact: true })).toBeFocused();
});

for (const width of [1280, 320])
  test(`a ${width}px os materiais preservam a tipografia de leitura sem rolagem horizontal`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await expect(page.getByRole('heading', { name: 'Como anoitece em Macapá?' })).toHaveCSS(
      'font-family',
      /^Newsreader,/,
    );
    await page.goto('/#/aula/caminho-da-luz/observar');
    const font = /^"Atkinson Hyperlegible Next",/;
    await expect(page.locator('.reader h1')).toHaveCSS('font-family', font);
    await expect(page.locator('.reading-copy p').first()).toHaveCSS('font-size', '18px');
    await expect(page.locator('.diagram text')).toHaveCSS('font-family', font);
    await expect(page.locator('figcaption b')).toHaveCSS('font-family', font);
    expect(
      await page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].some(
          (f) => f.family.includes('Atkinson Hyperlegible Next') && f.status === 'loaded',
        );
      }),
    ).toBe(true);
    await page.getByRole('link', { name: '03 Praticar' }).click();
    await expect(page.locator('legend')).toHaveCSS('font-family', font);
    await expect(page.locator('.quiz-choice').first()).toHaveCSS('font-size', '18px');
    for (const fragment of [
      'aula/caminho-da-luz/praticar',
      'atividades',
      'anotacoes',
      'salvos',
      'cadernos',
      'inicio',
    ]) {
      await page.goto(`/#/${fragment}`);
      await expect(page.locator('main h1')).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBeTruthy();
    }
  });
