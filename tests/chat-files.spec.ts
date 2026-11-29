import { tools, selectTool } from './fixtures/chat-tools';
import { readFile } from 'node:fs/promises';
import { expect, test, type Page, type Route, type Locator } from '@playwright/test';
import { contentFiles, salesSampleUrl } from '../src/assistant/output/content';
import { outputMode } from '../src/assistant/output/folio';
import { pageChars } from '../src/assistant/output/limits';
import { openPage, pack, pageSize } from '../src/assistant/memory/pages';
import { readTurn, type ChatTurn } from '../src/assistant/turn';
import type { AIMessage } from '../src/assistant/provider';

const ask = 'Crie um site de página de vendas em html',
  model = 'conteudo-simulado',
  origin = 'https://oai.aihorde.net/v1';
const key = 'sistema-prisma:assistente:v1:estudo-livre:conversas';
const card = (params: string[]) => ({
  id: model,
  owned_by: 'aihorde',
  context_length: 16384,
  top_provider: { max_completion_tokens: 4096 },
  x_horde: { workers: 2, queued: 0 },
  supported_parameters: params,
});
const box = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const reply = (p: Page) => p.locator('.chat-reply').last();
const send = async (p: Page, ask: string) => {
  await box(p).fill(ask);
  await box(p).press('Enter');
};
const history = (p: Page) => p.evaluate((k) => sessionStorage.getItem(k), key);
type Body = {
  messages: AIMessage[];
  model: string;
  max_tokens: number;
  tools?: unknown;
  response_format?: unknown;
};
const completion = (
  content: string | null,
  finish_reason = 'stop',
  message: object = {},
  choice: object = {},
) => ({
  model,
  choices: [{ finish_reason, message: { role: 'assistant', content, ...message }, ...choice }],
});
const event = (delta: object, finish_reason: string | null = null) =>
  'data: ' + JSON.stringify({ model, choices: [{ index: 0, delta, finish_reason }] }) + '\n\n';
const done = 'data: [DONE]\n\n';
async function mock(
  p: Page,
  response: (r: Route, n: number) => Promise<unknown>,
  params = ['tools', 'response_format'],
) {
  const posts: Body[] = [],
    unexpected: string[] = [];
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.href === origin + '/models') return r.fulfill({ json: { data: [card(params)] } });
    if (u.href === origin + '/chat/completions') {
      posts.push(r.request().postDataJSON());
      return response(r, posts.length);
    }
    if (
      u.protocol.startsWith('http') &&
      (u.hostname !== '127.0.0.1' || u.pathname === '/figura-do-arquivo.svg')
    ) {
      unexpected.push(u.href);
      return r.abort();
    }
    return r.continue();
  });
  return { posts, unexpected };
}
async function bytes(p: Page, button: Locator, name: string) {
  const wait = p.waitForEvent('download');
  await button.click();
  const d = await wait;
  expect(d.suggestedFilename()).toBe(name);
  return readFile((await d.path())!, 'utf8');
}
const fileButton = (p: Page, name: string) =>
  reply(p).getByRole('button', { name: 'Baixar ' + name, exact: true });

test('o formato explícito não trata toda menção a HTML como pedido de site; Saída prevalece', () => {
  for (const text of [
    ask,
    'Escreva uma landing page para vender cerâmica.',
    'Quero uma carta.',
    'Faça em .csv',
    'Devolva no formato JSON',
    'Responda somente em texto',
    'Gere um arquivo para meu editor.',
  ])
    expect(outputMode('direct', text)).toBe('content');
  for (const text of [
    'O que é HTML?',
    'Explique a diferença entre um arquivo HTML e um XML.',
    'Crie um quiz sobre HTML.',
    'Crie um miniapp em HTML para variar o tempo.',
    'Quanto custa se eu mudar o total?',
  ])
    expect(outputMode('direct', text)).toBe('direct');
  expect(outputMode('page', ask)).toBe('page');
  expect(outputMode('content', 'Crie um miniapp.')).toBe('content');
});

test('os arquivos preservam bytes, prosa e limites de cercas; nome e extensão não vêm de um caminho do modelo', () => {
  const json = ' { "texto": "voce", "tool": "apenas dado" } \n';
  expect(contentFiles(json)).toEqual({
    files: [{ name: 'dados.json', text: json }],
    standalone: true,
  });
  expect(contentFiles('um site deve ter um título', ask).files).toEqual([]);
  expect(contentFiles('```html\n<html>')).toEqual({ files: [], standalone: false });
  expect(contentFiles('  ```texto\r\n  voce\r\n\r\n```\r\n')).toEqual({
    standalone: true,
    files: [{ name: 'resposta.txt', text: '  voce\r\n\r\n' }],
  });
  const longer = '````md\n```js\nlet a=1;\n```\n````';
  expect(contentFiles(longer).files).toEqual([
    { name: 'documento.md', text: '```js\nlet a=1;\n```\n' },
  ]);
  const mixed =
    'Notas antes\n~~~csv\r\nA,B\r\n1,2\r\n~~~\n```../../nome.exe\nconteúdo\n```\nDepois';
  expect(contentFiles(mixed)).toEqual({
    standalone: false,
    files: [
      { name: 'dados.csv', text: 'A,B\r\n1,2\r\n' },
      { name: 'resposta.txt', text: 'conteúdo\n' },
    ],
  });
  for (const [text, request, name] of [
    ['item;valor\nsal;2', 'Devolva em CSV', 'dados.csv'],
    ['# Guia\n\nPrimeira parte.', 'Em Markdown', 'documento.md'],
    ['def ola():\n    return "nao"', 'Faça em Python', 'programa.py'],
  ])
    expect(contentFiles(text, request).files).toEqual([{ name, text }]);
  const many = '~~~css\na{color:black}\n~~~\n'.repeat(10);
  const { files, standalone } = contentFiles(many);
  expect(files).toHaveLength(8);
  expect(new Set(files.map((f) => f.name)).size).toBe(8);
  expect(standalone).toBe(false);
});

test('arquivo longo sobrevive à rotação da memória; marcador da entrega nunca combina com uma interface ou caderno', () => {
  const t: ChatTurn = {
    kind: 'livre',
    ask,
    aiMode: 'auto',
    device: false,
    schoolStamp: '',
    asContent: true,
    reply: 'á'.repeat(pageChars),
  };
  expect(readTurn(t)).toEqual(t);
  for (const change of [
    { asContent: undefined },
    { asContent: 'true' },
    { folio: {} },
    { view: {} },
    { readings: {} },
    { textFor: 'mapa' },
    { reply: t.reply + '!' },
  ])
    expect(readTurn({ ...t, ...change })).toBeNull();
  const block = pack(Array.from({ length: pageSize }, () => t));
  expect(openPage(JSON.parse(JSON.stringify(block)))?.[0]).toEqual(t);
});

test('pedido real em português: HTML longo via SSE, download, cópia e leitor após recarga, sem executar o documento', async ({
  page,
}) => {
  const source =
    '<!doctype html>\r\n<html lang="pt-BR"><title>Canecas da feira</title><body>\r\n' +
    '<h1>Canecas da feira</h1><button>Escolher a caneca</button><img alt="" src="/figura-do-arquivo.svg"><script>document.title="Página de canecas"</script>\r\n' +
    '<p>voce, nao — a grafia faz parte do arquivo.</p>\r\n'.repeat(128) +
    '</body></html>\r\n';
  const wire = '```html\r\n' + source + '```';
  expect(wire.length).toBeGreaterThan(6000);
  const { posts, unexpected } = await mock(page, (r) =>
    r.fulfill({
      contentType: 'text/event-stream',
      body:
        event({ content: wire.slice(0, 41) }) +
        event({ content: wire.slice(41) }) +
        event({}, 'stop') +
        done,
    }),
  );
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (s: string) => (document.documentElement.dataset.copied = s) },
      configurable: true,
    }),
  );
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/#/assistente');
  await box(page).fill(ask);
  const web = (await tools(page)).getByRole('button', { name: /Pesquisa na web Pausada/ });
  await expect(web).toBeDisabled();
  await expect(web).toHaveAttribute('title', 'Pesquisa na web: pausada para gerar conteúdo');
  await selectTool(page, 'Contexto da mensagem');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('sem ferramentas');
  await dialog.getByText('Ver as mensagens de base').click();
  const preview = JSON.parse(await dialog.getByLabel('Mensagens do envio à IA').innerText());
  expect(posts).toHaveLength(0);
  await page.keyboard.press('Escape');
  await box(page).press('Enter');
  const button = fileButton(page, 'index.html');
  await expect(button).toBeVisible();
  expect(posts).toHaveLength(1);
  expect(posts[0].messages).toEqual(preview);
  expect(posts[0].messages.at(-1)?.content).toBe(ask);
  expect(posts[0].messages[0].content).toContain('arquivo HTML completo');
  expect(posts[0].messages[0].content).not.toMatch(/até (?:45|100) palavras/);
  expect(posts[0].tools).toBeUndefined();
  expect(posts[0].response_format).toBeUndefined();
  expect(posts[0].max_tokens).toBe(2048);
  expect(await bytes(page, button, 'index.html')).toBe(source);
  await page.getByRole('button', { name: 'Copiar arquivo' }).click();
  expect(await page.locator('html').getAttribute('data-copied')).toBe(source);
  expect(await history(page)).toBeTruthy();
  const turn = JSON.parse((await history(page))!)[0].turns[0];
  expect(turn.reply).toBe(wire);
  expect(turn.asContent).toBe(true);
  expect(turn.view).toBeUndefined();
  await page.reload();
  await expect(fileButton(page, 'index.html')).toBeVisible();
  await expect(page.locator('iframe,.gen-view')).toHaveCount(0);
  await expect(reply(page).getByRole('button', { name: 'Escolher a caneca' })).toHaveCount(0);
  await reply(page).getByRole('button', { name: 'Abrir leitor' }).click();
  expect(
    await bytes(
      page,
      page.getByRole('dialog').getByRole('button', { name: 'Baixar index.html' }),
      'index.html',
    ),
  ).toBe(source);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(posts).toHaveLength(1);
  expect(unexpected).toEqual([]);
});

test('Saída manual é só para um envio: prosa completa continua texto e o próximo pedido pode receber interface', async ({
  page,
}) => {
  const prose = '  A margem da folha\nfica para voce desenhar.\n';
  const { posts } = await mock(page, (r, n) =>
    r.fulfill({ json: completion(n === 1 ? prose : 'Podemos começar com duas cores.') }),
  );
  await page.goto('/#/assistente');
  await box(page).fill('Duas linhas livres.');
  await selectTool(page, 'Saída da mensagem');
  await page.getByRole('button', { name: /^Texto ou arquivo/ }).click();
  await expect(box(page)).toHaveValue('Duas linhas livres.');
  expect(posts).toHaveLength(0);
  await box(page).press('Enter');
  expect(
    await bytes(page, fileButton(page, 'resposta-completa.txt'), 'resposta-completa.txt'),
  ).toBe(prose);
  await send(page, 'Que cores combinam?');
  await expect(reply(page)).toContainText('duas cores');
  expect(posts[0].tools).toBeUndefined();
  expect(posts[1].tools).toBeDefined();
  expect(posts).toHaveLength(2);
});

test('resposta com prosa e blocos diferentes: baixar cada fonte ou todo o texto sem rótulos dentro dos arquivos', async ({
  page,
}) => {
  const wire =
    'Segue o exemplo.\n```csv\nnome,valor\nPapel,12\n```\nEstilo:\n~~~css\np { color: green; }\n~~~\nUse a primeira linha como cabeçalho.';
  const { posts } = await mock(page, (r) => r.fulfill({ json: completion(wire) }), []);
  await page.goto('/#/assistente');
  await send(page, 'Gere um arquivo CSV e outro CSS com uma explicação.');
  for (const [name, data] of [
    ['dados.csv', 'nome,valor\nPapel,12\n'],
    ['estilos.css', 'p { color: green; }\n'],
    ['resposta-completa.txt', wire],
  ])
    expect(await bytes(page, fileButton(page, name), name)).toBe(data);
  await expect(reply(page)).toContainText('Use a primeira linha');
  expect(posts).toHaveLength(1);
});

test('um worker JSON pode entregar prosa ou fonte fora do envelope; um envelope quebrado continua sem capacidades', async ({
  page,
}) => {
  const html = '<!doctype html><html><h1>Outra edição</h1></html>';
  const answers = [
    'Você pode comparar as duas folhas.',
    html,
    JSON.stringify('Dois materiais podem ter texturas diferentes.'),
    '{"tool":"miniapp","props":{"titulo":"MARCA-INCOMPLETA"',
    'Antes: {"titulo":"MARCA-INCOMPLETA"',
  ];
  const { posts } = await mock(
    page,
    (r, n) =>
      r.fulfill({
        contentType: 'text/event-stream',
        body: event({ content: answers[n - 1] }) + event({}, 'stop') + done,
      }),
    ['response_format'],
  );
  await page.goto('/#/assistente');
  await send(page, 'Qual material serve?');
  await expect(reply(page)).toContainText(answers[0]);
  await send(page, 'E como ficaria?');
  expect(await bytes(page, fileButton(page, 'index.html'), 'index.html')).toBe(html);
  await send(page, 'E a textura?');
  await expect(reply(page)).toContainText('Dois materiais podem ter texturas diferentes.');
  for (const q of ['Faça outra comparação.', 'E de outra maneira?']) {
    await send(page, q);
    await expect(page.locator('.chat-status')).toContainText('ler a resposta');
    await expect(page.getByRole('button', { name: 'Gerar como texto ou arquivo' })).toBeVisible();
    await expect(page.locator('iframe,.gen-view')).toHaveCount(0);
    expect(await history(page)).not.toContain('MARCA-INCOMPLETA');
  }
  expect(posts.every((b) => !!b.response_format && !b.tools)).toBe(true);
  expect(posts).toHaveLength(5);
});

const call = {
  id: 'item-1',
  type: 'function',
  function: { name: 'miniapp', arguments: '{"html":"ARGUMENTO-REJEITADO' },
};
test('aproveita apenas o texto independente de uma chamada malformada concluída, nunca o argumento nem uma recusa', async ({
  page,
}) => {
  const prose = 'Para começar, compare as três cores no papel.';
  const { posts } = await mock(
    page,
    (r, n) =>
      r.fulfill({
        json: completion(prose, 'tool_calls', {
          tool_calls: [call],
          ...(n === 2 ? { refusal: 'recusado' } : {}),
        }),
      }),
    ['tools'],
  );
  await page.goto('/#/assistente');
  await send(page, 'Quero praticar uma mistura.');
  await expect(reply(page)).toContainText(prose);
  expect(await history(page)).not.toContain('ARGUMENTO-REJEITADO');
  await send(page, 'E outro tom?');
  await expect(page.locator('.chat-status')).toContainText('não liberou');
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  await expect(page.locator('iframe,.gen-view')).toHaveCount(0);
  expect(posts).toHaveLength(2);
});

test('sem texto aproveitável, Gerar como texto ou arquivo usa orçamento completo sem repetir dados descartados', async ({
  page,
}) => {
  const { posts } = await mock(page, (r, n) =>
    r.fulfill({
      json:
        n === 1
          ? completion('RESPOSTA-ANTIGA')
          : n === 2
            ? completion(null, 'tool_calls', { tool_calls: [call] })
            : completion('```python\ndef cor():\n    return "azul"\n```'),
    }),
  );
  await page.goto('/#/assistente');
  await send(page, 'Um assunto anterior.');
  await expect(reply(page)).toContainText('RESPOSTA-ANTIGA');
  const ask = 'Quero um contador de cores.';
  await box(page).fill(ask);
  await selectTool(page, 'Contexto da mensagem');
  await page.getByLabel(/Incluir meu estudo no aparelho/).check();
  await page.keyboard.press('Escape');
  await box(page).press('Enter');
  const alternative = page.getByRole('button', { name: 'Gerar como texto ou arquivo' });
  await expect(alternative).toBeVisible();
  expect(posts).toHaveLength(2);
  expect(JSON.stringify(posts[1])).toContain('estudo_no_aparelho');
  await expect(box(page)).toHaveValue(ask);
  await selectTool(page, 'Contexto da mensagem');
  const dlg = page.getByRole('dialog');
  await dlg.getByText('Ver a base de Gerar como texto ou arquivo').click();
  const preview = JSON.parse(
    await dlg.getByRole('region', { name: 'Mensagens da tentativa sem interface' }).innerText(),
  );
  await page.keyboard.press('Escape');
  await alternative.click();
  await expect(fileButton(page, 'programa.py')).toBeVisible();
  expect(posts).toHaveLength(3);
  expect(posts[2]).toMatchObject({ max_tokens: 2048, messages: preview });
  expect(posts[2].tools).toBeUndefined();
  expect(posts[2].response_format).toBeUndefined();
  expect(JSON.stringify(posts[2])).not.toMatch(
    /estudo_no_aparelho|RESPOSTA-ANTIGA|ARGUMENTO-REJEITADO/,
  );
  expect(await history(page)).not.toContain('ARGUMENTO-REJEITADO');
  expect(posts[2].messages.at(-1)?.content).toBe(ask);
});

test('corte, ausência de DONE, outra ferramenta, vários resultados, excesso e modelo estranho não viram arquivos', async ({
  page,
}) => {
  const raw = '<!doctype html><html>MARCA-NAO-PUBLICAR</html>';
  const choices = [
    completion(raw, 'stop', {}, { native_finish_reason: 'max_tokens' }),
    completion(raw, 'stop', { tool_calls: [call] }),
    { model, choices: [...completion(raw).choices, ...completion(raw).choices] },
    completion('x'.repeat(pageChars + 1)),
    { ...completion(raw), model: 'outro' },
  ];
  const { posts } = await mock(page, (r, n) =>
    n <= choices.length
      ? r.fulfill({ json: choices[n - 1] })
      : r.fulfill({
          contentType: 'text/event-stream',
          body: event({ content: raw }) + event({}, 'stop'),
        }),
  );
  await page.goto('/#/assistente');
  for (const [i, reason] of [
    'limite de saída',
    'resposta de texto válida',
    'modelo solicitado',
    'tamanho incompatível',
    'modelo solicitado',
    'transmissão foi interrompida',
  ].entries()) {
    const text = ask + ' ' + i;
    await send(page, text);
    await expect(page.locator('.chat-status')).toContainText(reason);
    await expect(box(page)).toHaveValue(text);
    await expect(page.locator('iframe,.chat-reply,.content-delivery')).toHaveCount(0);
    expect(posts).toHaveLength(i + 1);
  }
  expect(await history(page)).toBeNull();
});

test('na entrega de dados, até um JSON com nome de ferramenta é um arquivo literal e nunca um controle', async ({
  page,
}) => {
  const json =
    '  {"tool":"calculadora","props":{"titulo":"Escala","resumo":"Exemplo","a":4,"b":25,"operacao":"multiplicar"}}\n';
  const { posts } = await mock(page, (r) => r.fulfill({ json: completion(json) }));
  await page.goto('/#/assistente');
  await send(page, 'Escreva em JSON um exemplo de entrada.');
  expect(await bytes(page, fileButton(page, 'dados.json'), 'dados.json')).toBe(json);
  await expect(page.locator('.gen-view, iframe')).toHaveCount(0);
  expect(JSON.parse((await history(page))!)[0].turns[0]).not.toHaveProperty('view');
  expect(posts[0].response_format).toBeUndefined();
  expect(posts[0].tools).toBeUndefined();
});

test('cancelamento e revogação no final não publicam o arquivo nem disponibilizam seus bytes', async ({
  page,
}) => {
  const privateKey = key.replace('estudo-livre', 'arquivo-teste');
  let revoked = false,
    denied = 0,
    release = () => {};
  const { posts } = await mock(page, async (r) => {
    await new Promise<void>((done) => (release = done));
    await r.fulfill({ json: completion('<html>RESTRITO-NAO-PUBLICAR</html>') }).catch(() => {});
  });
  await page.route('**/api/escola/sessao', (r) => {
    if (revoked && r.request().headers()['x-prisma-pessoa']) {
      denied++;
      return r.fulfill({ status: 403, json: { error: 'Acesso revogado.' } });
    }
    return r.fulfill({
      json: {
        me: revoked ? null : { id: 'arquivo-teste', role: 'familia', name: 'Família de teste' },
      },
    });
  });
  await page.goto('/#/assistente');
  await send(page, 'Crie um site para o grupo.');
  await expect.poll(() => posts.length).toBe(1);
  await page.getByRole('button', { name: 'Cancelar espera' }).click();
  release();
  await expect(page.locator('.chat-status')).toContainText('cancelada');
  await expect(box(page)).toHaveValue('Crie um site para o grupo.');
  await box(page).press('Enter');
  await expect.poll(() => posts.length).toBe(2);
  revoked = true;
  release();
  await expect.poll(() => denied).toBeGreaterThan(0);
  await expect(page.locator('.chat-rail-bottom')).toContainText('Estudo livre');
  await expect(page.locator('.content-delivery,.chat-reply,iframe')).toHaveCount(0);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), privateKey)).toBeNull();
  expect(await history(page)).toBeNull();
  expect(posts).toHaveLength(2);
});

test('sem modelo, o exemplo baixado é local e identificado, nunca uma resposta inventada da IA', async ({
  page,
}) => {
  let posts = 0;
  await page.route(origin + '/models', (r) => r.fulfill({ json: { data: [] } }));
  await page.route(origin + '/chat/completions', (r) => {
    posts++;
    return r.abort();
  });
  await page.goto('/#/assistente');
  await send(page, ask);
  const link = page.getByRole('link', { name: 'Baixar modelo de página de vendas em HTML' });
  await expect(link).toBeVisible();
  expect(await bytes(page, link, 'pagina-de-vendas.html')).toBe(
    await readFile('public' + salesSampleUrl, 'utf8'),
  );
  await expect(box(page)).toHaveValue(ask);
  expect(posts).toBe(0);
  expect(await history(page)).toBeNull();
});

test('página de vendas autônoma: oferta ilustrativa, âncoras, amostra editável e impressão no celular', async ({
  page,
}) => {
  const external: string[] = [];
  await page.route('**/*', (r) => {
    if (new URL(r.request().url()).hostname !== '127.0.0.1') {
      external.push(r.request().url());
      return r.abort();
    }
    return r.continue();
  });
  await page.addInitScript(
    () =>
      (window.print = () => {
        document.documentElement.dataset.printed = 'yes';
      }),
  );
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(salesSampleUrl);
  await expect(page).toHaveTitle(/Caderno de Ideias/);
  await page.getByRole('link', { name: /Conhecer a oferta/ }).click();
  await expect(page).toHaveURL(/#oferta$/);
  await page.getByText('Conferir o pedido', { exact: true }).click();
  await expect(page.locator('.order details')).toContainText('não processa pagamentos');
  await page.getByRole('link', { name: 'experimentar e imprimir a amostra' }).click();
  await page.getByLabel('Qual é a sua ideia?').fill('Oficina de aquarela');
  await page.getByRole('button', { name: 'Imprimir esta folha' }).click();
  expect(await page.locator('html').getAttribute('data-printed')).toBe('yes');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.sheet')).toBeVisible();
  await expect(page.locator('#oferta')).toBeHidden();
  expect(external).toEqual([]);
});
