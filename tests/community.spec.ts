import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
const post = async (c: BrowserContext, path: string, data: Record<string, unknown>) => {
  const r = await c.request.post('/api/escola' + path, {
    data,
    headers: { 'X-Prisma-Escola': '1' },
  });
  expect(r.status()).toBe(200);
  return r.json();
};
const contact = async (p: Page, name: string) => {
  await p
    .locator('.mail-contact')
    .filter({ has: p.locator('b', { hasText: new RegExp('^' + name + '$') }) })
    .click();
  await expect(p.locator('.thread-heading h2')).toHaveText(name);
};
const send = async (p: Page, to: string, text: string) => {
  await p.getByRole('textbox', { name: to, exact: true }).fill(text);
  await p.getByRole('button', { name: 'Enviar mensagem', exact: true }).click();
  await expect(p.locator('.talk-message.own p').filter({ hasText: text })).toBeVisible();
};
const pass = () => randomBytes(16).toString('hex');

test('um plano editável, reservas, conclusão, retorno ao livro e nova tentativa no mesmo acesso', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Meu plano de estudos/ }).click();
  await page.getByRole('button', { name: 'Experimentar como estudante' }).click();
  await expect(page.locator('.rhythm-next')).toContainText('Qual cerca cabe na horta?');
  await page.locator('.rhythm-explainer summary').click();
  // On Mondays, the two example lists from the previous Monday also fall inside the rolling seven due-days.
  const { today } = await (await page.request.get('/api/escola')).json();
  const isMonday = new Date(today + 'T12:00:00Z').getUTCDay() === 1;
  await expect(page.locator('.week-evidence')).toContainText(
    isMonday ? '2 de 3 atividades entregues' : '1 de 1 atividade entregue',
  );
  await expect(page.locator('.week-evidence')).toContainText(
    isMonday ? '10 de 10 pontos' : '5 de 5 pontos',
  );
  await page.getByRole('button', { name: 'Ajustar meu ritmo' }).click();
  await page.getByRole('combobox', { name: 'Meu objetivo', exact: true }).selectOption('retomar');
  await page.getByLabel('Como prefiro estudar').selectOption('ler');
  await page.getByLabel('Ciências', { exact: true }).check();
  for (const field of await page.locator('.budget-days select').all())
    await field.selectOption('30');
  await page.getByRole('button', { name: 'Salvar ajustes' }).click();
  await expect(page.locator('.rhythm-cover p')).toContainText('Reforçar as bases');
  await page.getByRole('button', { name: 'Reservar um bloco meu' }).click();
  await page.getByLabel('Nome do meu bloco').fill('Investigar as folhas do pátio');
  await page.getByLabel('Material da reserva').selectOption('folhas');
  await page.getByLabel('Duração da reserva').selectOption('15');
  await page.getByRole('button', { name: 'Guardar reserva' }).click();
  const own = page.locator('.rhythm-block').filter({ hasText: 'Investigar as folhas do pátio' });
  await own.getByRole('link', { name: 'Abrir material' }).click();
  await expect(page.locator('.reader h1')).toHaveText('O mundo das folhas');
  await page.getByRole('link', { name: 'Perguntar a um professor' }).click();
  await expect(page.getByLabel('Escrever para Marina')).toHaveValue(
    /Tenho uma dúvida sobre “Caderno · O mundo das folhas”/,
  );
  await page.getByRole('link', { name: 'Meu plano', exact: true }).click();
  await own.getByRole('button', { name: 'Concluir bloco' }).click();
  await expect(own).toContainText('Concluído');
  await page.reload();
  await expect(own).toContainText('Concluído');
  await own.getByRole('button', { name: 'Desfazer registro' }).click();
  await own.getByRole('button', { name: 'Preciso retomar' }).click();
  await expect(own.locator('.block-feedback')).toContainText('Nova tentativa reservada');
  const { rhythm } = await (await page.request.get('/api/escola')).json();
  expect(rhythm.plan.tasks.filter((t: { kind: string }) => t.kind === 'retomada')).toHaveLength(1);
  await page.locator('.rhythm-days button').nth(1).click();
  await expect(page.locator('.rhythm-block.block-retomada')).toContainText(
    'Investigar as folhas do pátio',
  );
  await page.getByLabel('Personagem da demonstração').selectOption('colega');
  await expect(page.locator('.campus-session')).toContainText('Estudante · Caio');
  await page.getByRole('link', { name: 'Abrir meu plano', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Montar meu plano' })).toBeVisible();
  await page.getByRole('button', { name: 'Montar meu plano' }).click();
  await expect(page.locator('.rhythm-board')).toBeVisible();
  await expect(page.locator('.rhythm-block.block-entrega')).toHaveCount(0);
  await expect(page.locator('.rhythm-cover p')).not.toContainText('Reforçar as bases');
});

test('três sessões reais: perguntar a partir da tarefa, responder entre colegas e receber recado com a publicação certa', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(65000);
  const contexts = await Promise.all(
      Array.from({ length: 4 }, () => browser.newContext({ baseURL })),
    ),
    [coord, student, peer, teacher] = contexts;
  try {
    await post(coord, '/cadastrar', {
      name: 'Rosa',
      school: 'Escola da correspondência',
      handle: 'rosa',
      password: pass(),
    });
    const { id: cid } = await post(coord, '/turma', { name: 'Sala Ipê', stage: 'iniciais' });
    for (const [c, name, role] of [
      [student, 'Lia', 'estudante'],
      [peer, 'Caio', 'estudante'],
      [teacher, 'Marina', 'docente'],
    ] as const) {
      const { invite } = await post(coord, '/convite', { role, target: cid });
      await post(c, '/aceitar', { invite, name, handle: name.toLowerCase(), password: pass() });
    }
    const { today } = await (await teacher.request.get('/api/escola')).json();
    const { id: wid } = await post(teacher, '/planejar', {
      classId: cid,
      kind: 'tarefa',
      title: 'Caderno de observação',
      plan: 'Compare a superfície.',
      resource: 'horta',
      opens: today,
      due: today,
      publish: true,
      items: [{ id: 'p1', points: 2 }],
    });
    const [a, b, m] = await Promise.all([student.newPage(), peer.newPage(), teacher.newPage()]);
    await a.goto('/#/escola/atividade/' + wid);
    await a.getByRole('link', { name: 'Perguntar a um professor' }).click();
    await expect(a.getByLabel('Escrever para Marina')).toHaveValue(
      /Tenho uma dúvida sobre “Caderno de observação”/,
    );
    await expect(a.locator('.talk-message')).toHaveCount(0);
    await m.goto('/#/escola/conversas');
    await contact(m, 'Lia');
    await expect(m.locator('.thread-empty')).toContainText('primeira palavra');
    await send(a, 'Escrever para Marina', 'Como posso comparar os comprimentos?');
    await expect(m.locator('.talk-message:not(.own) p')).toHaveText(
      'Como posso comparar os comprimentos?',
      { timeout: 12000 },
    );
    await send(m, 'Escrever para Lia', 'Comece medindo os quatro lados.');
    await expect(a.locator('.talk-message:not(.own) p')).toHaveText(
      'Comece medindo os quatro lados.',
      { timeout: 12000 },
    );
    await b.goto('/#/escola/conversas');
    await contact(b, 'Lia');
    await contact(a, 'Caio');
    await send(a, 'Escrever para Caio', 'Vamos comparar nossos croquis?');
    await expect(b.locator('.talk-message p')).toHaveText('Vamos comparar nossos croquis?', {
      timeout: 12000,
    });
    await send(b, 'Escrever para Lia', 'Sim, vamos desenhar juntos.');
    await expect(a.locator('.talk-message:not(.own) p')).toHaveText('Sim, vamos desenhar juntos.', {
      timeout: 12000,
    });
    await b.reload();
    await expect(b.locator('.talk-message')).toHaveCount(2);
    await expect(b.locator('.thread-history')).not.toContainText('quatro lados');
    await contact(m, 'Sala Ipê');
    await m.getByLabel('Incluir publicação da sala').selectOption(wid);
    await send(m, 'Escrever para a turma', 'Aqui está a proposta de hoje.');
    await contact(a, 'Sala Ipê');
    await a.locator('.talk-material').filter({ hasText: 'Caderno de observação' }).click();
    await expect(a.locator('.assignment-intro')).toContainText('Compare a superfície.');
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});

test('convivência na demonstração: sinalização, ocultação, política da escola e salas estreitas', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 808 });
  await page.goto('/#/escola/conversas');
  await page.getByRole('button', { name: 'Experimentar como estudante' }).click();
  await contact(page, 'Caio');
  await page
    .locator('.talk-message')
    .getByRole('button', { name: /Sinalizar/ })
    .click();
  await page.getByLabel('Motivo da sinalização').selectOption('outro');
  await page.getByRole('button', { name: 'Encaminhar sinalização' }).click();
  await expect(page.getByText('Enviada para análise', { exact: true })).toBeVisible();
  await page.getByLabel('Personagem da demonstração').selectOption('coordenacao');
  await page.getByRole('link', { name: 'Convivência', exact: true }).click();
  await expect(page.locator('.care-inbox article')).toContainText(
    'Lia sinalizou uma mensagem de Caio',
  );
  await page.getByRole('button', { name: 'Ocultar mensagem' }).click();
  await expect(page.locator('.care-inbox')).toContainText('Não há sinalizações pendentes');
  await page.getByRole('button', { name: 'Pausar diretas entre colegas' }).click();
  await expect(page.getByRole('button', { name: 'Permitir diretas entre colegas' })).toBeVisible();
  await page.getByLabel('Personagem da demonstração').selectOption('estudante');
  await page.locator('.campus-tabs a').filter({ hasText: 'Conversas' }).click();
  await contact(page, 'Caio');
  await expect(page.locator('.thread-history')).toContainText('Mensagem ocultada');
  await expect(page.locator('.thread-paused')).toContainText('A escola pausou');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await contact(page, 'Marina');
  await expect(page.getByLabel('Escrever para Marina')).toBeEnabled();
  await page.getByRole('link', { name: 'Meu plano', exact: true }).click();
  await page.getByRole('button', { name: 'Ajustar meu ritmo' }).click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
});

test('a projeção docente abre sem respostas e sem dados de estudante; mostrar comentário e trocar questão não revela entregas', async ({
  page,
}) => {
  await page.goto('/#/escola');
  await page.getByRole('button', { name: 'Explorar escola de exemplo' }).click();
  await page.locator('.work-row').filter({ hasText: 'Qual cerca cabe na horta?' }).click();
  await page.getByRole('link', { name: 'Projetar para a turma' }).click();
  await expect(page.locator('.project-slide h2')).toHaveText(/O jardim da escola mede/);
  await expect(page.locator('.project-answer')).toHaveCount(0);
  await expect(page.locator('.project-slide aside')).toHaveCount(0);
  await page.getByRole('button', { name: 'Mostrar resposta' }).click();
  await expect(page.locator('.project-answer')).toContainText('20 m.');
  await page.getByRole('button', { name: 'Mostrar comentário' }).click();
  await expect(page.locator('.project-slide aside')).toBeVisible();
  await page.getByRole('button', { name: 'Próxima' }).click();
  await expect(page.locator('.project-slide h2')).toHaveText(/Um jardim de 2 m/);
  await expect(page.locator('.project-slide aside')).toHaveCount(0);
  await expect(page.locator('.class-projection')).not.toContainText('Caio');
  await page.getByRole('link', { name: 'Sair da projeção' }).click();
  await expect(page.locator('.assignment-intro')).toBeVisible();
});
