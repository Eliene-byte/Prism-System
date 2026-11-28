import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
const freeze = (page: Page, day = '2026-11-27') =>
  page.clock.setFixedTime(new Date(`${day}T12:00:00`));
const choose = (page: Page, n: number) =>
  page.locator('.atlas-question .quiz-choice').nth(n).click();
async function checkpoint(page: Page, n: number) {
  await choose(page, n);
  await page.locator('.field-footer .btn').click();
}
const count = (page: Page, label: string) =>
  page
    .locator('.evidence-counter')
    .filter({ has: page.getByText(label, { exact: true }) })
    .locator('dd');

test('da sondagem à revisão: ordem por resposta, apoio persistente e retorno no dia marcado', async ({
  page,
}) => {
  await freeze(page);
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Escolher como estudar' })
    .getByRole('link', { name: 'Meu percurso', exact: true })
    .click();
  await page.getByLabel('Etapa do percurso').selectOption('iniciais');
  await page.getByRole('button', { name: 'Começar sondagem' }).click();
  await expect(page.getByRole('button', { name: 'Registrar e continuar' })).toBeDisabled();
  await checkpoint(page, 1);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pergunta 2 de 3' })).toBeVisible();
  await checkpoint(page, 3);
  await checkpoint(page, 0);
  await expect(page.locator('#atlas-folio-title')).toHaveText('Medir o contorno');
  await expect(page.locator('.atlas-intro p')).toContainText('Ainda não sei');
  await page.getByRole('link', { name: 'Estudar esta ideia', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'A ideia em poucas linhas' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'A horta em malha' })).toHaveAttribute(
    'href',
    '#/laboratorios/horta',
  );
  await page.getByRole('link', { name: 'Aplicar o que estudei' }).click();
  await choose(page, 0);
  await page.getByRole('button', { name: 'Conferir resposta' }).click();
  await expect(page.getByRole('status')).toContainText('Tente outro caminho');
  await page.reload();
  await expect(page.getByRole('radio').first()).toBeDisabled();
  await choose(page, 1);
  await page.getByRole('button', { name: 'Conferir resposta' }).click();
  await expect(page.locator('.result-facts')).toContainText('Resolução com apoio');
  await expect(page.locator('.result-facts')).toContainText(/28.*nov/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Prática registrada.' })).toBeVisible();
  await page.getByRole('link', { name: 'Ver meu roteiro' }).click();
  await expect(page.locator('.stop-list li').last()).toContainText('Revisão agendada');
  await freeze(page, '2026-11-28');
  await page.reload();
  await expect(page.locator('#atlas-folio-title')).toHaveText('Medir o contorno');
  await page.getByRole('link', { name: 'Fazer revisão', exact: true }).click();
  await expect(page.locator('legend')).toContainText('abertura');
  await choose(page, 0);
  await page.getByRole('button', { name: 'Conferir resposta' }).click();
  await expect(page.locator('.result-facts')).toContainText('Primeira tentativa, sem pista');
  await expect(page.locator('.result-facts')).toContainText(/1.*dez/);
  await page.getByRole('link', { name: 'Painel do educador', exact: true }).click();
  await expect(count(page, 'Cadernos concluídos')).toHaveText('0');
  await expect(count(page, 'Resoluções sem pista')).toHaveText('1');
  await expect(count(page, 'Resoluções com apoio')).toHaveText('1');
  await page
    .locator('.evidence-detail')
    .filter({ hasText: 'Medir o contorno' })
    .locator('summary')
    .click();
  await expect(page.locator('.evidence-detail[open]')).toContainText(
    'Contorne um retângulo com barbante',
  );
  await expect(page.locator('.evidence-rounds li')).toHaveCount(2);
});

test('a primeira pista acompanha a prática mesmo ao sair, trocar de etapa e voltar', async ({
  page,
}) => {
  await freeze(page);
  await page.goto('/#/percurso?etapa=medio');
  await page.getByRole('button', { name: 'Começar sondagem' }).click();
  await checkpoint(page, 0);
  await checkpoint(page, 1);
  await checkpoint(page, 2);
  await page.getByRole('link', { name: 'Abrir prática', exact: true }).click();
  await page.getByRole('button', { name: 'Pedir uma pista' }).click();
  await expect(page.getByRole('status')).toContainText('Uma pista.');
  await page.getByRole('link', { name: 'Voltar ao percurso' }).click();
  await page.getByLabel('Etapa do percurso').selectOption('infantil');
  await page.getByRole('button', { name: 'Começar sondagem' }).click();
  await expect(page.locator('.question-topic')).toContainText('Com a mediação de um adulto');
  await checkpoint(page, 3);
  await page.getByRole('link', { name: 'Voltar ao percurso' }).click();
  await page.getByLabel('Etapa do percurso').selectOption('medio');
  await page.getByRole('link', { name: 'Continuar prática', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Uma pista.');
  await choose(page, 2);
  await page.getByRole('button', { name: 'Conferir resposta' }).click();
  await expect(page.locator('.result-facts')).toContainText('Resolução com apoio');
  await page.goto('/#/percurso/sondagem?etapa=infantil');
  await expect(page.getByRole('heading', { name: 'Pergunta 2 de 3' })).toBeVisible();
});

test('as bancadas conferem montagens, conservam os resultados e exportam apenas a etapa escolhida', async ({
  page,
}) => {
  await freeze(page);
  await page.goto('/#/aula/formas-e-medidas/compreender');
  await page.getByRole('link', { name: /LABORATÓRIO INTERATIVO A horta em malha/ }).click();
  await page.getByRole('button', { name: 'Conferir montagem' }).click();
  await expect(page.getByRole('status')).toContainText('ainda não atende');
  await page.getByRole('button', { name: 'Aumentar: Comprimento' }).click();
  await page.getByRole('slider', { name: 'Largura' }).press('ArrowRight');
  await expect(page.locator('.instruments-readings')).toContainText('12 m²');
  await expect(page.locator('.instruments-readings')).toContainText('14 m');
  await page.getByRole('button', { name: 'Conferir montagem' }).click();
  await expect(page.getByRole('status')).toContainText('Montagem correta');
  await page.getByRole('button', { name: /Investigação 02/ }).click();
  await expect(page.getByRole('heading', { name: 'Mesma área, outro contorno' })).toBeVisible();
  await page.getByRole('link', { name: 'Todos os laboratórios' }).click();
  await page.getByRole('link', { name: 'Abrir bancada: Um planeta em rotação' }).click();
  const giro = page.getByRole('slider', { name: 'Giro a partir do meio-dia' });
  for (let i = 0; i < 12; i++) await giro.press('ArrowRight');
  await expect(page.locator('.instruments-readings')).toContainText('00:00');
  await expect(page.locator('.instruments-readings')).toContainText('Noite');
  await page.getByRole('button', { name: 'Conferir montagem' }).click();
  await expect(page.getByRole('status')).toContainText('Montagem correta');
  await page.goto('/#/educador');
  await expect(page.locator('.experiment-ledger li')).toHaveCount(2);
  await expect(count(page, 'Resoluções sem pista')).toHaveText('0');
  await page.getByRole('combobox', { name: 'Etapa de ensino' }).selectOption('iniciais');
  await expect(page.locator('.experiment-ledger li')).toHaveCount(1);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar ficha CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('sistema-prisma-ficha-2026-11-27.csv');
  const csv = await readFile((await download.path())!, 'utf8');
  expect(csv).toContain('Montagem conferida');
  expect(csv).toContain('4 m × 3 m');
  expect(csv).not.toContain('Fundamental II');
  await page.getByRole('link', { name: 'Uma cerca de 14 metros' }).click();
  await page.reload();
  await expect(page.locator('.lab-receipt')).toContainText('4 m × 3 m');
  await expect(page.getByRole('slider', { name: 'Comprimento' })).toHaveValue('4');
});

test('caderno concluído não implica acerto sem pista: primeira resposta, tentativas e legado ficam separados', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(() =>
    localStorage.setItem(
      'sistema-prisma:leituras:v1',
      JSON.stringify({ progress: { 'mundo-das-folhas': { page: 2, done: true } } }),
    ),
  );
  await page.reload();
  await page.goto('/#/aula/caminho-da-luz/praticar');
  await page.locator('.quiz-choice').nth(0).click();
  await page.getByRole('button', { name: 'Verificar resposta' }).click();
  await page.reload();
  await page.locator('.quiz-choice').nth(1).click();
  await page.getByRole('button', { name: 'Verificar resposta' }).click();
  await page.getByRole('button', { name: 'Concluir atividade' }).click();
  await page.goto('/#/aula/terra-em-movimento/praticar');
  await page.locator('.quiz-choice').nth(0).click();
  await page.getByRole('button', { name: 'Verificar resposta' }).click();
  await page.goto('/#/educador');
  await expect(count(page, 'Cadernos concluídos')).toHaveText('2');
  await expect(count(page, 'Resoluções sem pista')).toHaveText('1');
  await expect(count(page, 'Resoluções com apoio')).toHaveText('1');
  const old = page.getByRole('row', { name: /O mundo das folhas/ });
  await expect(old).toContainText('Conclusão sem tentativas registradas');
  await page.goto('/#/aula/mundo-das-folhas/praticar');
  await page.locator('.quiz-choice').nth(2).click();
  await page.getByRole('button', { name: 'Verificar resposta' }).click();
  await page.goto('/#/educador');
  await expect(count(page, 'Resoluções sem pista')).toHaveText('1');
  await page.getByRole('combobox', { name: 'Etapa de ensino' }).selectOption('medio');
  await expect(count(page, 'Cadernos concluídos')).toHaveText('1');
  await expect(count(page, 'Resoluções sem pista')).toHaveText('0');
});

test('o atlas funciona a 320 px e sem armazenamento persistente', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Sem espaço', 'QuotaExceededError');
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir menu do estudante' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Meu percurso', exact: true }).click();
  await page.getByRole('button', { name: 'Começar sondagem' }).click();
  await checkpoint(page, 3);
  await checkpoint(page, 0);
  await checkpoint(page, 2);
  await expect(page.locator('#atlas-folio-title')).toHaveText('Explicar o dia e a noite');
  await expect(page.locator('.workspace-footer')).toContainText('Registros apenas nesta sessão');
  await page.getByRole('link', { name: 'Estudar esta ideia', exact: true }).click();
  await expect(page.locator('.focused-lesson p').first()).toHaveCSS(
    'font-family',
    /^"Atkinson Hyperlegible Next",/,
  );
  await page.getByRole('link', { name: 'Aplicar o que estudei' }).click();
  for (const fragment of [
    null,
    'laboratorios',
    'laboratorios/rotacao',
    'laboratorios/horta',
    'educador',
    'percurso?etapa=infantil',
    'percurso?etapa=finais',
  ]) {
    if (fragment) await page.goto('/#/' + fragment);
    await expect(page.locator('main h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});
