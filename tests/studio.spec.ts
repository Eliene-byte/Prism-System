import { test, expect, type Page } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { readArtifact, example, type Artifact } from '../src/assistant/artifacts';
import { readProposal, type Brief } from '../src/assistant/week';
import { chatMessages, restoreThreads } from '../src/assistant/chat';
import { summarize } from '../src/trail/evidence';
import { emptyAtlas } from '../src/learning/engine';
const origin = 'https://oai.aihorde.net/v1',
  model = 'modelo-de-ensaio',
  headers = { 'X-Prisma-Escola': '1' };
const slides: Artifact = {
  tipo: 'slides',
  titulo: 'O ritmo do baião',
  chamada: 'Uma escuta guiada em duas paradas.',
  cor: 'coral',
  blocos: [
    { titulo: 'O triângulo', texto: 'A batida regular marca o tempo.' },
    { titulo: 'A zabumba', texto: 'O grave e o agudo conversam com o triângulo.' },
  ],
};
const src = '/api/escola',
  week = src + '/assistente/semana';
async function horde(
  p: Page,
  fn: (body: { messages: { content: string }[] }, n: number) => unknown,
) {
  const requests: { messages: { content: string }[]; response_format?: unknown }[] = [];
  let catalogue = 0;
  await p.route(origin + '/models', async (r) => {
    catalogue++;
    await r.fulfill({
      json: {
        data: [
          {
            id: model,
            owned_by: 'aihorde',
            context_length: 8192,
            top_provider: { max_completion_tokens: 512 },
            supported_parameters: ['response_format', 'tools'],
            x_horde: { workers: 1 },
          },
        ],
      },
    });
  });
  await p.route(origin + '/chat/completions', async (r) => {
    const body = r.request().postDataJSON();
    requests.push(body);
    const a = fn(body, requests.length),
      content = typeof a === 'string' ? a : JSON.stringify(a);
    await r.fulfill({
      json: { model, choices: [{ finish_reason: 'stop', message: { content } }] },
    });
  });
  return { requests, calls: () => catalogue };
}
const ask = (p: Page) => p.getByLabel('Sua mensagem ao assistente'),
  weekAsk = (p: Page) => p.getByLabel('O que você quer mudar na sua semana?'),
  send = (p: Page) =>
    p.getByRole('button', { name: /^Autorizar (este envio|até 2 envios)$/ }).click();
async function prepare(p: Page, text: string, plan = false) {
  const input = plan ? weekAsk(p) : ask(p);
  await input.fill(text);
  await expect(
    p.getByRole('button', {
      name: plan ? 'Conferir pedido' : 'Criar artefato: conferir pedido antes de enviar',
    }),
  ).toBeEnabled();
  await input.press('Enter');
  await expect(p.getByRole('dialog', { name: 'Conferir envio' })).toBeVisible();
}
const api = async (p: Page, path = src) => (await p.request.get(path)).json();
async function demo(p: Page, role = 'estudante') {
  const r = await p.request.post(src + '/demo', { headers, data: { role } });
  expect(r.ok()).toBe(true);
}

test('contratos de artefato, armazenamento e proposta rejeitam saídas incompletas ou impossíveis', () => {
  for (const tipo of ['cartaz', 'slides', 'cartoes', 'zine'])
    expect(readArtifact({ ...slides, tipo, extra: 'não guardar' })).toEqual({ ...slides, tipo });
  for (const wrong of [
    { tipo: 'constructor' },
    { tipo: 'site' },
    { cor: 'url' },
    { titulo: ' ' },
    { chamada: '' },
    { blocos: [] },
    { blocos: [{ titulo: 'Pergunta', texto: '' }] },
    { blocos: Array(9).fill(slides.blocos[0]) },
  ])
    expect(() => readArtifact({ ...slides, ...wrong })).toThrow();
  expect(() => readArtifact(slides, 'cartaz')).toThrow();
  const turn = {
      kind: 'artefato' as const,
      artifact: slides,
      aiMode: 'pro' as const,
      device: false,
      schoolStamp: '',
      ask: 'Crie algo.',
      reply: slides.chamada,
    },
    t = { id: '01234567-1234-1234-1234-123456789abc', turns: [turn] };
  expect(restoreThreads([t])[0].turns[0]).toEqual(turn);
  expect(
    restoreThreads([{ ...t, turns: [{ ...turn, aiMode: undefined, model }] }])[0].turns[0],
  ).toEqual({ ...turn, aiMode: 'auto' });
  expect(restoreThreads([{ ...t, turns: [{ ...turn, artifact: {} }] }])).toEqual([]);
  const free = chatMessages(
    'Outra ideia',
    null,
    'base',
    summarize({}, emptyAtlas(), '2026-11-27', null),
    false,
    '',
    [turn],
    true,
  );
  expect(free.pairs).toBe(0);
  expect(JSON.parse(free.messages[0].content.split('Ficha autorizada: ')[1])).toEqual({});
  const data: Brief['data'] = {
    exists: true,
    today: '2026-11-27',
    prefs: { minutes: Array(7).fill(30), format: 'variar', goal: 'equilibrar', subjects: [] },
    subjects: ['Matemática'],
    days: [{ date: '2026-11-27', locked: 20, weekday: 4 }],
  };
  const good = { prefs: { ...data.prefs, goal: 'aplicar' }, blocks: [] },
    block = {
      date: data.today,
      title: 'Escuta',
      instruction: 'Ouça duas batidas e descreva sua duração.',
      minutes: 10,
    };
  expect(readProposal({ ...good, blocks: [block] }, data).blocks[0]).toEqual(block);
  for (const wrong of [
    { ...good, prefs: data.prefs },
    { ...good, prefs: { ...good.prefs, subjects: ['Música'] } },
    { ...good, prefs: { ...good.prefs, goal: 'constructor' } },
    { ...good, prefs: { ...good.prefs, minutes: Array(7).fill(0) } },
    { ...good, blocks: [{ ...block, date: '2027-02-04' }] },
    { ...good, blocks: [block, block] },
  ])
    expect(() => readProposal(wrong, data)).toThrow();
});

test('tema livre e criação automática: apresentação pronta, navegação, exportação inteira offline e versões isoladas', async ({
  page,
}, testInfo) => {
  const revised = {
    ...slides,
    titulo: 'Baião para ouvir em dupla',
    blocos: [
      ...slides.blocos,
      { titulo: 'Escuta a dois', texto: 'Uma pessoa marca o grave, a outra marca o tempo.' },
    ],
  };
  const m = await horde(
    page,
    (_b, n) => ['Converse sobre os timbres do baião.', slides, { tipo: 'nota' }, revised][n - 1],
  );
  await demo(page, 'docente');
  await page.goto('/#/assistente');
  await expect(page.getByRole('button', { name: 'Chat', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await ask(page).fill('Por que a sanfona e o triângulo combinam no baião?');
  await ask(page).press('Enter');
  await expect(page.locator('.chat-reply')).toContainText('timbres do baião');
  expect(JSON.parse(m.requests[0].messages[0].content.split('Ficha autorizada: ')[1])).toEqual({});
  await expect(page.getByRole('link', { name: 'Ler o capítulo' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Criar por mim', exact: true }).click();
  await expect(page.getByLabel('Formato da criação')).toHaveValue('auto');
  await page.getByLabel('Modo de IA').selectOption('rapido');
  await prepare(page, 'Transforme a relação entre triângulo e zabumba em uma peça pronta.');
  await expect(page.getByRole('dialog')).toContainText('Modo de IA: Rápido');
  await page.getByText('Ver as mensagens exatas do envio').click();
  await expect(page.locator('dialog details[open] pre')).toContainText('Escolha o melhor formato');
  expect(m.calls()).toBe(1);
  await send(page);
  const viewer = page.getByRole('dialog', { name: 'Ateliê de criações' });
  await expect(viewer).toContainText('Criado com IA · Rápido');
  await expect(viewer).not.toContainText(model);
  await expect(viewer.getByRole('heading', { name: slides.titulo })).toBeVisible();
  await expect(viewer.getByText('Slide 1 de 2')).toBeVisible();
  await viewer.getByRole('button', { name: 'Próximo slide' }).click();
  await expect(viewer.getByRole('heading', { name: 'A zabumba' })).toBeVisible();
  expect(m.requests[1].response_format).toEqual({ type: 'json_object' });
  expect(m.requests[1].messages).toHaveLength(2);
  expect(JSON.stringify(m.requests[1])).not.toMatch(
    /Converse sobre os timbres|Ficha autorizada|pontos_devolvidos/,
  );
  const file = page.waitForEvent('download');
  await viewer.getByRole('button', { name: 'Baixar em HTML' }).click();
  const dl = await file;
  expect(dl.suggestedFilename()).toBe('o-ritmo-do-baiao.html');
  const out = testInfo.outputPath(dl.suggestedFilename());
  await dl.saveAs(out);
  const offline = await page.context().newPage();
  await offline.context().setOffline(true);
  await offline.goto(pathToFileURL(out).href);
  await expect(offline.getByRole('heading', { name: slides.titulo })).toBeVisible();
  expect(await offline.locator('.paper-blocks section:visible').count()).toBe(2);
  await expect(offline.locator('script,iframe,img,link')).toHaveCount(0);
  await offline.context().setOffline(false);
  await offline.close();
  await viewer.getByRole('button', { name: 'Pedir nova versão' }).click();
  await expect(page.locator('.studio-base')).toContainText(slides.titulo);
  await prepare(page, 'Acrescente uma terceira parada.');
  await send(page);
  await expect(page.locator('.chat-status')).toContainText('artefato completo');
  await expect(ask(page)).toHaveValue('Acrescente uma terceira parada.');
  await expect(page.locator('.chat-reply .artifact-tile')).toHaveCount(1);
  await ask(page).press('Enter');
  await send(page);
  await expect(viewer.getByRole('heading', { name: revised.titulo })).toBeVisible();
  expect(JSON.parse(m.requests[3].messages[1].content).obra_de_base).toEqual(slides);
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('.chat-reply .artifact-tile')).toHaveCount(2);
  await page.getByRole('button', { name: 'Ver criações' }).click();
  await expect(page.locator('dialog .artifact-tile')).toHaveCount(2);
  await page
    .getByRole('button', { name: 'Abrir artefato: ' + slides.titulo })
    .last()
    .click();
  await expect(viewer.getByText('Slide 1 de 2')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.request.post(src + '/papel', { headers, data: { role: 'estudante' } });
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.locator('.chat-reply')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Minhas criações|Criar por mim/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Material Prisma Online' })).toBeVisible();
  expect(m.calls()).toBe(4);
});

test('320 px: exemplo sem rede, escolha de cartões e interação por teclado', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  const cards: Artifact = {
    ...slides,
    tipo: 'cartoes',
    titulo: 'Oficina de sons',
    blocos: [
      {
        titulo: 'O que é timbre?',
        texto: 'A qualidade que distingue duas fontes tocando a mesma nota.',
      },
      { titulo: 'O que é andamento?', texto: 'É a velocidade de uma música.' },
    ],
  };
  await demo(page, 'docente');
  const m = await horde(page, () => cards);
  await page.goto('/#/assistente/criar');
  await page.getByRole('button', { name: 'Abrir um exemplo' }).click();
  const v = page.getByRole('dialog');
  await expect(v.getByRole('heading', { name: example.titulo })).toBeVisible();
  await page.keyboard.press('Escape');
  expect(m.calls()).toBe(0);
  await page.getByLabel('Formato da criação').selectOption('cartoes');
  await prepare(page, 'Cartões de música, por favor.');
  await send(page);
  await expect(v.getByRole('heading', { name: cards.titulo })).toBeVisible();
  expect(JSON.parse(m.requests[0].messages[1].content).formato).toBe('cartoes');
  const front = v.locator('summary').first();
  await front.focus();
  await page.keyboard.press('Enter');
  await expect(v.getByText(cards.blocos[0].texto)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(await v.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
});

test('plano de verdade: compara, descarta, aplica explicitamente, persiste e mostra o bloco livre só ao aluno', async ({
  page,
}) => {
  await demo(page);
  const before = await api(page),
    brief: Brief = await api(page, week),
    b = {
      date: brief.data.today,
      minutes: 15,
      title: 'Escuta do baião',
      instruction: 'Bata o ritmo com as mãos; alterne o grave e o agudo.',
    };
  const prefs = {
      ...brief.data.prefs,
      goal: 'aplicar',
      format: 'praticar',
      minutes: Array(7).fill(45),
    },
    m = await horde(page, () => ({ prefs, blocks: [b] }));
  let writes = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith(week)) writes++;
  });
  await page.goto('/#/escola/ritmo');
  await page.getByRole('link', { name: 'Ajustar plano com IA' }).click();
  await expect(page.getByRole('button', { name: 'Ajustar plano', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByLabel('Modo de IA').selectOption('pro');
  await prepare(page, 'Quero estudar baião hoje e ter 45 minutos por dia.', true);
  await expect(page.getByRole('dialog')).toContainText('Modo de IA: Pro');
  await page.getByText('Ver as mensagens exatas do envio').click();
  await expect(page.locator('dialog pre')).toContainText('locked');
  expect(m.calls()).toBe(0);
  await send(page);
  const review = page.getByRole('region', { name: 'Comparação do plano' });
  await expect(review.getByRole('heading', { name: 'Confira sua nova semana' })).toBeVisible();
  await expect(review).toContainText(b.instruction);
  await expect(review).toContainText('IA · Pro');
  await expect(review).not.toContainText(model);
  expect(writes).toBe(0);
  expect((await api(page)).rhythm).toEqual(before.rhythm);
  const payload = JSON.parse(m.requests[0].messages[1].content);
  expect(payload.semana).toEqual(brief.data);
  for (const key of [
    brief.expected,
    before.me.id,
    before.school.name,
    before.rhythm.plan.tasks[0].id,
    'attempts',
    'classId',
    'earned',
  ])
    expect(JSON.stringify(payload)).not.toContain(key);
  await review.getByRole('button', { name: 'Descartar proposta' }).click();
  await expect(review).toHaveCount(0);
  expect(writes).toBe(0);
  await weekAsk(page).press('Enter');
  await send(page);
  await review.getByRole('button', { name: 'Confirmar e aplicar ao meu plano' }).click();
  await expect(page.getByRole('link', { name: 'Ver meu plano atualizado' })).toBeVisible();
  expect(writes).toBe(1);
  await page.getByRole('link', { name: 'Ver meu plano atualizado' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: b.title, exact: true })).toBeVisible();
  await expect(page.getByText(b.instruction)).toBeVisible();
  const after = await api(page);
  expect(after.rhythm.prefs).toEqual(prefs);
  expect(after.rhythm.plan.revision).toBe(before.rhythm.plan.revision + 1);
  expect(after.attempts).toEqual(before.attempts);
  expect(after.works).toEqual(before.works);
  expect(JSON.stringify(await page.evaluate(() => sessionStorage))).not.toContain(b.title);
  await page.request.post(src + '/papel', { headers, data: { role: 'colega' } });
  expect((await api(page)).rhythm.plan).toBeNull();
  expect(m.calls()).toBe(2);
});

test('plano: revisão obsoleta, resposta inválida e troca de identidade nunca sobrescrevem a semana', async ({
  page,
}) => {
  await demo(page);
  const b: Brief = await api(page, week),
    before = await api(page),
    proposal = { prefs: { ...b.data.prefs, goal: 'retomar' }, blocks: [] };
  const m = await horde(page, (_v, n) => (n === 1 ? { prefs: {}, blocks: [] } : proposal));
  await page.goto('/#/assistente/plano');
  await prepare(page, 'Retomar as bases sem mudar os dias.', true);
  await send(page);
  await expect(page.locator('.week-status')).toContainText('proposta inválida');
  await expect(weekAsk(page)).toHaveValue('Retomar as bases sem mudar os dias.');
  await expect(page.getByRole('button', { name: 'Confirmar e aplicar ao meu plano' })).toHaveCount(
    0,
  );
  await weekAsk(page).press('Enter');
  await send(page);
  const apply = page.getByRole('button', { name: 'Confirmar e aplicar ao meu plano' });
  await expect(apply).toBeEnabled();
  const manual = { ...b.data.prefs, format: 'ler' };
  const r = await page.request.post(src + '/ritmo/organizar', {
    headers,
    data: { prefs: manual, start: before.rhythm.plan.start, revision: before.rhythm.plan.revision },
  });
  expect(r.ok()).toBe(true);
  await apply.click();
  await expect(page.locator('.week-status')).toContainText('semana ou o vínculo mudou');
  await expect(apply).toBeDisabled();
  expect((await api(page)).rhythm.prefs).toEqual(manual);
  await page.getByRole('button', { name: 'Descartar proposta' }).click();
  await prepare(page, 'Outra proposta.', true);
  await page.request.post(src + '/papel', { headers, data: { role: 'familia' } });
  await send(page);
  await expect(page.getByRole('heading', { name: 'Um plano só seu' })).toBeVisible();
  await expect(weekAsk(page)).toHaveCount(0);
  expect(m.calls()).toBe(2);
});

test('obra de exemplo vira minizine original e depois cartaz; excluir a conversa retira suas versões da biblioteca', async ({
  page,
}) => {
  const zine: Artifact = {
      ...example,
      titulo: 'Ouvir o sertão',
      chamada: 'Uma história curta sobre o vento.',
    },
    poster: Artifact = {
      tipo: 'cartaz',
      cor: 'coral',
      titulo: 'Feira dos sons',
      chamada: 'Traga seu ouvido para a praça.',
      blocos: [
        {
          titulo: 'Escuta coletiva',
          texto: 'A primeira batida diz <tum>. A segunda responde com o pé.',
        },
      ],
    };
  await demo(page, 'docente');
  const m = await horde(page, (_v, n) => (n === 1 ? zine : poster));
  await page.goto('/#/inicio');
  await page.getByRole('link', { name: 'Criar no estúdio' }).click();
  await page.getByRole('button', { name: 'Abrir um exemplo' }).click();
  await page.getByRole('button', { name: 'Pedir nova versão' }).click();
  await prepare(page, 'Reescreva como um minizine sobre o sertão.');
  await send(page);
  await expect(page.locator('dialog .paper-zine')).toContainText(zine.titulo);
  expect(JSON.parse(m.requests[0].messages[1].content).obra_de_base).toEqual(example);
  await page.getByRole('button', { name: 'Pedir nova versão' }).click();
  await page.getByLabel('Formato da criação').selectOption('cartaz');
  await prepare(page, 'Transforme em um cartaz para a praça.');
  await send(page);
  await expect(page.locator('dialog .paper-cartaz')).toContainText(poster.blocos[0].texto);
  await expect(page.locator('dialog tum')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Excluir esta conversa' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    'As obras e versões desta conversa também sairão de Minhas criações.',
  );
  await page.getByRole('button', { name: 'Excluir conversa', exact: true }).click();
  await page.getByRole('button', { name: 'Ver criações' }).click();
  await expect(page.getByRole('dialog')).toContainText('Ainda não há obras');
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(poster.titulo);
});

test('mudança real entre catálogo e geração não transmite ficha antiga nem inicia escrita', async ({
  page,
}) => {
  await demo(page);
  const campus = await api(page),
    manual = { ...campus.rhythm.prefs, format: 'ler' };
  let generations = 0;
  await page.route(origin + '/models', async (r) => {
    const res = await page.request.post(src + '/ritmo/organizar', {
      headers,
      data: {
        start: campus.rhythm.plan.start,
        revision: campus.rhythm.plan.revision,
        prefs: manual,
      },
    });
    expect(res.ok()).toBe(true);
    await r.fulfill({
      json: {
        data: [
          {
            id: model,
            context_length: 8192,
            owned_by: 'aihorde',
            x_horde: { workers: 1 },
            supported_parameters: [],
            top_provider: { max_completion_tokens: 512 },
          },
        ],
      },
    });
  });
  await page.route(origin + '/chat/completions', (r) => {
    generations++;
    return r.abort();
  });
  await page.goto('/#/assistente/plano');
  await prepare(page, 'Mude os minutos da quinta.', true);
  await send(page);
  await expect(page.locator('.week-status')).toContainText('semana ou o vínculo mudou');
  await expect(weekAsk(page)).toHaveValue('Mude os minutos da quinta.');
  expect(generations).toBe(0);
  expect((await api(page)).rhythm.prefs).toEqual(manual);
});
