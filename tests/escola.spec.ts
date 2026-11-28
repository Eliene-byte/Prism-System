import { test, expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
const demo = async (p: Page) => {
  await p.goto('/#/escola');
  await p.getByRole('button', { name: 'Explorar escola de exemplo' }).click();
  await expect(p.getByRole('heading', { name: 'Sala do professor.' })).toBeVisible();
};
const persona = async (p: Page, role: string) => {
  await p.getByRole('combobox', { name: 'Personagem da demonstração' }).selectOption(role);
  await expect(
    p.getByRole('heading', {
      name: (
        {
          docente: 'Sala do professor.',
          estudante: 'Minha sala de aula.',
          familia: 'Caderneta da família.',
          coordenacao: 'Caderneta da coordenação.',
        } as Record<string, string>
      )[role],
    }),
  ).toBeVisible();
};
async function findWork(p: Page, title: string) {
  await p
    .getByRole('navigation', { name: 'Salas da escola' })
    .getByRole('link', { name: 'Agenda', exact: true })
    .click();
  await p.getByLabel('Período da agenda').selectOption('tudo');
  await p.locator('.work-row').filter({ hasText: title }).click();
  await expect(p.getByRole('heading', { name: title + '.', exact: true })).toBeVisible();
}

test('docente cria questão e prova com pesos; estudante entrega, docente devolve e família recebe o resultado', async ({
  page,
}) => {
  await demo(page);
  await page.getByRole('link', { name: 'Questões', exact: true }).click();
  await page.getByLabel('Buscar no banco').fill('EF05MA20');
  await expect(page.locator('.bank-detail')).toHaveCount(1);
  await page.getByRole('link', { name: 'Criar questão' }).click();
  await page.getByLabel('Tipo de resposta').selectOption('aberta');
  await page.getByLabel('Disciplina', { exact: true }).fill('Matemática');
  await page.getByLabel('Habilidade observada').fill('Explicar um registro');
  await page
    .getByLabel('Enunciado', { exact: true })
    .fill('Justifique a medida da borda do seu jardim.');
  await page
    .getByLabel('Critério de correção ou explicação')
    .fill('Somar os lados e indicar a unidade.');
  await page.getByRole('button', { name: 'Guardar questão' }).click();
  await expect(page.getByRole('heading', { name: 'Banco de questões.' })).toBeVisible();
  await page.getByRole('link', { name: 'Planejar', exact: true }).click();
  await page.getByLabel('Formato').selectOption('prova');
  await page.getByLabel('Título da publicação').fill('O jardim da turma');
  await page
    .getByLabel('Orientações para a turma')
    .fill('Observe o jardim e diferencie área de contorno.');
  await page.getByLabel('Material de apoio').selectOption('horta');
  for (const [prompt, points] of [
    ['O jardim da escola mede', '2'],
    ['Justifique a medida', '3'],
  ]) {
    const row = page.locator('.pick-row').filter({ hasText: prompt });
    await row.getByRole('checkbox').check();
    await row.getByLabel('Pontos', { exact: true }).fill(points);
  }
  await page.getByRole('button', { name: 'Salvar rascunho' }).click();
  await expect(page.getByRole('link', { name: 'Editar e publicar' })).toBeVisible();
  await page.getByRole('link', { name: 'Editar e publicar' }).click();
  await page.getByRole('button', { name: 'Publicar para a turma' }).click();
  await expect(page.locator('.assignment-facts')).toContainText('5 pt.');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print-sheet')).toBeVisible();
  await expect(page.locator('.print-sheet article')).toHaveCount(2);
  await expect(page.locator('.campus-box').first()).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await persona(page, 'estudante');
  await findWork(page, 'O jardim da turma');
  await page.getByRole('radio').nth(1).check();
  await page
    .getByLabel('Resposta escrita da questão 2')
    .fill('Somei os quatro lados e medi em metros.');
  await page.getByRole('button', { name: 'Salvar minhas respostas' }).click();
  await expect(page.getByText(/Rascunho salvo na escola/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio').nth(1)).toBeChecked();
  await expect(page.getByLabel('Resposta escrita da questão 2')).toHaveValue(/quatro lados/);
  await page.getByRole('button', { name: 'Entregar atividade' }).click();
  await page.getByRole('button', { name: 'Confirmar entrega' }).click();
  await expect(page.getByRole('heading', { name: 'Entrega registrada' })).toBeVisible();
  await persona(page, 'docente');
  await findWork(page, 'O jardim da turma');
  await page.locator('.review-dossier summary').filter({ hasText: 'Lia' }).click();
  await page.getByLabel('Pontos da questão 2 (até 3)').fill('2.5');
  await page
    .getByLabel('Comentário da questão 2 (opcional)')
    .fill('Indique a unidade no segundo lado.');
  await page
    .getByLabel('Comentário ao estudante e à família')
    .fill('Mostre as quatro medidas no desenho.');
  await page.getByRole('button', { name: 'Liberar devolutiva' }).click();
  await expect(page.locator('.released-note')).toContainText('4,5 / 5');
  await persona(page, 'familia');
  await page.getByRole('link', { name: 'Ver relatório da família' }).click();
  await page.getByLabel('Período do relatório').selectOption('tudo');
  await expect(page.locator('.record-line').filter({ hasText: 'O jardim da turma' })).toContainText(
    'Mostre as quatro medidas',
  );
  await expect(page.locator('main')).not.toContainText('Indique a unidade no segundo lado.');
  await expect(page.getByRole('link', { name: 'Planejar', exact: true })).toHaveCount(0);
  const d = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar relatório CSV' }).click();
  const csv = await readFile((await (await d).path())!, 'utf8');
  expect(csv).toContain('Mostre as quatro medidas');
  expect(csv).not.toContain('Caio');
  await persona(page, 'estudante');
  await expect(
    page.locator('.week-study-stop').filter({ hasText: 'Explicar um registro' }),
  ).toContainText('menor proporção de pontos');
  await findWork(page, 'O jardim da turma');
  await expect(page.locator('.response-copy .item-note')).toContainText(
    'Indique a unidade no segundo lado.',
  );
});

test('cadastro e convite conectam uma turma a uma conta em outro navegador', async ({
  page,
  browser,
  baseURL,
}) => {
  const pass = randomBytes(14).toString('hex');
  await page.goto('/#/escola/cadastrar');
  await page.getByLabel('Nome da escola').fill('Escola do teste');
  await page.getByLabel('Nome de exibição').fill('Rui');
  await page.getByLabel('Usuário', { exact: true }).fill('coord');
  await page.getByLabel('Senha', { exact: true }).fill(pass);
  await page.getByRole('button', { name: 'Criar escola e entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Caderneta da coordenação.' })).toBeVisible();
  await page.getByRole('link', { name: 'Secretaria', exact: true }).click();
  await page.getByLabel('Nome da turma').fill('Turma do pátio');
  await page.getByRole('button', { name: 'Criar turma' }).click();
  await expect(page.locator('.bank-detail summary')).toContainText('Turma do pátio');
  await page.getByLabel('Função do convite').selectOption('estudante');
  await page.getByLabel('Turma do convite').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Gerar convite' }).click();
  const invite = await page.getByLabel('Código de convite gerado').inputValue();
  const ctx = await browser.newContext({ baseURL });
  try {
    const student = await ctx.newPage();
    await student.goto('/#/escola/aceitar');
    await student.getByLabel('Código do convite').fill(invite);
    await student.getByLabel('Nome de exibição').fill('Bia');
    await student.getByLabel('Usuário', { exact: true }).fill('bia');
    await student.getByLabel('Senha', { exact: true }).fill(randomBytes(14).toString('hex'));
    await student.getByRole('button', { name: 'Ativar meu acesso' }).click();
    await expect(student.getByRole('heading', { name: 'Minha sala de aula.' })).toBeVisible();
    await page.getByRole('link', { name: 'Planejar', exact: true }).click();
    await page.getByLabel('Formato').selectOption('aula');
    await page.getByLabel('Título da publicação').fill('Observação do pátio');
    await page
      .getByLabel('Objetivo e roteiro da aula')
      .fill('Desenhe uma folha e descreva a borda.');
    await page.getByRole('button', { name: 'Publicar para a turma' }).click();
    await expect(page.locator('.assignment-facts')).toContainText('Aberta');
    await student.getByRole('button', { name: 'Atualizar agora' }).click();
    await findWork(student, 'Observação do pátio');
    await expect(student.locator('.assignment-intro')).toContainText('Desenhe uma folha');
    await expect(student.getByRole('button', { name: 'Entregar atividade' })).toHaveCount(0);
  } finally {
    await ctx.close();
  }
});

test('as notas pessoais ficam separadas por conta e as salas cabem em 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await demo(page);
  await page.goto('/#/anotacoes');
  await page.getByRole('button', { name: 'Nova anotação' }).click();
  await page.getByLabel('Título', { exact: true }).fill('Planejamento privado');
  await page.getByLabel('Minha anotação', { exact: true }).fill('Meu lembrete local.');
  await page.getByRole('button', { name: 'Salvar anotação' }).click();
  await expect(page.locator('.written-note')).toHaveCount(1);
  await page.goto('/#/escola');
  await persona(page, 'estudante');
  await page.goto('/#/anotacoes');
  await expect(page.locator('.written-note')).toHaveCount(0);
  await page.goto('/#/escola');
  await persona(page, 'coordenacao');
  for (const part of [
    '',
    'planejar',
    'agenda',
    'banco',
    'banco/criar',
    'secretaria',
    'relatorios',
  ]) {
    await page.goto('/#/escola/' + part);
    await expect(page.locator('.campus-title h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});

test('o pacote público abre um caderno sem internet e não guarda respostas da API escolar', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Personalizar meu perfil local' }).click();
  await page.getByRole('button', { name: 'Guardar material sem internet' }).click();
  await expect(page.getByRole('button', { name: 'Remover pacote de estudo' })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar janela' }).click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mesa de estudos.' })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mesa de estudos.' })).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator('[data-disc-angle] use')
        .evaluate((el) => (el as SVGGraphicsElement).getBBox().width),
    )
    .toBeGreaterThan(200);
  await page.getByRole('slider', { name: 'Girar a Terra' }).press('End');
  await expect(page.locator('.plate-observation')).toContainText('360°');
  await page.getByRole('link', { name: 'Estudar agora', exact: true }).click();
  await expect(page.locator('.reader h1')).toHaveText('Uma Terra em movimento');
  // Find and open the new photographic activity without the school or the IA provider.
  await page.getByRole('button', { name: 'Buscar no material' }).click();
  await page.getByRole('searchbox').fill('pixel');
  await page.getByRole('link', { name: /O que cabe em um pixel/ }).click();
  await expect(page.locator('.pixel-signal')).toHaveText('Na lupa: RGB (186, 48, 18).');
  await page.getByRole('button', { name: 'A gata' }).click();
  await expect(page.locator('.pixel-signal')).toHaveText('Na lupa: RGB (5, 7, 4).');
  const cached = await page.evaluate(async () => {
    const names = (await caches.keys()).filter((k) => k.startsWith('prisma-estudo-publico-'));
    return (
      await Promise.all(
        names.map(async (k) =>
          (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname),
        ),
      )
    ).flat();
  });
  expect(cached).toContain('/');
  expect(cached).toEqual(
    expect.arrayContaining([
      '/images/disco-polar.svg',
      '/images/prisma-foto-coffee.webp',
      '/images/prisma-foto-chelsea.webp',
    ]),
  );
  expect(cached.some((p) => p.startsWith('/api/'))).toBe(false);
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Personalizar meu perfil local' }).click();
  await page.getByRole('button', { name: 'Remover pacote de estudo' }).click();
  await expect(page.getByRole('button', { name: 'Guardar material sem internet' })).toBeVisible();
});
