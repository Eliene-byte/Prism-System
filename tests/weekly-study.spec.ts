import { test, expect, type Page } from '@playwright/test';
const demo = async (p: Page) => {
  await p.goto('/#/escola/estudo');
  await p.getByRole('button', { name: 'Experimentar como estudante' }).click();
  await expect(p.locator('.weekly-scorecard')).toBeVisible();
};
const make = async (p: Page) => {
  await p.getByRole('button', { name: 'Gerar minha trilha' }).click();
  await expect(p.locator('.unit-sheet').first()).toBeVisible();
};
const sheet = (p: Page, title: string) =>
  p.locator('.unit-sheet').filter({ has: p.getByRole('heading', { name: title, exact: true }) });

test('se a consulta falhar, explica como tentar de novo sem inventar uma indicação', async ({
  page,
}) => {
  const resource = '**/api/escola/estudo';
  await page.route(resource, (route) => route.abort('failed'));
  await page.goto('/#/escola/estudo');
  await page.getByRole('button', { name: 'Experimentar como estudante' }).click();
  await expect(page.getByRole('alert')).toContainText('Confira a conexão');
  await expect(page.locator('.recommendation')).toHaveCount(0);
  await page.unroute(resource);
  await page.getByRole('button', { name: 'Consultar novamente' }).click();
  await expect(page.getByRole('heading', { name: 'Comparar superfícies' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('Lia interpreta a semana, abre o filme, aprofunda área sem pista e recupera a autoavaliação após recarregar', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Estudo personalizado/ }).click();
  await page.getByRole('button', { name: 'Experimentar como estudante' }).click();
  const lead = page.getByRole('region', { name: 'Comparar superfícies' });
  await expect(lead).toContainText('Formas e medidas');
  await expect(lead.getByRole('link', { name: 'Contornos no papel quadriculado' })).toHaveAttribute(
    'href',
    /#\/escola\/atividade\//,
  );
  await expect(lead.getByRole('complementary', { name: 'Resumo das evidências' })).toContainText(
    '50%',
  );
  const report = page.locator('.chapter-report').filter({ hasText: 'Formas e medidas' });
  await report.locator('summary').click();
  await expect(report).toContainText('Pronto para ir além');
  await expect(report).toContainText('5 de 5 pontos');
  await expect(report).toContainText('Lista de sala · Devolvida');
  await make(page);
  const u = sheet(page, 'Formas e medidas');
  await expect(u.locator('.recommended h4')).toHaveText('Ir além');
  await u.locator('.unit-material>summary').click();
  await u.getByRole('button', { name: 'Filme de caderno' }).click();
  const film = u.locator('video');
  await expect(film).toBeVisible();
  await film.evaluate((v: HTMLVideoElement) => v.play());
  await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
  await film.evaluate((v: HTMLVideoElement) => v.pause());
  await u.getByText('Ler a descrição das três cenas').click();
  await expect(u.locator('.study-film li')).toHaveCount(3);
  await u.locator('.unit-recall summary').click();
  await u
    .getByLabel('Minha nova tentativa')
    .fill('Comparei os dois contornos somando os quatro lados.');
  await u.getByRole('button', { name: 'Comparar com minha entrega' }).click();
  await expect(u.locator('.recall-receipt')).toContainText('Na entrega anterior');
  await expect(u.locator('.recall-receipt')).toContainText('não recebeu nota');
  await u.getByRole('button', { name: 'Marcar material como revisado' }).click();
  await expect(u.getByRole('button', { name: 'Desfazer revisão do material' })).toBeVisible();
  await u.locator('.recommended button').click();
  await expect(page.locator('#question-prompt')).toContainText('painel de 3 m por 6 m');
  await expect(page.locator('.study-feedback')).toHaveCount(0);
  await page.getByRole('radio', { name: /9 m$/ }).check();
  await page.getByRole('button', { name: 'Conferir resposta' }).click();
  await expect(page.locator('.study-feedback')).toContainText('ACERTO SEM PISTA');
  await page.getByRole('button', { name: 'Próxima questão' }).click();
  await expect(page.locator('#question-prompt')).toContainText('sala de 5 m por 4 m');
  await page.getByRole('radio', { name: /16 m²$/ }).check();
  await page.getByRole('button', { name: 'Conferir resposta' }).click();
  await page.getByRole('button', { name: 'Próxima questão' }).click();
  await page
    .getByLabel('Minha explicação')
    .fill(
      'Começo com 2 por 12, depois desenho 4 por 6. A área continua 24 e os perímetros são 28 e 20.',
    );
  await page.getByRole('button', { name: 'Guardar e comparar' }).click();
  await expect(page.locator('.study-feedback')).toContainText('REFERÊNCIA PARA COMPARAR');
  await page.reload();
  await expect(page.locator('.practice-receipt')).toContainText('perímetros são 28 e 20');
  await page.getByRole('radio', { name: 'Expliquei a ideia central' }).check();
  await page.getByRole('button', { name: 'Concluir treino' }).click();
  await expect(page.locator('.practice-closing')).toContainText('2 de 2');
  await page.getByText('Rever minhas três respostas e resoluções').click();
  await expect(page.locator('.practice-recap article')).toHaveCount(3);
  await page.getByRole('link', { name: 'Voltar à minha trilha' }).click();
  await expect(u.locator('.recommended button')).toContainText('Rever treino');
  await page.reload();
  await expect(u.locator('.unit-material>summary')).toContainText('Material revisado');
});

test('Caio recebe outro foco na mesma lista e a pista muda o próximo enunciado, inclusive a 320 px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await demo(page);
  await make(page);
  const privateEdition = page.url();
  await page.getByLabel('Personagem da demonstração').selectOption('colega');
  await expect(page.locator('.campus-session')).toContainText('Caio');
  await page.getByRole('link', { name: 'Abrir meu plano', exact: true }).click();
  await page.getByRole('link', { name: /Estudo personalizado.*Abrir diagnóstico/ }).click();
  await expect(page.getByRole('heading', { name: 'Medir o contorno', exact: true })).toBeVisible();
  await expect(page.locator('.weekly-scorecard')).toContainText('6 de 10 pontos');
  await make(page);
  const u = sheet(page, 'Formas e medidas');
  await expect(u.locator('.recommended h4')).toHaveText('Treino de base');
  await expect(u.locator('.unit-rationale')).toContainText('Medir o contorno');
  await u.locator('.recommended button').click();
  await expect(page.locator('#question-prompt')).toContainText('moldura retangular');
  await page.getByRole('button', { name: 'Preciso de uma pista' }).click();
  await expect(page.locator('.practice-hint')).toContainText('ponto de partida');
  await page.reload();
  await expect(page.locator('.practice-hint')).toBeVisible();
  await page.getByRole('radio', { name: /16 cm$/ }).check();
  await page.getByRole('button', { name: 'Conferir resposta' }).click();
  await expect(page.locator('.study-feedback')).toContainText('ACERTO COM PISTA');
  await page.getByRole('button', { name: 'Próxima questão' }).click();
  await expect(page.locator('#question-prompt')).toContainText('joaninha');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.goto(privateEdition);
  await expect(page.getByRole('alert')).toContainText('Edição indisponível');
  await expect(page.locator('.unit-sheet')).toHaveCount(0);
});

test('do próprio capítulo à prática livre com habilidade escolhida e retomada, sem gerar uma lista da turma', async ({
  page,
}) => {
  await demo(page);
  const a = await (await page.request.get('/api/escola')).json();
  await page.goto('/#/aula/mundo-das-folhas/compreender');
  await page.getByRole('link', { name: 'Treinar este capítulo' }).click();
  await expect(page.getByRole('combobox', { name: 'Capítulo de estudo' })).toHaveValue('folhas');
  await page
    .getByRole('combobox', { name: 'Habilidade que quero praticar' })
    .selectOption('comparar');
  await page.getByRole('combobox', { name: 'Modalidade do treino' }).selectOption('desafio');
  await page.getByRole('button', { name: 'Abrir meu treino' }).click();
  await expect(page.locator('#question-prompt')).toContainText('60 mm');
  await page.getByRole('radio', { name: 'Ainda não sei resolver' }).check();
  await page.getByRole('button', { name: 'Conferir resposta' }).click();
  await expect(page.locator('.study-feedback')).toContainText('6 cm equivalem a 60 mm');
  await page.getByRole('link', { name: 'Voltar à trilha', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Minha prática livre.' })).toBeVisible();
  await page.locator('.recommended button').click();
  await expect(page.locator('.study-feedback')).toBeVisible();
  const b = await (await page.request.get('/api/escola')).json();
  expect(b.attempts).toEqual(a.attempts);
  expect(b.works).toEqual(a.works);
});

test('escola própria: diagnóstico vazio não bloqueia o estudo livre e um simulado devolvido ganha uma trilha distinta', async ({
  browser,
  baseURL,
}) => {
  const a = await browser.newContext({ baseURL }),
    b = await browser.newContext({ baseURL });
  const post = async (ctx: typeof a, path: string, data: Record<string, unknown>) => {
    const r = await ctx.request.post('/api/escola' + path, {
      data,
      headers: { 'X-Prisma-Escola': '1' },
    });
    expect(r.ok()).toBeTruthy();
    return r.json();
  };
  try {
    const pass = crypto.randomUUID();
    await post(a, '/cadastrar', {
      school: 'Oficina de luz',
      name: 'Coordenação',
      handle: 'direcao',
      password: pass,
    });
    const { id: cid } = await post(a, '/turma', { name: '2º ano', stage: 'medio' }),
      { invite } = await post(a, '/convite', { role: 'estudante', target: cid }),
      { me } = await post(b, '/aceitar', {
        invite,
        name: 'Raquel',
        handle: 'raquel',
        password: pass,
      });
    const p = await b.newPage(),
      t = await a.newPage();
    await p.goto('/#/escola/estudo');
    await expect(
      p.getByRole('heading', { name: 'Nenhuma lista encerrada na semana anterior.' }),
    ).toBeVisible();
    await expect(p.locator('.weekly-scorecard')).not.toContainText('%');
    await expect(p.getByRole('button', { name: 'Gerar minha trilha' })).toHaveCount(0);
    await expect(
      p.getByRole('link', { name: /Treinar um capítulo por conta própria/ }),
    ).toBeVisible();
    await t.goto('/#/escola/planejar');
    await t.getByRole('combobox', { name: 'Finalidade da tarefa' }).selectOption('projeto');
    await expect(
      t.getByRole('combobox', { name: 'Capítulo para o estudo personalizado' }),
    ).toHaveCount(0);
    await t.getByRole('combobox', { name: 'Formato', exact: true }).selectOption('simulado');
    await t
      .getByRole('combobox', { name: 'Capítulo para o estudo personalizado' })
      .selectOption('luz');
    await t.getByLabel('Título da publicação').fill('Óptica na escola');
    await t.getByLabel('Orientações para a turma').fill('Compare os dois meios de propagação.');
    await t
      .locator('.pick-row')
      .filter({ hasText: 'Entre ar e vidro comum' })
      .getByRole('checkbox')
      .check();
    await t.getByRole('button', { name: 'Publicar para a turma' }).click();
    await expect(t.locator('.assignment-facts')).toBeVisible();
    const id = t.url().split('/').at(-1)!;
    await post(b, '/responder', { workId: id, submit: true, answers: [0] });
    await p.reload();
    await expect(p.getByRole('combobox', { name: 'Origem da recomendação' })).toHaveCount(0);
    await post(a, '/devolver', {
      workId: id,
      studentId: me.id,
      earned: [0],
      note: 'Observe os índices.',
    });
    await p.getByRole('button', { name: 'Atualizar agora' }).click();
    await p.getByRole('combobox', { name: 'Origem da recomendação' }).selectOption(id);
    await expect(p.locator('#study-report-title')).toHaveText('Óptica na escola');
    await make(p);
    await expect(p.getByRole('heading', { name: 'Meu estudo pós-simulado.' })).toBeVisible();
    await expect(sheet(p, 'O caminho da luz').locator('.recommended h4')).toHaveText(
      'Treino de base',
    );
    await p.getByRole('link', { name: 'Voltar ao diagnóstico' }).click();
    await expect(p.locator('#study-report-title')).toHaveText('Óptica na escola');
  } finally {
    await a.close();
    await b.close();
  }
});
