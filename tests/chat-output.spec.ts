import { selectTool } from './fixtures/chat-tools';
import { readFile } from 'node:fs/promises';
import { expect, test, type Page, type Route } from '@playwright/test';
import { chatMessages, stamp } from '../src/assistant/chat';
import { appendTurn, restoreThreads, type Thread } from '../src/assistant/memory/archive';
import { fitRoute, readCards, selectRoute } from '../src/assistant/modelRoute';
import { finishPart, readFolio, resume, type Leaf } from '../src/assistant/output/folio';
import { ordinaryChars, pageChars } from '../src/assistant/output/limits';
import { originalMarkdown, readingCopy } from '../src/assistant/output/library';
import { reviewPortuguese } from '../src/assistant/portuguese';
import type { AIMessage } from '../src/assistant/provider';
import { readTurn } from '../src/assistant/turn';

const key = 'sistema-prisma:assistente:v1:estudo-livre:conversas',
  origin = 'https://oai.aihorde.net/v1';
const model = 'leitor-simulado',
  card = {
    id: model,
    owned_by: 'aihorde',
    context_length: 16384,
    top_provider: { max_completion_tokens: 4096 },
    x_horde: { workers: 2, queued: 0 },
    supported_parameters: ['tools', 'response_format'],
  };
const empty = { atlas: [], cadernos: [], montagens: [], escola: null };
const leaf = (ask: string, reply: string, parent?: Leaf): Leaf => ({
  kind: 'livre',
  aiMode: 'auto',
  ask,
  reply,
  device: false,
  schoolStamp: '',
  folio: finishPart(ask, reply, parent),
});
const asBook = (t: Leaf): Thread => ({ id: crypto.randomUUID(), turns: [t] });
const packet = (
  t: Thread,
  parent: Leaf,
  history = true,
  recall = true,
  device = false,
  signature = '',
) =>
  chatMessages(
    'Mostre a próxima etapa.',
    null,
    'base',
    empty,
    device,
    signature,
    t,
    history,
    false,
    { web: true, attached: device || !!signature, recall },
    'auto',
    { series: parent.folio.series, part: parent.folio.part },
  );
const box = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const dlg = (p: Page) => p.getByRole('dialog');
const send = async (p: Page, text: string) => {
  await box(p).fill(text);
  await box(p).press('Enter');
};
const selectPages = async (p: Page) => {
  await selectTool(p, 'Saída da mensagem');
  await dlg(p)
    .getByRole('button', { name: /Iniciar caderno em partes/ })
    .click();
};
async function seed(p: Page, t: Thread, k = key) {
  await p.goto('/#/inicio');
  await p.evaluate(({ t, k }) => sessionStorage.setItem(k, JSON.stringify([t])), { t, k });
  await p.goto('/#/assistente');
}
const getBook = (p: Page, k = key): Promise<Thread[] | null> =>
  p.evaluate((k) => JSON.parse(sessionStorage.getItem(k) || 'null'), k);
type Body = {
  messages: AIMessage[];
  max_tokens: number;
  stream: boolean;
  tools?: unknown;
  response_format?: unknown;
};
async function mock(p: Page, reply: (r: Route, b: Body, n: number) => Promise<unknown>) {
  const calls: Body[] = [];
  await p.route(origin + '/models', (r) => r.fulfill({ json: { data: [card] } }));
  await p.route(origin + '/chat/completions', (r) => {
    const b = r.request().postDataJSON() as Body;
    calls.push(b);
    return reply(r, b, calls.length);
  });
  return calls;
}
const completion = (content: string, finish_reason = 'stop') => ({
  model,
  choices: [{ finish_reason, message: { role: 'assistant', content } }],
});
const event = (delta: object, finish_reason: string | null = null) =>
  'data: ' + JSON.stringify({ model, choices: [{ index: 0, delta, finish_reason }] }) + '\n\n';
const stream = (content: string, finish = 'stop') =>
  event({ content: content.slice(0, 32) }) +
  event({ content: content.slice(32) }) +
  event({}, finish) +
  'data: [DONE]\n\n';

test('teto de saída é por formato: modelo, janela real, persistência e revisão concordam', () => {
  const cards = readCards([card]);
  for (const [mode, budget] of [
    ['rapido', 768],
    ['auto', 2048],
    ['pro', 3072],
  ] as const) {
    const p = { aiMode: mode, page: true } as const;
    expect(selectRoute(cards, 1000, p, true)?.tokens).toBe(budget);
    expect(selectRoute(cards, card.context_length - 327, p, true)?.tokens).toBe(327);
    expect(selectRoute(cards, card.context_length - 199, p, true)).toBeNull();
    expect(selectRoute(cards, 1000, { ...p, budget: 'compact' }, true)?.tokens).toBe(
      mode === 'rapido' ? 200 : 256,
    );
  }
  const t = leaf('Qual é a medida?', '# Medida\n\n' + 'm'.repeat(pageChars - 10));
  expect(t.reply).toHaveLength(pageChars);
  expect(readTurn(t)).toEqual(t);
  expect(readTurn({ ...t, reply: t.reply + '!' })).toBeNull();
  expect(readTurn({ ...t, folio: undefined })).toBeNull();
  for (const invalid of [
    { part: 0 },
    { v: 0 },
    { titles: [] },
    { series: 'x' },
    { goal: ' '.repeat(1400) },
    { titles: ['a'.repeat(97)] },
  ]) {
    expect(readFolio({ ...t.folio, ...invalid })).toBeUndefined();
    expect(readTurn({ ...t, folio: { ...t.folio, ...invalid } })).toBeNull();
  }
  expect(readTurn({ ...t, textFor: 'grafico' })).toBeNull();
  expect(readTurn({ ...t, folio: undefined, reply: 'a'.repeat(ordinaryChars) })).toBeTruthy();
  const long = 'Letra. '.repeat(1000) + 'voce usa `voce`.';
  expect(reviewPortuguese(long, 'Explique.')).toBe(long);
  expect(reviewPortuguese(long, 'Explique.', pageChars)).toBe(long.replace('voce usa', 'você usa'));
  expect(() => finishPart('Avance.', t.reply, t)).toThrow(/repetiu/);
});

test('antes do POST, o caderno reserva saída e mantém o par opcional prioritário que couber', () => {
  const m: AIMessage[] = [
    { role: 'system', content: 'Regras fixas.' },
    { role: 'user', content: 'Assunto lateral.' },
    { role: 'assistant', content: 'x'.repeat(2750) },
    { role: 'user', content: 'Qual era o objeto?' },
    { role: 'assistant', content: 'O sino.' },
    { role: 'user', content: 'Explique o movimento.' },
  ];
  const cards = readCards([{ ...card, context_length: 2350 }]);
  expect(fitRoute(cards, m, { aiMode: 'auto' }, true, 0, [0, 2])?.input).toEqual(m);
  const result = fitRoute(cards, m, { aiMode: 'auto', page: true }, true, 0, [0, 2]);
  expect(result?.route.tokens).toBe(2048);
  expect(result?.input).toEqual([m[0], ...m.slice(3)]);
  // No pruning of unknown message pairs (including a mandatory checkpoint).
  expect(fitRoute(cards, m, { aiMode: 'auto', page: true }, true, 0, [])?.input).toEqual(m);
});

test('300 partes: retoma o pedido inicial sem reenviar o caderno e exporta só originais disponíveis', () => {
  const goal = 'Descreva os movimentos do relógio de sol.',
    line = 'A sombra é uma marca de observação. '.repeat(102);
  let tail = leaf(goal, '# Marca 1\n\n' + line + 'Final 1.'),
    t = asBook(tail);
  for (let i = 2; i <= 300; i++) {
    tail = leaf('Avance.', `# Marca ${i}\n\n${line}Final ${i}.`, tail);
    t = appendTurn(t, tail);
  }
  const [restored] = restoreThreads(JSON.parse(JSON.stringify([t])));
  expect(restored.turns.at(-1)).toEqual(tail);
  const p = packet(restored, tail);
  expect(p.issue).toBeUndefined();
  expect(p.recalled).toEqual([]);
  expect(p.interfaces).toBe(false);
  expect(p.plan.query).toBe('');
  expect(p.messages.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'user']);
  expect(p.messages[1].content).toBe(goal);
  expect(JSON.parse(p.messages[2].content)).toEqual({
    parte_anterior: 300,
    titulos_anteriores: [295, 296, 297, 298, 299, 300].map((i) => `Marca ${i}`),
    final_da_parte_anterior: tail.reply.slice(-720),
  });
  expect(JSON.stringify(p.messages).length).toBeLessThan(3700);
  const tooSmall = readCards([{ ...card, context_length: 650 }]);
  expect(
    fitRoute(tooSmall, p.messages, { aiMode: 'auto', page: true }, true, 0, p.priorities),
  ).toBeNull();
  const copy = readingCopy(tail, restored);
  expect(copy.pages.length).toBeLessThan(300);
  expect(copy.pages.length).toBeGreaterThan(190);
  expect(copy.pages[0].folio!.part).toBeGreaterThan(1);
  expect(copy.pages[copy.index]).toBe(tail);
  const md = originalMarkdown(copy.pages);
  expect(md).not.toContain('Final 1.');
  expect(md).not.toContain(goal);
  expect(md).toContain('Final 300.');
  expect(readingCopy(tail, asBook(leaf('Outra série.', 'Outro texto.'))).pages).toEqual([tail]);
});

test('cursor sem autorização, de outra série, capítulo ou parte nunca fornece o ponto de retomada', () => {
  const t = {
      ...leaf('Pedido COBALTO.', '# Título COBALTO\n\nFinal COBALTO.'),
      device: true,
      schoolStamp: 'a'.repeat(64),
    },
    b = asBook(t);
  for (const [history, recall, device, sig] of [
    [true, true, false, t.schoolStamp],
    [true, true, true, 'b'.repeat(64)],
    [false, true, true, t.schoolStamp],
    [true, false, true, t.schoolStamp],
  ] as const) {
    const p = packet(b, t, history, recall, device, sig);
    expect(p.issue).toBeTruthy();
    expect(p.parent).toBeUndefined();
    expect(JSON.stringify(p.messages)).not.toContain('COBALTO');
  }
  expect(packet(b, t, true, true, true, t.schoolStamp).messages[2].content).toContain(
    'Final COBALTO',
  );
  for (const choice of [
    { series: crypto.randomUUID(), part: 1 },
    { series: t.folio.series, part: 2 },
  ])
    expect(resume(choice, t, null, true, true, true, t.schoolStamp).parent).toBeUndefined();
  expect(resume(t.folio, t, 'outro', true, true, true, t.schoolStamp).issue).toBeTruthy();
});

test('parte longa por SSE, recarga e continuação manual por JSON: cada envio tem seu próprio orçamento', async ({
  page,
}) => {
  const goal = 'Explique o ritmo em um caderno.',
    first =
      '# O pulso\n\nSINAL-NO-MEIO. ' +
      'Cada batida deixa uma marca no papel. '.repeat(190) +
      '\n\nUse a marca violeta.',
    second = '# A pausa\n\nAgora deixe um espaço entre as marcas.';
  const calls = await mock(page, (r, b, n) =>
    n === 1
      ? r.fulfill({ contentType: 'text/event-stream', body: stream(first) })
      : r.fulfill({ json: completion(n === 2 ? second : 'Esta é a resposta direta.') }),
  );
  await page.goto('/#/assistente');
  await box(page).fill(goal);
  await selectPages(page);
  expect(calls).toHaveLength(0);
  await box(page).press('Enter');
  await expect(page.locator('.chat-reply')).toContainText('Use a marca violeta.');
  expect(calls[0]).toMatchObject({ max_tokens: 2048, stream: true });
  expect(calls[0].tools).toBeUndefined();
  expect(calls[0].response_format).toBeUndefined();
  await page.reload();
  await expect(page.locator('.output-leaf-tag')).toContainText('Parte 01');
  expect(calls).toHaveLength(1);
  await box(page).fill('Aplique a ideia às pausas.');
  await page.getByRole('button', { name: 'Preparar próxima parte' }).click();
  await expect(box(page)).toHaveValue('Aplique a ideia às pausas.');
  await selectTool(page, 'Contexto da mensagem');
  await expect(dlg(page)).toContainText('Retomada da parte 1');
  await page.getByText('Ver as mensagens de base', { exact: true }).click();
  const preview = JSON.parse(
    (await page.getByRole('region', { name: 'Mensagens do envio à IA' }).textContent())!,
  );
  expect(JSON.stringify(preview)).not.toContain('SINAL-NO-MEIO');
  await page.getByRole('button', { name: 'Voltar à mensagem' }).click();
  expect(calls).toHaveLength(1);
  await box(page).press('Enter');
  await expect(page.locator('.output-leaf-tag').last()).toContainText('Parte 02');
  expect(calls).toHaveLength(2);
  expect(calls[1].messages).toEqual(preview);
  const saved = (await getBook(page))![0];
  expect(saved.turns.map((t) => t.reply)).toEqual([first, second]);
  await page.getByRole('button', { name: 'Abrir leitor' }).last().click();
  await expect(dlg(page).getByRole('heading', { level: 2 })).toHaveText('A pausa');
  await dlg(page).getByRole('button', { name: 'Ler parte anterior' }).click();
  const wait = page.waitForEvent('download');
  await dlg(page).getByRole('button', { name: 'Baixar 2 partes disponíveis' }).click();
  const download = await wait;
  expect(await readFile((await download.path())!, 'utf8')).toBe(
    `Parte 1\n\n${first}\n\n---\n\nParte 2\n\n${second}\n`,
  );
  await page.keyboard.press('Escape');
  expect(calls).toHaveLength(2);
  await send(page, 'Quanto é um mais um?');
  await expect(page.locator('.reply-prose').last()).toContainText('resposta direta');
  expect(calls[2].max_tokens).toBe(1024);
  expect(calls[2].tools).toBeDefined();
  expect(calls[2].messages[0].content).not.toContain('Escreva a parte');
});

test('fim por limite descarta apenas a tentativa; recuperar a mesma parte exige ação e autorização novas', async ({
  page,
}) => {
  const t = leaf('Explique o tecido.', '# A trama\n\nO tear usa fio azul.');
  const calls = await mock(page, (r, b, n) =>
    r.fulfill({
      json: completion(
        n === 1 ? 'FRAGMENTO-NAO-ACEITO' : n === 2 ? t.reply : '# O ponto\n\nPasse o fio.',
        n === 1 ? 'length' : 'stop',
      ),
    }),
  );
  await seed(page, asBook(t));
  await page.getByRole('button', { name: 'Preparar próxima parte' }).click();
  const ask = await box(page).inputValue();
  await box(page).press('Enter');
  await expect(page.locator('.chat-status')).toContainText('limite de saída');
  expect(calls).toHaveLength(1);
  await expect(box(page)).toHaveValue(ask);
  await expect(page.locator('body')).not.toContainText('FRAGMENTO-NAO-ACEITO');
  expect((await getBook(page))![0].turns).toEqual([t]);
  const short = page.getByRole('button', { name: 'Tentar parte mais curta' });
  await short.click();
  await expect(page.locator('.chat-status')).toContainText('autorize as mensagens recentes');
  expect(calls).toHaveLength(1);
  await selectTool(page, 'Contexto da mensagem');
  await dlg(page).getByLabel('Incluir mensagens recentes desta conversa.').check();
  await dlg(page).getByRole('button', { name: 'Voltar à mensagem' }).click();
  await short.click();
  await expect(page.locator('.chat-status')).toContainText('repetiu');
  expect(calls).toHaveLength(2);
  expect(calls[1].max_tokens).toBe(256);
  expect(JSON.stringify(calls[1])).not.toContain('FRAGMENTO-NAO-ACEITO');
  expect((await getBook(page))![0].turns).toEqual([t]);
  await send(page, 'Explique o ponto.');
  await expect(page.locator('.output-leaf-tag').last()).toContainText('Parte 02');
  expect(calls).toHaveLength(3);
});

test('retomada cancelada ou com sessão revogada após o POST não exibe nem arquiva a nova parte', async ({
  page,
}) => {
  const me = { id: 'leitor-teste', role: 'familia', name: 'Família de teste' },
    scoped = key.replace('estudo-livre', me.id);
  let revoked = false,
    refused = 0;
  await page.route('**/api/escola/sessao', (r) => {
    if (revoked && r.request().headers()['x-prisma-pessoa']) {
      refused++;
      return r.fulfill({ status: 403, json: { error: 'Acesso revogado.' } });
    }
    return r.fulfill({ json: { me: revoked ? null : me } });
  });
  let release = () => {};
  const calls = await mock(page, async (r) => {
    await new Promise<void>((done) => (release = done));
    await r.fulfill({ json: completion('RESULTADO-NÃO-PUBLICADO') }).catch(() => {});
  });
  const t = leaf('Como medir um campo?', '# A escala\n\nUse o lado mais curto.');
  await seed(page, asBook(t), scoped);
  await page.getByRole('button', { name: 'Preparar próxima parte' }).click();
  await box(page).press('Enter');
  await expect.poll(() => calls.length).toBe(1);
  await page.getByRole('button', { name: 'Cancelar espera' }).click();
  release();
  await expect(page.locator('.chat-status')).toContainText('cancelada');
  expect((await getBook(page, scoped))![0].turns).toEqual([t]);
  await box(page).press('Enter');
  await expect.poll(() => calls.length).toBe(2);
  revoked = true;
  release();
  await expect.poll(() => refused).toBe(1);
  await expect(page.locator('.chat-rail-bottom')).toContainText('Estudo livre');
  await expect(page.locator('body')).not.toContainText('RESULTADO-NÃO-PUBLICADO');
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(
    'RESULTADO-NÃO-PUBLICADO',
  );
  expect(calls).toHaveLength(2);
});

test('mudança da ficha entre prévia e catálogo não produz um POST de retomada', async ({
  page,
}) => {
  const me = { id: 'leitor-estudante', name: 'Estudante', role: 'estudante' },
    scoped = key.replace('estudo-livre', me.id);
  const record = {
    stages: ['iniciais'],
    participation: { propostas: 4, entregas: 3, devolutivas: 2 },
    scores: [],
    practice: [],
    organizer: { blocks: 0, done: 0, review: 0 },
  };
  let changed = false;
  await page.route('**/api/escola/sessao', (r) => r.fulfill({ json: { me } }));
  await page.route('**/api/escola/trilha/indicios', (r) =>
    r.fulfill({
      json: changed
        ? { ...record, scores: [], participation: { propostas: 2, entregas: 0, devolutivas: 0 } }
        : record,
    }),
  );
  const t = {
    ...leaf('Pedido JASPE.', '# Folha JASPE\n\nJASPE.'),
    schoolStamp: await stamp(record),
  };
  const calls = await mock(page, (r) => r.fulfill({ json: completion('Resposta direta.') }));
  await page.route(origin + '/models', (r) => {
    changed = true;
    return r.fulfill({ json: { data: [card] } });
  });
  await seed(page, asBook(t), scoped);
  await page.getByRole('button', { name: 'Preparar próxima parte' }).click();
  await box(page).press('Enter');
  await expect(page.locator('.chat-status')).toContainText('fonte não autorizada');
  await selectTool(page, 'Contexto da mensagem');
  await dlg(page).getByText('Ver as mensagens de base', { exact: true }).click();
  const preview = page.getByRole('region', { name: 'Mensagens do envio à IA' });
  await expect(preview).not.toContainText('JASPE');
  await dlg(page)
    .getByLabel(/Incluir meu histórico escolar/)
    .check();
  await expect(preview).toContainText('JASPE');
  await dlg(page).getByRole('button', { name: 'Voltar à mensagem' }).click();
  await box(page).press('Enter');
  await expect(page.locator('.chat-status')).toContainText('histórico escolar mudou');
  expect(calls).toHaveLength(0);
  expect((await getBook(page, scoped))![0].turns).toEqual([t]);
  await page.getByRole('button', { name: 'Voltar à resposta direta' }).click();
  await send(page, 'Quanto é dois mais dois?');
  await expect(page.locator('.reply-prose').last()).toHaveText('Resposta direta.');
  expect(JSON.stringify(calls)).not.toMatch(/JASPE|historico_escolar/);
});

test('exemplo a 320 px: tabela, código, MathML, seções, tarefas e impressão sem enviar ou gravar', async ({
  page,
}) => {
  const external: string[] = [];
  await page.route(/^https:\/\//, (r) => {
    external.push(r.request().url());
    return r.abort();
  });
  await page.setViewportSize({ width: 320, height: 770 });
  await page.goto('/#/assistente/saida');
  const d = dlg(page);
  await expect(d.getByRole('heading', { level: 2 })).toHaveText('O espaço entre as batidas');
  await expect(d.getByRole('columnheader')).toHaveCount(2);
  await expect(d.getByRole('table')).toContainText('0,75 segundo');
  await expect(d.locator('mfrac')).toHaveCount(1);
  await expect(d.locator('.hljs-number').first()).toBeVisible();
  await d.getByLabel('Ir para uma seção').selectOption({ label: 'Conferir em código' });
  await expect(d.getByRole('heading', { name: 'Conferir em código' })).toBeFocused();
  await d.getByRole('button', { name: 'Ver original' }).click();
  await expect(d.locator('.output-literal')).toContainText('```python');
  await d.getByRole('button', { name: 'Ler parte seguinte' }).click();
  await expect(d.getByRole('heading', { level: 2 })).toBeFocused();
  await expect(d.locator('.output-document')).toContainText('Feito');
  await expect(d.locator('.output-document')).toContainText('A fazer');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#root')).toBeHidden();
  await expect(d.getByText('Levar esta leitura')).toBeHidden();
  await expect(d.getByRole('article')).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  // Chromium restores the dialog's scrolling layout after leaving print media.
  await expect.poll(() => d.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  await d.getByRole('button', { name: 'Fechar leitor' }).click();
  await expect(page).toHaveURL(/#\/assistente$/);
  await box(page).fill('Rascunho meu.');
  await selectTool(page, 'Saída da mensagem');
  await dlg(page)
    .getByRole('button', { name: /Experimentar o leitor/ })
    .click();
  await expect(d.getByRole('table')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Saída da mensagem' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(box(page)).toHaveValue('Rascunho meu.');
  expect(external).toEqual([]);
  expect(await getBook(page)).toBeNull();
});

test('texto simples não baixa o leitor; mídia, HTML e links do modelo ficam inertes e há alternativa literal', async ({
  page,
}) => {
  const assets: string[] = [],
    external: string[] = [];
  page.on('request', (r) => {
    if (/\/assets\/(?:Reader|Document|Tokens|Formula)-/.test(r.url())) assets.push(r.url());
  });
  await page.route('https://material.invalid/**', (r) => {
    external.push(r.request().url());
    return r.abort();
  });
  const rich =
    '# Registro\n\n![Meu esquema](https://material.invalid/foto.jpg) e [consulte](https://material.invalid/link).\n\n<mark>anotação</mark>\n\n```outra\ncomparar(1,2)\n```\n\n$\\comandoDesconhecido{1}$';
  const calls = await mock(page, (r, b, n) =>
    r.fulfill({
      json: completion(
        n === 1 ? 'Uma frase simples.' : n === 2 ? rich : '# Literal\n\n' + '['.repeat(160),
      ),
    }),
  );
  await page.goto('/#/assistente');
  await send(page, 'Uma frase.');
  await expect(page.locator('.reply-prose')).toHaveText('Uma frase simples.');
  expect(assets).toEqual([]);
  await send(page, 'Outra frase.');
  const result = page.locator('.chat-reply').last();
  await expect(result.locator('.output-document')).toContainText(
    'Imagem não carregada: Meu esquema',
  );
  await expect(
    result.locator('.output-document img,.output-document mark,.output-document a'),
  ).toHaveCount(0);
  await expect(result.locator('.output-math')).toHaveText('\\comandoDesconhecido{1}');
  await expect(result.getByRole('region', { name: 'Código da resposta' })).toHaveText(
    'comparar(1,2)',
  );
  expect(assets.some((s) => s.includes('/Tokens-'))).toBe(false);
  await send(page, 'Mais uma frase.');
  await expect(page.locator('.chat-reply').last().locator('.output-literal')).toContainText(
    '['.repeat(160),
  );
  expect(external).toEqual([]);
  expect(calls).toHaveLength(3);
});

test('voz opcional só usa serviço local de português e para ao trocar de parte ou fechar', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const log: string[] = [];
    const remote = { name: 'Remota', localService: false, lang: 'pt-BR', voiceURI: 'rede' },
      local = { name: 'Local', localService: true, lang: 'pt-BR', voiceURI: 'local' };
    let localAvailable = false;
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => (localAvailable ? [remote, local] : [remote]),
      speak: (u: SpeechSynthesisUtterance) => log.push(`fala:${u.voice?.name}:${u.text.length}`),
      cancel: () => log.push('cancel'),
      resume: () => log.push('resume'),
      pause: () => log.push('pause'),
    });
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        constructor(public text: string) {}
      },
      configurable: true,
    });
    window.addEventListener('voz:instalar', () => {
      localAvailable = true;
      synth.dispatchEvent(new Event('voiceschanged'));
    });
    window.addEventListener(
      'voz:log',
      () => (document.documentElement.dataset.voz = log.join('|')),
    );
  });
  const log = () =>
    page.evaluate(() => {
      dispatchEvent(new Event('voz:log'));
      return document.documentElement.dataset.voz;
    });
  await page.goto('/#/assistente/saida');
  const d = dlg(page);
  await expect(d).toContainText('Sem voz local em português');
  await expect(d.getByRole('button', { name: 'Ouvir no aparelho' })).toHaveCount(0);
  await page.evaluate(() => dispatchEvent(new Event('voz:instalar')));
  await expect(d.getByRole('button', { name: 'Ouvir no aparelho' })).toBeVisible();
  expect(await log()).toBe('');
  await d.getByRole('button', { name: 'Ouvir no aparelho' }).click();
  await d.getByRole('button', { name: 'Pausar leitura' }).click();
  await d.getByRole('button', { name: 'Retomar leitura' }).click();
  await d.getByRole('button', { name: 'Ler parte seguinte' }).click();
  await expect(d.getByRole('button', { name: 'Ouvir no aparelho' })).toBeVisible();
  expect(await log()).toMatch(/^fala:Local:\d{1,3}\|pause\|resume\|cancel$/);
  await d.getByRole('button', { name: 'Ouvir no aparelho' }).click();
  await d.getByRole('button', { name: 'Fechar leitor' }).click();
  await expect(page).toHaveURL(/#\/assistente$/);
  await expect.poll(log).toMatch(/\|cancel\|fala:Local:\d{1,3}\|cancel$/);
  const before = await log();
  await page.getByRole('button', { name: 'Voz e leitura' }).click();
  await expect(d).toContainText('Ouça a apresentação do chat');
  expect(await log()).toBe(before);
  await d.getByRole('button', { name: 'Ouvir no aparelho' }).click();
  await d.getByRole('button', { name: 'Ditar uma mensagem' }).click();
  await expect(d).toHaveAccessibleName('Ditado da mensagem');
  await expect.poll(log).toMatch(/\|fala:Local:\d{1,3}\|cancel$/);
  await page.keyboard.press('Escape');
  await expect(box(page)).toBeEmpty();
});

test('o leitor de uma resposta com pesquisa preserva as citações conferidas, a cópia e a exportação', async ({
  page,
  context,
}) => {
  const url = 'https://pt.wikipedia.org/?curid=12345',
    reply = '## Unidade de pulso\n\nA descrição da unidade vem da leitura [1].';
  const { folio: _, ...t } = leaf('Como medir o pulso?', reply);
  await seed(page, {
    id: crypto.randomUUID(),
    turns: [
      {
        ...t,
        readings: {
          at: '2026-01-01T12:00:00Z',
          sources: [
            {
              site: 'wiki',
              title: 'Pulso',
              excerpt: 'Uma leitura pública sobre o intervalo entre batidas.',
              url,
            },
          ],
        },
      },
    ],
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copiar resposta' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    reply + '\nFontes:\n[1] Pulso: ' + url,
  );
  await page.getByRole('button', { name: 'Abrir leitor' }).click();
  const d = dlg(page);
  await expect(d.locator('.output-document a')).toHaveAttribute('href', url);
  await expect(d.locator('.output-document a')).toHaveAccessibleName(
    '[1] Pulso (abre em outra aba)',
  );
  await expect(d.getByRole('region', { name: 'Fontes consultadas' })).toContainText('Pulso');
  const download = page.waitForEvent('download');
  await d.getByRole('button', { name: 'Baixar parte em Markdown' }).click();
  expect(await readFile((await (await download).path())!, 'utf8')).toBe(
    `${reply}\n\nFontes consultadas:\n[1] Pulso: ${url}\n`,
  );
});

test('se o módulo de leitura não estiver disponível, o texto aceito continua visível e a sala utilizável', async ({
  page,
}) => {
  await page.route('**/assets/Document-*.js', (r) => r.abort());
  const calls = await mock(page, (r) =>
    r.fulfill({ json: completion('# No campo\n\nA leitura segue disponível.') }),
  );
  await page.goto('/#/assistente');
  await send(page, 'Uma anotação de campo.');
  await expect(page.locator('.reply-prose').last()).toContainText('A leitura segue disponível.');
  await page.getByRole('button', { name: 'Abrir leitor' }).click();
  const d = dlg(page);
  await expect(d).toContainText('Não foi possível carregar o leitor');
  await expect(d).toContainText('A leitura segue disponível.');
  await d.getByRole('button', { name: 'Voltar' }).click();
  await expect(box(page)).toBeEditable();
  expect(calls).toHaveLength(1);
});

test('caderno não dispara ferramentas nem busca e não aceita uma transmissão longa incompleta', async ({
  page,
}) => {
  const searches: string[] = [];
  await page.route(/https:\/\/(pt\.wikipedia\.org|servicodados\.ibge\.gov\.br)\//, (r) => {
    searches.push(r.request().url());
    return r.abort();
  });
  const calls = await mock(page, (r, b, n) =>
    n === 1
      ? r.fulfill({ json: completion('CONSULTAR_FONTE') })
      : r.fulfill({
          contentType: 'text/event-stream',
          body: event({ content: 'INCOMPLETA ' + 'm'.repeat(6800) }) + event({}, 'stop'),
        }),
  );
  await page.goto('/#/assistente');
  await selectPages(page);
  await send(page, 'Pesquise as notícias atuais.');
  await expect(page.locator('.chat-status')).toContainText('escolha Resposta direta');
  expect(calls).toHaveLength(0);
  await send(page, 'Explique uma calculadora.');
  await expect(page.locator('.chat-status')).toContainText('precisa consultar fontes');
  expect(calls).toHaveLength(1);
  expect(calls[0].tools).toBeUndefined();
  await box(page).press('Enter');
  await expect(page.locator('.chat-status')).toContainText('transmissão foi interrompida');
  await expect(page.locator('body')).not.toContainText('INCOMPLETA');
  await expect(box(page)).toHaveValue('Explique uma calculadora.');
  expect(await getBook(page)).toBeNull();
  expect(calls).toHaveLength(2);
  expect(searches).toEqual([]);
});
