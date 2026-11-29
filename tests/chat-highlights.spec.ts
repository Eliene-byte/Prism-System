import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { highlightFooter, locateHighlights, readHighlights } from '../src/assistant/highlights';
import { readTurn, type ChatTurn } from '../src/assistant/turn';
import { pack, openPage, pageSize } from '../src/assistant/memory/pages';
import type { AIMessage } from '../src/assistant/provider';

const body = [
  'Um mapa usa **uma escala** para representar no papel distâncias muito maiores.',
  '1. Meça com uma régua o caminho entre as estações.\n2. Por exemplo, cinco centímetros podem representar um quilômetro.',
  'Atenção: não misture unidades ao comparar a distância no papel com a distância real.',
].join('\n\n');
const footer = [
  '::grifo alerta: não misture unidades',
  '::grifo exemplo: cinco centímetros',
  '::grifo ideia: uma escala',
  '::grifo passo: Meça com uma régua',
];
const chosen = ['uma escala', 'Meça com uma régua', 'cinco centímetros', 'não misture unidades'];
const marked = body + '\n\n' + footer.join('\n');
const horde = 'https://oai.aihorde.net/v1',
  model = 'cores-de-leitura';
const key = 'sistema-prisma:assistente:v1:estudo-livre:conversas';
const box = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const send = async (p: Page, q: string) => {
  await box(p).fill(q);
  await box(p).press('Enter');
};
const getBook = (p: Page) => p.evaluate((k) => JSON.parse(sessionStorage.getItem(k) || '[]'), key);
async function mock(p: Page, answers: string[], jsonOnly = false) {
  const posts: { messages: AIMessage[]; response_format?: unknown }[] = [];
  let gets = 0;
  await p.route(horde + '/models', (r) => {
    gets++;
    return r.fulfill({
      json: {
        data: [
          {
            id: model,
            owned_by: 'aihorde',
            context_length: 32768,
            top_provider: { max_completion_tokens: 4096 },
            supported_parameters: jsonOnly ? ['response_format'] : [],
            x_horde: { workers: 2, queued: 0 },
          },
        ],
      },
    });
  });
  await p.route(horde + '/chat/completions', (r) => {
    const b = r.request().postDataJSON();
    posts.push(b);
    const text = answers[posts.length - 1] ?? 'Sem outras observações.';
    const content = b.response_format ? JSON.stringify({ texto: text }) : text;
    const event = (delta: object, finish_reason: string | null = null) =>
      'data: ' + JSON.stringify({ model, choices: [{ index: 0, delta, finish_reason }] }) + '\n\n';
    return r.fulfill({
      contentType: 'text/event-stream',
      body:
        event({ content: content.slice(0, -12) }) +
        event({ content: content.slice(-12) }) +
        event({}, 'stop') +
        'data: [DONE]\n\n',
    });
  });
  return { posts, gets: () => gets };
}

test('grifo é opcional: só um bloco final indica trechos literais; as marcas não são parte da resposta', () => {
  expect(highlightFooter(body)).toEqual({ text: body, notes: [] });
  const parsed = highlightFooter(marked);
  expect(parsed).toEqual({ text: body, notes: footer });
  expect(highlightFooter(body + '\n' + footer[0])).toEqual({ text: body, notes: [footer[0]] });
  expect(
    locateHighlights(body, parsed.notes)?.map((r) => [r.tone, body.slice(r.start, r.end)]),
  ).toEqual(['ideia', 'passo', 'exemplo', 'alerta'].map((tone, i) => [tone, chosen[i]]));
  const mixed = 'Cabeçalho\r\n\r\n```text\r\n::grifo exemplo: isto é literal\r\n```';
  expect(highlightFooter(mixed + '\r\n\r\n' + footer.join('\r\n') + '\r\n').text).toBe(mixed);
  for (const literal of [
    mixed,
    body + '\n\n::grifo ideia: exemplo\nMais conteúdo.',
    '```texto\nverbatim\n\n::grifo ideia: verbatim',
    '$$\nvalor\n\n::grifo alerta: valor',
  ])
    expect(highlightFooter(literal)).toEqual({ text: literal, notes: [] });
  expect(
    locateHighlights(body, [
      '::grifo __proto__: uma escala',
      '::grifo var(--cor): régua',
      '::grifo alerta: texto inventado',
      '::grifo passo: distância',
    ]),
  ).toBeUndefined();
});

test('limites visuais: quatro trechos, um por bloco, até 96 caracteres e no máximo um terço; registro antigo ou danificado continua legível', () => {
  const more = body + '\n\nPor fim, confirme o resultado com outro mapa de referência.';
  const marks = locateHighlights(more, [
    ...footer,
    '::grifo alerta: representar no papel',
    '::grifo exemplo: outro mapa',
  ]);
  expect(marks?.map((r) => more.slice(r.start, r.end))).toEqual(chosen);
  expect(locateHighlights('tudo', ['::grifo ideia: tudo'])).toBeUndefined();
  const big = 'x'.repeat(97);
  expect(locateHighlights(big + ' ' + body, ['::grifo ideia: ' + big])).toBeUndefined();
  const t: ChatTurn = {
    kind: 'livre',
    ask: 'Como ler mapas?',
    reply: more,
    aiMode: 'auto',
    device: false,
    schoolStamp: '',
    highlights: marks,
  };
  expect(readTurn(t)).toEqual(t);
  const archive = pack(Array.from({ length: pageSize }, () => t));
  expect(openPage(archive!)?.[0]).toEqual(t);
  const clean = { ...t };
  delete clean.highlights;
  expect(readTurn(clean)).toEqual(clean);
  expect(
    readTurn({
      ...t,
      highlights: [
        { tone: 'url(x)', start: 0, end: 3 },
        { tone: 'ideia', start: -2, end: 4 },
        { tone: 'passo', start: 0, end: 4000 },
      ],
    }),
  ).toEqual(clean);
  expect(
    readHighlights([{ tone: 'ideia', start: 1, end: 4 }], '🌿 Plano de estudo em cinco etapas.'),
  ).toBeUndefined();
});

test('SSE: quatro cores em prosa, negrito e lista; cópia, leitura, memória e histórico mantêm o texto limpo', async ({
  page,
}) => {
  const net = await mock(page, [marked, 'As duas medidas usam a mesma unidade.']);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (s: string) => {
          document.documentElement.dataset.copied = s;
          return Promise.resolve();
        },
      },
    }),
  );
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto('/#/assistente');
  await page.getByLabel('Modo de IA').selectOption('rapido');
  await send(page, 'Como interpretar a escala de um mapa?');
  const first = page.locator('.chat-reply').first(),
    marks = first.locator('mark');
  await expect(marks).toHaveText(chosen);
  await expect(first.locator('strong mark')).toHaveText(chosen[0]);
  await expect(first.locator('ol li mark')).toHaveCount(2);
  const styles = await marks.evaluateAll((ms) =>
    ms.map((m) => getComputedStyle(m).backgroundColor),
  );
  expect(new Set(styles).size).toBe(4);
  await expect(first.getByRole('group', { name: 'Significado dos destaques' })).toContainText(
    'Próximo passo',
  );
  await first.getByRole('button', { name: 'Copiar resposta' }).click();
  expect(await page.locator('html').getAttribute('data-copied')).toBe(body);
  expect((await getBook(page))[0].turns[0].reply).toBe(body);
  await page.reload();
  await expect(marks).toHaveText(chosen);
  await expect(first.locator('[data-ink-flow]')).toHaveCount(0);
  await first.getByRole('button', { name: 'Abrir leitor' }).click();
  const reader = page.getByRole('dialog', { name: 'Leitor de respostas' });
  await expect(reader.locator('mark')).toHaveText(chosen);
  await reader.getByRole('button', { name: 'Ver original' }).click();
  await expect(reader.locator('.output-literal')).toHaveText(body, { useInnerText: true });
  const wait = page.waitForEvent('download');
  await reader.getByRole('button', { name: 'Baixar parte em Markdown' }).click();
  expect(await readFile((await (await wait).path())!, 'utf8')).toBe(body + '\n');
  await reader.getByRole('button', { name: 'Fechar leitor' }).click();
  await send(page, 'E agora?');
  const last = page.locator('.chat-reply').last();
  await expect(last).toContainText('As duas medidas');
  await expect(last.locator('mark,.reply-highlight-key')).toHaveCount(0);
  expect(net.posts[0].messages[0].content).toContain('::grifo ideia: trecho exato');
  expect(net.posts[1].messages.filter((m) => m.role === 'assistant')).toEqual([
    { role: 'assistant', content: body },
  ]);
  expect(net.posts).toHaveLength(2);
  expect(net.gets()).toBe(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('canal JSON: a própria IA escolhe os trechos, sem post extra nem realce automático por palavras-chave', async ({
  page,
}) => {
  const text =
    'Para observar o movimento do céu, escolha primeiro um ponto de referência na linha do horizonte.';
  const net = await mock(page, [text + '\n\n::grifo passo: ponto de referência', text], true);
  await page.goto('/#/assistente');
  await send(page, 'Explique como observar o movimento do céu.');
  await expect(page.locator('.chat-reply mark')).toHaveText('ponto de referência');
  expect(net.posts[0].response_format).toEqual({ type: 'json_object' });
  await send(page, 'Repita a orientação.');
  await expect(page.locator('.chat-reply')).toHaveCount(2);
  await expect(page.locator('.chat-reply').last().locator('mark,.reply-highlight-key')).toHaveCount(
    0,
  );
  expect(net.posts).toHaveLength(2);
});

test('no Pro, a revisão de português não desloca a marca de uma citação nem inventa uma seleção', async ({
  page,
}) => {
  const raw =
    'Na placa está escrito “voce”. Ao citá-la, mantenha o letreiro.\n\nNo mapa, você encontra dois percursos. Concerteza ambos chegam à praça.\n\nNesta bifurcação, nao perca a referência do norte.\n\nUse esta explicação para comparar as rotas.';
  await mock(page, [
    raw +
      '\n\n::grifo exemplo: voce\n::grifo passo: nao perca a referência\n::grifo ideia: explicacao',
  ]);
  await page.goto('/#/assistente');
  await page.getByLabel('Modo de IA').selectOption('pro');
  await send(page, 'Como descrevo o percurso desenhado no mapa?');
  const reply = page.locator('.chat-reply');
  await expect(reply.locator('mark')).toHaveText(['voce', 'não perca a referência']);
  await expect(reply).toContainText('Com certeza ambos');
  await expect(reply.locator('.highlight-key-item')).toHaveText(['Exemplo', 'Próximo passo']);
});

test('resposta rica: só a prosa recebe marca; código, fórmula, link e seus literais não viram marca-texto', async ({
  page,
}) => {
  const rich =
    '## Uma leitura de escala\n\nNa figura, compare **dois segmentos** usando sempre a mesma régua.\n\nO literal `bpm = 80` identifica uma atribuição de código.\n\nA fórmula $T=60/b$ representa o intervalo.\n\n[legenda externa](https://example.invalid/) é apenas uma referência escrita.';
  await mock(page, [
    rich +
      '\n\n::grifo ideia: dois segmentos\n::grifo exemplo: bpm = 80\n::grifo alerta: T=60/b\n::grifo passo: legenda externa',
  ]);
  await page.goto('/#/assistente');
  await send(page, 'Como posso ler uma escala?');
  const reply = page.locator('.chat-reply');
  await expect(reply.locator('strong mark')).toHaveText('dois segmentos');
  await expect(reply.locator('mark')).toHaveCount(1);
  await expect(reply.locator('code')).toContainText('bpm = 80');
  await expect(reply.locator('math')).toHaveCount(1);
  await expect(reply.locator('.highlight-key-item')).toHaveText(['Ideia-chave']);
  await expect(reply).not.toContainText('::grifo');
  await expect(reply.locator('a[href*="example.invalid"]')).toHaveCount(0);
});

test('um arquivo pedido conserva até linhas idênticas à notação interna; a apresentação não muda seus bytes', async ({
  page,
}) => {
  const literal = 'Folha de referência\r\n\r\n::grifo exemplo: referência\r\n';
  const net = await mock(page, [literal]);
  await page.goto('/#/assistente');
  await send(page, 'Entregue em formato de texto a folha de referência.');
  const reply = page.locator('.chat-reply');
  await expect(reply.locator('.content-delivery')).toBeVisible();
  await expect(reply.locator('mark')).toHaveCount(0);
  expect(net.posts[0].messages[0].content).not.toContain('::grifo');
  expect((await getBook(page))[0].turns[0].reply).toBe(literal);
  const wait = page.waitForEvent('download');
  await reply.getByRole('button', { name: 'Baixar resposta-completa.txt' }).click();
  expect(await readFile((await (await wait).path())!, 'utf8')).toBe(literal);
});

test('um grifo pode acompanhar uma explicação com arquivo sem colorir a fonte ou alterar o download', async ({
  page,
}) => {
  const file = 'Linha 1\r\n::grifo ideia: aqui é literal\r\n',
    text =
      'Você pode usar um lembrete para reconhecer esta notação no exemplo abaixo.\r\n\r\n```txt\r\n' +
      file +
      '```';
  await mock(page, [
    text + '\r\n\r\n::grifo passo: usar um lembrete\r\n::grifo alerta: aqui é literal',
  ]);
  await page.goto('/#/assistente');
  await send(page, 'Como reconheço a notação no exemplo?');
  const reply = page.locator('.chat-reply');
  await expect(reply.locator('mark')).toHaveText(['usar um lembrete']);
  await expect(reply.locator('pre code')).toContainText('::grifo ideia: aqui é literal');
  const wait = page.waitForEvent('download');
  await reply
    .getByRole('button', { name: /^Baixar .+\.txt$/ })
    .first()
    .click();
  expect(await readFile((await (await wait).path())!, 'utf8')).toBe(file);
  expect((await getBook(page))[0].turns[0].reply).toBe(text);
});

test('amostra sem IA: chave compacta apenas para as cores usadas; padrões distinguíveis em alto contraste', async ({
  page,
}) => {
  let external = 0;
  await page.route(/^https:\/\//, (r) => {
    external++;
    return r.abort();
  });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/#/assistente/exemplo');
  const sample = page.getByRole('dialog', { name: 'Exemplo de resposta' });
  await expect(sample.locator('mark')).toHaveText(['vermelho, verde e azul', '(186, 48, 18)']);
  await expect(sample.locator('.highlight-key-item')).toHaveText(['Ideia-chave', 'Exemplo']);
  await page.emulateMedia({ forcedColors: 'active' });
  expect(
    await sample
      .locator('mark')
      .evaluateAll((ms) => ms.map((m) => getComputedStyle(m).borderBottomStyle)),
  ).toEqual(['solid', 'dotted']);
  await expect(sample.locator('mark').first()).toHaveAttribute('title', 'Ideia-chave');
  expect(await sample.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  expect((await getBook(page)).length).toBe(0);
  expect(external).toBe(0);
});

test('marcações sem resposta não viram uma troca; uma indicação desconhecida não esconde a prosa', async ({
  page,
}) => {
  const net = await mock(page, [
    '::grifo ideia: ausente',
    'Existem dois caminhos possíveis para este trajeto.\n\n::grifo amarelo-inventado: dois caminhos',
  ]);
  await page.goto('/#/assistente');
  const ask = 'Como escolher um caminho?';
  await send(page, ask);
  await expect(page.locator('.chat-status')).toContainText('não escreveu a resposta');
  await expect(box(page)).toHaveValue(ask);
  await expect(page.locator('.chat-reply')).toHaveCount(0);
  expect(await getBook(page)).toEqual([]);
  await box(page).press('Enter');
  await expect(page.locator('.reply-prose')).toHaveText(
    'Existem dois caminhos possíveis para este trajeto.',
  );
  await expect(page.locator('mark,.reply-highlight-key')).toHaveCount(0);
  expect(net.posts).toHaveLength(2);
});
