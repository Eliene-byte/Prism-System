import { test, expect, type Page } from '@playwright/test';
import { emptyAtlas } from '../src/learning/engine';
import { summarize } from '../src/trail/evidence';
import { localBlocks, makePlan, restorePlan, sessions, validateBlocks } from '../src/trail/plan';
import { skills } from '../src/learning/curriculum';
import { stages } from '../src/content';
const origin = 'https://oai.aihorde.net/v1';
const card = {
  id: 'modelo-de-ensaio',
  owned_by: 'aihorde',
  x_horde: { workers: 2, queued: 0 },
  context_length: 8192,
  top_provider: { max_completion_tokens: 512 },
  supported_parameters: ['temperature', 'max_tokens'],
};
const authorize = async (p: Page) => {
  await p.getByRole('button', { name: /Preparar (nova )?trilha com IA/ }).click();
  await p.getByRole('button', { name: 'Autorizar e gerar' }).click();
};
const add = async (p: Page, title: string) => {
  await p.getByLabel('O que vou fazer?').fill(title);
  await p.getByRole('button', { name: 'Adicionar tarefa' }).click();
};

test('em todas as etapas: três habilidades distintas, visita e revisão espaçadas, materiais internos e restauração estrita', () => {
  const e = summarize({}, emptyAtlas(), '2026-11-27', null);
  for (const { id: stage } of stages) {
    const settings = { stage, goal: 'aplicar' as const, minutes: 10, interval: 3 };
    const blocks = localBlocks(settings, e);
    const plan = makePlan(settings, e, blocks, '2026-11-27');
    expect(restorePlan(plan)).toEqual(plan);
    const legacy = { ...plan, aiMode: undefined, model: card.id, origin: 'horde' };
    expect(restorePlan(legacy)).toEqual({ ...plan, origin: 'horde', aiMode: 'auto' });
    expect(restorePlan({ ...legacy, aiMode: '???' })).toBeNull();
    expect(restorePlan({ ...legacy, origin: 'local', model: '' })).toEqual(plan);
    const ss = sessions(plan);
    expect(ss).toHaveLength(6);
    expect(ss.at(-1)?.date).toBe('2026-12-12');
    expect(ss.every((s) => s.minutes === 10 && s.action && s.check)).toBeTruthy();
    expect(restorePlan({ ...plan, blocks: [blocks[0], blocks[0], blocks[0]] })).toBeNull();
    expect(() =>
      validateBlocks(
        blocks.map((b) => ({ ...b, entrada: 'https://fora.invalid' })),
        stage,
      ),
    ).toThrow();
  }
});

test('geração autorizada usa os indícios das várias fontes, sem dados pessoais, e obedece à ordem da IA', async ({
  page,
}) => {
  await page.request.post('/api/escola/demo', {
    data: { role: 'estudante' },
    headers: { 'X-Prisma-Escola': '1' },
  });
  const { me } = await (await page.request.get('/api/escola/sessao')).json();
  const state = emptyAtlas();
  state.bookChecks['formas-e-medidas'] = { tries: [1], day: '2026-11-27' };
  state.labRecords['outra-cerca'] = { day: '2026-11-27', a: 2, b: 6 };
  state.journeys.iniciais = {
    started: '2026-11-22',
    answers: Object.fromEntries(
      skills.filter((s) => s.stage === 'iniciais').map((s) => [s.id, -1]),
    ),
    rounds: {
      'medir-contorno': [
        {
          item: 1,
          started: '2026-11-23',
          finished: '2026-11-23',
          hint: true,
          tries: [skills.find((s) => s.id === 'medir-contorno')!.items[1].correct],
        },
      ],
    },
  };
  await page.addInitScript(
    ({ id, state }) => {
      localStorage.setItem(
        'sistema-prisma:leituras:v1:' + id,
        JSON.stringify({
          profile: { name: 'Nome sigiloso' },
          progress: { 'formas-e-medidas': { page: 1, done: false } },
          notes: [{ id: 'pessoal', title: 'Privado', body: 'Texto que não pode sair', updated: 1 }],
        }),
      );
      localStorage.setItem('sistema-prisma:atlas:v1:' + id, JSON.stringify(state));
    },
    { id: me.id, state },
  );
  let catalogue = 0,
    sent = 0;
  const blocks = [
    { habilidade: 'comparar-superficies', entrada: 'laboratorio', revisao: 'transferir' },
    { habilidade: 'medir-contorno', entrada: 'leitura', revisao: 'recordar' },
    { habilidade: 'observar-folhas', entrada: 'pratica', revisao: 'recordar' },
  ];
  await page.route(origin + '/models', async (r) => {
    catalogue++;
    await r.fulfill({ json: { data: [{ ...card, id: 'fora', owned_by: 'outro' }, card] } });
  });
  await page.route(origin + '/chat/completions', async (r) => {
    sent++;
    const q = r.request();
    const headers = await q.allHeaders();
    expect(headers.authorization).toBeUndefined();
    expect(headers.cookie).toBeUndefined();
    expect(headers.referer).toBeUndefined();
    const b = q.postDataJSON();
    expect(b.model).toBe(card.id);
    expect(b.max_tokens).toBeLessThanOrEqual(512);
    const p = JSON.parse(b.messages[1].content);
    expect(p.minutos_por_sessao).toBe(10);
    expect(p.indicios.cadernos).toHaveLength(1);
    expect(p.indicios.montagens).toEqual(['outra-cerca']);
    expect(
      p.indicios.atlas.find((a: { habilidade: string }) => a.habilidade === 'medir-contorno')
        .com_apoio,
    ).toBe(1);
    expect(p.indicios.escola.participacao).toEqual({ propostas: 4, entregas: 2, devolutivas: 2 });
    const raw = q.postData()!;
    for (const privateValue of [
      me.id,
      'Nome sigiloso',
      'Texto que não pode sair',
      'Escola do Ipê',
      'Caio',
      'A borda é lisa',
      'p1',
      'answers',
    ])
      expect(raw).not.toContain(privateValue);
    await r.fulfill({
      json: {
        model: card.id,
        choices: [
          { finish_reason: 'stop', message: { content: JSON.stringify({ blocos: blocks }) } },
        ],
      },
    });
  });
  await page.goto('/#/trilha');
  const prepare = page.getByRole('button', { name: 'Preparar trilha com IA' });
  await expect(prepare).toBeEnabled();
  expect(catalogue).toBe(0);
  await page.getByLabel('Modo de IA').selectOption('pro');
  await page.getByLabel('Tempo por sessão').selectOption('10');
  await prepare.click();
  await page.getByText('Ver o resumo exato').click();
  await expect(page.locator('dialog pre')).toContainText('pontos_devolvidos');
  await page.getByRole('button', { name: 'Voltar sem enviar' }).click();
  expect(sent).toBe(0);
  expect(catalogue).toBe(0);
  await authorize(page);
  await expect(page.locator('.trail-itinerary li')).toHaveCount(6);
  await expect(page.locator('.trail-result')).toContainText('AI Horde · com IA');
  await expect(page.locator('.trail-result')).toContainText('IA · Pro');
  await expect(page.locator('body')).not.toContainText(card.id);
  await expect(page.locator('.trail-itinerary li').first()).toContainText('Comparar superfícies');
  await expect(page.locator('.trail-itinerary a').first()).toHaveAttribute(
    'href',
    '#/laboratorios/horta/outra-cerca',
  );
  // Restoring an older plan keeps its sessions and origin, not its technical ID
  // or the current selector's value. Looking at history never triggers a request.
  await page.evaluate(
    ({ key, id }) => {
      const saved = JSON.parse(localStorage.getItem(key)!);
      delete saved.aiMode;
      localStorage.setItem(key, JSON.stringify({ ...saved, model: id }));
    },
    { key: `sistema-prisma:trilha:v1:${me.id}:plano`, id: card.id },
  );
  await page.reload();
  await expect(page.locator('.trail-itinerary li')).toHaveCount(6);
  await expect(page.getByLabel('Modo de IA')).toHaveValue('pro');
  await expect(page.locator('.trail-result')).toContainText('IA · Auto');
  await expect(page.locator('body')).not.toContainText(card.id);
  expect(sent).toBe(1);
  await page.getByRole('button', { name: 'Levar sessões para tarefas' }).click();
  await expect(page.getByRole('button', { name: 'Sessões já na lista local' })).toBeDisabled();
  await page.getByRole('link', { name: 'Abrir lista de tarefas' }).click();
  await expect(page.locator('.task-list li')).toHaveCount(6);
});

test('limite gratuito, catálogo vazio, modelo inválido e cancelamento nunca apagam a trilha anterior', async ({
  page,
}) => {
  await page.goto('/#/trilha');
  await page.getByRole('button', { name: 'Montar sem IA' }).click();
  const saved = await page.locator('.trail-itinerary').innerText();
  let empty = true,
    calls = 0,
    validResponse = false;
  await page.route(origin + '/models', (r) => r.fulfill({ json: { data: empty ? [] : [card] } }));
  await page.route(origin + '/chat/completions', (r) => {
    calls++;
    return validResponse
      ? r.fulfill({
          json: {
            model: card.id,
            choices: [{ finish_reason: 'stop', message: { content: '{"blocos":[]}' } }],
          },
        })
      : r.fulfill({ status: 403, json: { error: { code: 'KudosUpfront' } } });
  });
  await authorize(page);
  await expect(page.getByRole('status')).toContainText('Nenhum resumo foi enviado');
  expect(calls).toBe(0);
  empty = false;
  await authorize(page);
  await expect(page.getByRole('status')).toContainText('Nenhum serviço pago');
  expect(calls).toBe(1);
  validResponse = true;
  await authorize(page);
  await expect(page.getByRole('status')).toContainText('não formou uma trilha completa');
  expect(calls).toBe(2);
  await page.unroute(origin + '/models');
  await page.route(origin + '/models', () => {});
  await authorize(page);
  await page.getByRole('button', { name: 'Cancelar espera' }).click();
  await expect(page.getByRole('status')).toContainText('cancelada');
  expect(calls).toBe(2);
  expect(await page.locator('.trail-itinerary').innerText()).toBe(saved);
});

test('não envia histórico revogado e deixa planejar só com o aparelho se a escola não confirmar', async ({
  page,
}) => {
  await page.request.post('/api/escola/demo', {
    data: { role: 'estudante' },
    headers: { 'X-Prisma-Escola': '1' },
  });
  let reads = 0,
    external = 0;
  await page.route('**/api/escola/trilha/indicios', async (r) => {
    if (++reads === 1) return r.continue();
    return r.fulfill({ status: 401, json: { error: 'A sessão mudou' } });
  });
  await page.route(origin + '/**', (r) => {
    external++;
    return r.abort();
  });
  await page.goto('/#/trilha');
  await authorize(page);
  await expect(page.getByRole('button', { name: 'Consultar novamente' })).toBeVisible();
  expect(external).toBe(0);
  await expect(page.getByRole('button', { name: 'Montar sem IA' })).toBeDisabled();
  await page.getByLabel('Incluir meu histórico escolar das turmas atuais').uncheck();
  await page.getByRole('button', { name: 'Montar sem IA' }).click();
  await expect(page.locator('.trail-result')).toContainText('Plano local · sem IA');
  expect(external).toBe(0);
});

test('tarefas locais: adicionar, filtrar, concluir, excluir, reabrir e isolar o perfil de visitante', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/#/trilha/tarefas');
  await page.getByLabel('O que vou fazer?').waitFor();
  await context.setOffline(true);
  await add(page, 'Conferir contorno');
  await page.getByRole('checkbox', { name: 'Conferir contorno' }).check();
  await page.getByRole('button', { name: /Pendentes/ }).click();
  await expect(page.getByText('Nenhuma tarefa neste filtro.')).toBeVisible();
  await page.getByRole('button', { name: /Concluídas/ }).click();
  await expect(page.getByRole('checkbox', { name: 'Conferir contorno' })).toBeChecked();
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Conferir contorno' })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.request.post('/api/escola/demo', {
    data: { role: 'estudante' },
    headers: { 'X-Prisma-Escola': '1' },
  });
  await page.reload();
  await expect(page.getByText('Nenhuma tarefa por enquanto.')).toBeVisible();
  await add(page, 'Tarefa da aluna');
  await page.request.post('/api/escola/sair', { data: {}, headers: { 'X-Prisma-Escola': '1' } });
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Conferir contorno' })).toBeChecked();
  await expect(page.getByText('Tarefa da aluna')).toHaveCount(0);
  await page.getByRole('button', { name: 'Excluir tarefa: Conferir contorno' }).click();
  await expect(page.getByText('Nenhuma tarefa por enquanto.')).toBeVisible();
});

test('armazenamento bloqueado: trilha e tarefas acompanham o estudante ao abrir um material na mesma sessão', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('sistema-prisma:trilha:'))
        throw new DOMException('indisponível', 'QuotaExceededError');
      return set.call(this, key, value);
    };
  });
  await page.goto('/#/trilha');
  await page.getByRole('button', { name: 'Montar sem IA' }).click();
  await expect(page.getByText(/O navegador não permitiu guardar/)).toBeVisible();
  await page.getByRole('button', { name: 'Levar sessões para tarefas' }).click();
  await page.locator('.trail-itinerary a').first().click();
  await expect(page).toHaveURL(/#\/aula\//);
  await page
    .getByRole('navigation', { name: 'Menu do estudante' })
    .getByRole('link', { name: 'Trilha e tarefas' })
    .click();
  await expect(page.locator('.trail-itinerary li')).toHaveCount(6);
  await page.getByRole('link', { name: 'Abrir lista de tarefas' }).click();
  await expect(page.locator('.task-list li')).toHaveCount(6);
});
