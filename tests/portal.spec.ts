import { test, expect, type Page } from '@playwright/test';
import type { Campus, Role } from '../src/school/model';
const post = async (p: Page, path: string, b: Record<string, unknown>) => {
  const r = await p.request.post('/api/escola' + path, {
    data: b,
    headers: { 'X-Prisma-Escola': '1' },
  });
  expect(r.status()).toBe(200);
  return r.json();
};
const campus = async (p: Page): Promise<Campus> => (await p.request.get('/api/escola')).json();
const demo = async (p: Page, role: Role = 'docente') => {
  await post(p, '/demo', { role });
  await p.goto('/#/escola');
  await expect(p.locator('.mural-focus')).toBeVisible();
};
const change = async (p: Page, role: string) => {
  await p.getByLabel('Personagem da demonstração').selectOption(role);
  await expect(p.locator('.mural-focus')).toBeVisible();
  await expect(p.getByLabel('Personagem da demonstração')).toHaveValue(role);
};

test('mesa abre acervo por área; busca, etapa e formato selecionam filmes reais com descrição e caderno', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/');
  await page.getByRole('link', { name: /Ciências Humanas/ }).click();
  await expect(page.getByLabel('Área do acervo')).toHaveValue('humanas');
  await expect(page.locator('.resource-tile')).toHaveCount(7);
  await page.getByLabel('Etapa de ensino').selectOption('finais');
  await page.getByRole('button', { name: /^Filmes/ }).click();
  await page.getByRole('searchbox', { name: 'Buscar no acervo multimídia' }).fill('rotacao');
  const tile = page.locator('.resource-tile');
  await expect(tile).toHaveCount(1);
  await tile.click();
  await expect(page.locator('.film-room h1')).toHaveText('Uma cidade em rotação');
  await expect(page.locator('video track')).toHaveAttribute('src', '/filmes/terra.vtt');
  await page.getByText('Ler a descrição das três cenas').click();
  await expect(page.locator('.portal-film li')).toHaveCount(3);
  await page.getByRole('link', { name: 'Ler o caderno' }).click();
  await expect(page.locator('.reader h1')).toHaveText('Uma Terra em movimento');
  await page.goto('/#/acervo');
  await page.getByRole('searchbox').fill('zzzzzz');
  await expect(page.getByRole('heading', { name: 'Nenhum material nesta seleção.' })).toBeVisible();
  await page.getByRole('button', { name: 'Limpar seleção' }).click();
  await expect(tile).toHaveCount(21);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('a prioridade muda por vínculo e o calendário abre exatamente os compromissos do dia', async ({
  page,
}) => {
  await demo(page, 'estudante');
  await expect(page.locator('.mural-focus')).toContainText('PRÓXIMA ENTREGA');
  await expect(page.locator('.mural-focus')).toContainText('Qual cerca cabe na horta?');
  const days = page.getByRole('group', { name: 'Dia para consultar' });
  await expect(days.getByRole('button')).toHaveCount(7);
  await days.getByRole('button').nth(2).click();
  await page.getByRole('link', { name: 'Ver agenda do dia' }).click();
  await expect(page.getByLabel('Período da agenda')).toHaveValue('dia');
  await expect(page.locator('.work-row')).toHaveCount(1);
  await expect(page.locator('.work-row')).toContainText('Qual cerca cabe na horta?');
  await change(page, 'colega');
  await expect(page.locator('.mural-focus')).toContainText('Nenhuma entrega aberta por fazer');
  await change(page, 'docente');
  await expect(page.locator('.mural-focus')).toContainText('PRÓXIMA CORREÇÃO');
  await change(page, 'familia');
  await expect(page.locator('.mural-focus')).toContainText('ÚLTIMA DEVOLUTIVA');
  await expect(page.locator('.mural-focus')).not.toContainText('Caio');
  await change(page, 'coordenacao');
  await expect(page.locator('.mural-focus')).toContainText('GESTÃO PEDAGÓGICA');
  await page.getByRole('link', { name: 'Abrir observatório' }).click();
  await expect(page.getByRole('heading', { name: 'Apoio por estudante' })).toBeVisible();
  await page.getByRole('button', { name: 'Ver registros de Lia' }).click();
  await expect(page.getByLabel('Estudante do relatório').locator('option:checked')).toHaveText(
    'Lia',
  );
  await expect(page.locator('#activity-records')).not.toContainText('Caio');
});

test('docente adapta um modelo, ordena o roteiro e reutiliza sem levar entregas para outra turma', async ({
  page,
}) => {
  await demo(page);
  await page.getByRole('link', { name: 'Planejar', exact: true }).click();
  await page.getByRole('link', { name: 'Explorar modelos' }).click();
  await expect(page.locator('.template-card')).toHaveCount(5);
  await page
    .locator('.template-card')
    .filter({ hasText: 'Dois canteiros, uma superfície' })
    .getByRole('link', { name: 'Usar modelo' })
    .click();
  await expect(page.getByLabel('Título da publicação')).toHaveValue(
    'Dois canteiros, uma superfície',
  );
  await page.getByLabel('Título da publicação').fill('Roteiro em três estações');
  await page.getByRole('button', { name: 'Remover passo: O que a fita mede?' }).click();
  await page.getByLabel('Material da sequência').selectOption('medidas');
  await page.getByRole('button', { name: 'Adicionar passo' }).click();
  await page
    .getByRole('button', { name: 'Antecipar passo: Formas e medidas', exact: true })
    .click();
  await page.getByRole('button', { name: 'Salvar rascunho' }).click();
  await page.getByRole('link', { name: 'Editar e publicar' }).click();
  await expect(page.locator('.sequence-list li')).toHaveCount(3);
  await page.getByRole('button', { name: 'Publicar para a turma' }).click();
  await expect(page.locator('.assignment-facts')).toContainText('5 pt.');
  const original = page.url();
  await page.getByRole('link', { name: 'Reutilizar planejamento' }).click();
  await expect(page.getByLabel('Título da publicação')).toHaveValue(
    'Cópia: Roteiro em três estações',
  );
  await page.getByLabel('Turma de destino').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Salvar rascunho' }).click();
  await expect(page.locator('.assignment-facts')).toContainText('Rascunho');
  expect(page.url()).not.toBe(original);
  await change(page, 'estudante');
  await page.goto(original);
  const steps = page.getByRole('region', { name: 'Sequência de materiais' }).getByRole('link');
  await expect(steps).toHaveCount(3);
  await expect(steps.nth(0)).toHaveAttribute('href', '#/laboratorios/horta');
  await expect(steps.nth(1)).toHaveAttribute('href', /#\/aula\/formas-e-medidas\/observar/);
  await expect(steps.nth(2)).toHaveAttribute('href', /praticar$/);
  await expect(page.getByRole('link', { name: 'Reutilizar planejamento' })).toHaveCount(0);
  const s = await campus(page);
  expect(s.works.some((w) => w.title.startsWith('Cópia:'))).toBe(false);
  expect(s.attempts.some((a) => original.endsWith(a.workId))).toBe(false);
});

test('destaque do professor chega ao parágrafo da turma sem virar uma nota privada; síntese abre anotação', async ({
  page,
}) => {
  await demo(page);
  const book = '/#/aula/formas-e-medidas/compreender';
  await page.goto(book);
  await page.getByRole('button', { name: 'Destacar trecho 1' }).click();
  await page.getByLabel('Cor e finalidade').selectOption('exemplo');
  await page.getByLabel('Etiqueta opcional').fill('#contorno');
  await page.getByLabel('Comentário à turma').fill('Percorra os quatro lados com o dedo.');
  await page.getByRole('button', { name: 'Compartilhar destaque' }).click();
  await expect(page.locator('mark.ink-exemplo')).toContainText('perímetro');
  await page.goto('/#/escola');
  await change(page, 'estudante');
  await page.goto(book);
  await expect(page.locator('.margin-mark')).toContainText('Marina');
  await expect(page.locator('.margin-mark')).toContainText('#contorno');
  await expect(page.getByRole('button', { name: /Editar destaque/ })).toHaveCount(0);
  await page.getByText('Síntese do capítulo', { exact: true }).click();
  await expect(page.locator('.chapter-recap li')).toHaveCount(2);
  await page.getByRole('button', { name: 'Anotar uma dúvida sobre o resumo' }).click();
  await expect(page.getByRole('dialog').getByLabel('Caderno relacionado')).toHaveValue(
    'formas-e-medidas',
  );
  await page.keyboard.press('Escape');
  await page.goto('/#/escola');
  await change(page, 'docente');
  await page.goto(book);
  await page.getByRole('button', { name: 'Editar destaque 1' }).click();
  await page.getByRole('button', { name: 'Retirar destaque' }).click();
  await page.getByRole('button', { name: 'Confirmar retirada' }).click();
  await expect(page.locator('.margin-mark')).toHaveCount(0);
});

test('análise por questão usa somente devolutivas; pendência e resposta de outro estudante não aparecem à família', async ({
  page,
}) => {
  await demo(page);
  const s = await campus(page),
    w = s.works.find((w) => w.title === 'Qual cerca cabe na horta?')!,
    a = s.attempts.find((a) => a.workId === w.id)!;
  await page.goto('/#/escola/atividade/' + w.id);
  const panel = page.locator('.item-insights');
  await expect(panel).toContainText('Ainda não há pontuação liberada');
  await expect(panel).toContainText('1 aguardando correção');
  await post(page, '/devolver', {
    workId: w.id,
    studentId: a.studentId,
    earned: [2, 1.5],
    note: 'Compare os contornos.',
  });
  await page.reload();
  await expect(panel.locator('meter')).toHaveCount(3);
  await expect(panel).toContainText('1 devolutiva liberada');
  await expect(panel).toContainText('100%');
  await page.getByLabel('Questão para analisar').selectOption('1');
  await expect(panel).toContainText('50%');
  await expect(panel.locator('meter')).toHaveCount(0);
  await change(page, 'familia');
  await page.goto('/#/escola/atividade/' + w.id);
  await expect(page.getByRole('heading', { name: 'Devolutivas da família' })).toBeVisible();
  await expect(panel).toHaveCount(0);
  await expect(page.locator('.campus-page')).not.toContainText('Compare os contornos.');
});

test('pacote optativo reproduz filme e legenda sem rede; não guarda destaques, pessoas ou respostas escolares', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Personalizar meu perfil local' }).click();
  await page.getByRole('button', { name: 'Guardar material sem internet' }).click();
  await expect(page.getByRole('button', { name: 'Remover pacote de estudo' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const paths = await page.evaluate(async () => {
    const names = await caches.keys();
    const c = await caches.open(names.find((n) => n.startsWith('prisma-estudo-publico-'))!);
    return (await c.keys()).map((x) => new URL(x.url).pathname);
  });
  expect(paths.filter((p) => p.endsWith('.webm'))).toHaveLength(6);
  expect(paths.some((p) => p.startsWith('/api/'))).toBe(false);
  await context.setOffline(true);
  await page.goto('/#/filme/luz');
  await expect(page.locator('.film-room h1')).toHaveText('Por dentro de um prisma');
  const v = page.locator('video');
  await v.evaluate((v: HTMLVideoElement) => v.play());
  await expect.poll(() => v.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
  const result = await page.evaluate(async () => {
    const r = await fetch('/filmes/luz.webm', { headers: { Range: 'bytes=2-5' } });
    return [
      r.status,
      (await r.arrayBuffer()).byteLength,
      (await (await fetch('/filmes/luz.vtt')).text()).startsWith('WEBVTT'),
    ];
  });
  expect(result).toEqual([206, 4, true]);
});

test('a busca global leva o termo ao acervo e voltar de um filme restaura todos os filtros', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Buscar no material', exact: true }).click();
  await page.getByRole('dialog').getByRole('searchbox').fill('medidas');
  await page.getByRole('link', { name: 'Buscar também em filmes e práticas' }).click();
  const q = page.getByRole('searchbox', { name: 'Buscar no acervo multimídia' });
  await expect(q).toHaveValue('medidas');
  await page.getByLabel('Área do acervo').selectOption('matematica');
  await page.getByRole('button', { name: /^Filmes/ }).click();
  await page.getByLabel('Etapa de ensino').selectOption('iniciais');
  await expect(q).toHaveValue('medidas');
  await page.locator('.resource-tile').click();
  await expect(page.locator('video')).toBeVisible();
  await page.goBack();
  await expect(q).toHaveValue('medidas');
  await expect(page.getByRole('button', { name: /^Filmes/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByLabel('Etapa de ensino')).toHaveValue('iniciais');
  await expect(page.locator('.resource-tile')).toHaveCount(1);
});

test('rotina de pensamento recolhe três evidências distintas e chega à mesa de correção', async ({
  page,
}) => {
  await demo(page);
  const s = await campus(page);
  await page.goto('/#/escola/modelo/rotina-de-pensamento');
  await page
    .getByLabel('Turma de destino')
    .selectOption(s.classes.find((c) => c.stage === 'iniciais')!.id);
  await page.getByRole('button', { name: 'Publicar para a turma' }).click();
  await expect(page.locator('.assignment-facts')).toContainText('3 questões');
  const url = page.url();
  await change(page, 'estudante');
  await page.goto(url);
  const answers = [
    'A marca chegou à borda da parte iluminada.',
    'A bola girou, mas a fonte de luz ficou fixa.',
    'Na meia volta vi a marca na sombra. E se eu mudar o ponto inicial?',
  ];
  for (const [i, text] of answers.entries())
    await page.getByLabel('Resposta escrita da questão ' + (i + 1)).fill(text);
  await page.getByRole('button', { name: 'Entregar atividade' }).click();
  await page.getByRole('button', { name: 'Confirmar entrega' }).click();
  await expect(page.getByRole('heading', { name: 'Entrega registrada' })).toBeVisible();
  await change(page, 'docente');
  await page.goto(url);
  await page.locator('.review-dossier summary').click();
  await expect(page.locator('.review-item')).toHaveCount(3);
  for (const [i, text] of answers.entries())
    await expect(page.locator('.review-item').nth(i)).toContainText(text);
});
