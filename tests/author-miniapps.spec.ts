import { selectTool } from './fixtures/chat-tools';
import { expect, test, type Page, type Route } from '@playwright/test';
import { radio, radioAsk, fita, fitaAsk } from './fixtures/author-programs';
import { readFields, checkDocument } from '../src/assistant/generative/miniDocument';
import { readResult } from '../src/assistant/generative/Scene';
import { decodeView, interfaceTools } from '../src/assistant/generative/tools';
import { readView } from '../src/assistant/generative/schema';
import { toolStream, projectStructure } from '../src/assistant/generative/stream';
import {
  authorJsonGuide,
  interfaceInstruction,
  instructions,
  jsonGuide,
} from '../src/assistant/generative/kinds';
import { readCards, selectRoute } from '../src/assistant/modelRoute';

const origin = 'https://oai.aihorde.net/v1',
  model = 'autoria-teste',
  key = 'sistema-prisma:assistente:v1:estudo-livre:conversas';
const box = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const send = async (p: Page, q: string) => {
  await box(p).fill(q);
  await box(p).press('Enter');
};
const complete = (message: object, finish_reason = 'stop') => ({
  model,
  choices: [{ finish_reason, message: { role: 'assistant', ...message } }],
});
const call = (name: string, props: unknown) => ({
  type: 'function',
  id: 'programa',
  function: { name, arguments: JSON.stringify(props) },
});
const jsonApp = (props: unknown) =>
  complete({ content: JSON.stringify({ tool: 'miniapp', props }) });
const nativeApp = (props: unknown) =>
  complete({ tool_calls: [call('miniapp', props)], content: null }, 'tool_calls');
const event = (delta: object, finish_reason: string | null = null) =>
  'data: ' + JSON.stringify({ model, choices: [{ index: 0, delta, finish_reason }] }) + '\n\n';
const sse = (props: unknown, format: string) => {
  const c = call('miniapp', props),
    s = format === 'tools' ? c.function.arguments : JSON.stringify({ tool: 'miniapp', props }),
    p = Math.floor(s.length / 2);
  return format === 'tools'
    ? event({
        tool_calls: [{ ...c, index: 0, function: { name: 'miniapp', arguments: s.slice(0, p) } }],
      }) +
        event({ tool_calls: [{ index: 0, function: { arguments: s.slice(p) } }] }) +
        event({}, 'tool_calls') +
        'data: [DONE]\n\n'
    : event({ content: s.slice(0, p) }) +
        event({ content: s.slice(p) }) +
        event({}, 'stop') +
        'data: [DONE]\n\n';
};
type Body = {
  messages: { role: string; content: string }[];
  tools?: { function: { name: string; description: string } }[];
  response_format?: unknown;
  tool_choice?: unknown;
};
async function setup(
  p: Page,
  features: string[],
  deliver: (r: Route, n: number) => Promise<void>,
  context = 16384,
) {
  const posts: Body[] = [],
    unexpected: string[] = [],
    errors: string[] = [];
  let catalogs = 0;
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.href === origin + '/models') {
      catalogs++;
      return r.fulfill({
        json: {
          data: [
            {
              id: model,
              owned_by: 'aihorde',
              context_length: context,
              top_provider: { max_completion_tokens: 4096 },
              x_horde: { workers: 1 },
              supported_parameters: features,
            },
          ],
        },
      });
    }
    if (u.href === origin + '/chat/completions') {
      posts.push(r.request().postDataJSON());
      return deliver(r, posts.length);
    }
    if (u.protocol.startsWith('http') && u.hostname !== '127.0.0.1') {
      unexpected.push(u.href);
      return r.abort();
    }
    return r.continue();
  });
  return { posts, unexpected, errors, catalogs: () => catalogs };
}

test('contrato de autoria: novos controles têm opções e tamanhos limitados tanto no documento como no instantâneo', async () => {
  const d = checkDocument(radio);
  expect([...d.fields.keys()]).toEqual(['pautas', 'duracao', 'vinheta']);
  expect(d.html).toContain('maxlength="640"');
  const v = { pautas: 'um\ndois', duracao: '4', vinheta: 'true' };
  expect(readFields(v, d.fields)).toBe(true);
  for (const invalid of [
    { ...v, pautas: 's'.repeat(641) },
    { ...v, duracao: '8' },
    { ...v, vinheta: true },
    { ...v, outra: 'oi' },
    { vinheta: 'false' },
  ])
    expect(readFields(invalid, d.fields)).toBe(false);
  for (const html of [
    '<textarea id="notas"></textarea>',
    '<button id="salvar"></button>',
    '<select id="n" aria-label="Número"></select>',
    '<select id="n" aria-label="Número"><option value="1">Um</option><option value="1">Outro</option></select>',
    '<option value="fora">Fora da lista</option>',
    '<textarea id="escrever" aria-label="Notas">' + 'a'.repeat(641) + '</textarea>',
    '<input id="imagem" type="file" aria-label="Imagem">',
  ])
    await expect(
      decodeView('miniapp', { ...radio, html: html + '<output></output>' }),
    ).rejects.toThrow();
  const { author, authorChars, chars } = await interfaceTools();
  expect(author.map((t) => t.function.name)).toEqual(['miniapp']);
  expect(authorChars).toBe(JSON.stringify(author).length);
  expect(authorChars).toBeLessThan(chars / 6);
  expect(authorJsonGuide).toContain('function atualizar');
  expect(authorJsonGuide).not.toContain('desconto(');
  const cards = readCards([
    {
      id: model,
      owned_by: 'aihorde',
      context_length: 16384,
      top_provider: { max_completion_tokens: 3072 },
      supported_parameters: ['tools'],
      x_horde: { workers: 1 },
    },
  ]);
  expect(selectRoute(cards, 1200, { aiMode: 'pro', task: 'interface' }, true, chars)?.tokens).toBe(
    3072,
  );
  expect(selectRoute(cards, 1200, { aiMode: 'pro' }, true)?.tokens).toBe(1024);
});

test('resultado é dado: linhas retangulares, textos limitados e ações de identidade própria', () => {
  const table = { colunas: ['Nome', 'Total'], linhas: [['Lua', 2]] },
    acao = { id: 'voltar', rotulo: 'Voltar' };
  expect(
    readResult(JSON.stringify({ texto: 'Dois resultados', tabela: table, acoes: [acao] })),
  ).toMatchObject({ tabela: table });
  expect(readResult(JSON.stringify('Antigo'))).toBe('Antigo');
  for (const extra of [
    { tabela: { ...table, linhas: [['sem total']] } },
    { tabela: { ...table, linhas: Array(13).fill(['a', 2]) } },
    { tabela: { ...table, linhas: [['a', {}]] } },
    { tabela: { colunas: [], linhas: [] } },
    { acoes: [acao, acao] },
    { acoes: [{ ...acao, id: 'inicio' }] },
    { acoes: [{ ...acao, id: 'guardar' }] },
    { acoes: [{ ...acao, rotulo: ' ' }] },
    { acoes: [{ ...acao, url: '/destino' }] },
    { html: '<b>Linha</b>' },
  ])
    expect(() =>
      readResult(JSON.stringify({ texto: 'Novo', ...extra }), new Set(['guardar'])),
    ).toThrow();
});

test('grade inventada na resposta SSE nativa: lote de pautas, duração, vinheta, limite e retirada local', async ({
  page,
}) => {
  const m = await setup(page, ['tools'], (r) =>
    r.fulfill({ contentType: 'text/event-stream', body: sse(radio, 'tools') }),
  );
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/#/assistente');
  await send(page, radioAsk);
  const root = page.locator('.gen-app'),
    f = root.frameLocator('iframe'),
    out = f.locator('output');
  await expect(out).toHaveText('0 de 15 minutos. Restam 15.');
  await expect(page.locator('[data-app-id]')).toHaveCount(0);
  const b = m.posts[0];
  expect(b.messages[0].content).toContain(interfaceInstruction.trim());
  expect(b.messages.at(-1)?.content).toBe(radioAsk);
  expect(b.tools?.find((t) => t.function.name === 'miniapp')?.function.description).toBe(
    instructions.miniapp,
  );
  expect(b.tool_choice).toBeUndefined();
  expect(b.response_format).toBeUndefined();
  await f.getByRole('button', { name: 'Incluir na grade' }).click();
  await expect(out).toContainText('6 de 15');
  await expect(root.getByRole('row', { name: 'Oficina de som 3 min 6 min' })).toBeVisible();
  await f.getByRole('combobox').selectOption('4');
  await f.getByRole('button', { name: 'Incluir na grade' }).click();
  await expect(out).toContainText('Esse lote não cabe.');
  await f.getByLabel('Pautas, uma por linha').fill('Crônica');
  await f.getByRole('checkbox').uncheck();
  await f.getByRole('button', { name: 'Incluir na grade' }).click();
  await expect(out).toContainText('10 de 15');
  await root.getByRole('button', { name: 'Retirar Oficina de som' }).press('Enter');
  await expect(out).toContainText('7 de 15');
  await expect(root.getByRole('row', { name: 'Crônica 4 min 7 min' })).toBeVisible();
  await expect(root.getByRole('button', { name: 'Retirar Oficina de som' })).toHaveCount(0);
  await expect(root.getByRole('button', { name: 'Retirar Feira da praça' })).toBeFocused();
  expect(await root.locator('iframe').getAttribute('srcdoc')).not.toContain('grade.reduce');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(m.posts).toHaveLength(1);
  expect(m.unexpected).toEqual([]);
  expect(m.errors).toEqual([]);
});

test('um pedido diferente cria outro programa em JSON SSE: escolhas e desenho dependem das jogadas, com desfazer', async ({
  page,
}) => {
  const m = await setup(page, ['response_format'], (r) =>
    r.fulfill({ contentType: 'text/event-stream', body: sse(fita, 'json') }),
  );
  await page.goto('/#/assistente');
  await send(page, fitaAsk);
  const a = page.locator('.gen-app'),
    f = a.frameLocator('iframe'),
    out = f.locator('output');
  await expect(out).toHaveText('0 de 4 selos.');
  await expect(f.locator('button,input,select,textarea')).toHaveCount(0); // All choices come from the program.
  expect(m.posts[0].messages[0].content.startsWith(jsonGuide)).toBe(true);
  await a.getByRole('button', { name: 'Usar Azul' }).click();
  await expect(a.locator('svg.gen-scene circle')).toHaveCount(1);
  await expect(a.getByRole('button', { name: 'Usar Azul' })).toHaveCount(0);
  for (const color of ['Ouro', 'Uva', 'Azul'])
    await a.getByRole('button', { name: 'Usar ' + color }).click();
  await expect(out).toHaveText('Fita completa!');
  await expect(a.locator('svg.gen-scene circle')).toHaveCount(4);
  await a.getByRole('button', { name: 'Desfazer selo' }).click();
  await expect(out).toHaveText('3 de 4 selos.');
  await a.getByRole('button', { name: 'Nova fita' }).click();
  await expect(out).toHaveText('0 de 4 selos.');
  expect(m.posts).toHaveLength(1);
  expect(m.unexpected).toEqual([]);
});

for (const [format, context] of [
  ['tools', 3200],
  ['response_format', 1750],
] as const)
  test(`janela só para autoria em ${format}: uma geração, sem catálogo de IDs, recusa ferramenta não oferecida`, async ({
    page,
  }) => {
    const native = format === 'tools',
      m = await setup(
        page,
        [format],
        (r, n) =>
          r.fulfill({
            json:
              n === 1
                ? native
                  ? nativeApp(fita)
                  : jsonApp(fita)
                : native
                  ? complete({ tool_calls: [call('calculadora', {})] }, 'tool_calls')
                  : complete({ content: JSON.stringify({ tool: 'calculadora', props: {} }) }),
          }),
        context,
      );
    await page.goto('/#/assistente');
    await send(page, 'Crie um jogo de quatro selos sem repetir a cor.');
    await expect(page.frameLocator('iframe').locator('output')).toHaveText('0 de 4 selos.');
    const b = m.posts[0];
    if (native) {
      expect(b.tools?.map((t) => t.function.name)).toEqual(['miniapp']);
      expect(b.response_format).toBeUndefined();
    } else {
      expect(b.tools).toBeUndefined();
      expect(b.messages[0].content.startsWith(authorJsonGuide)).toBe(true);
    }
    expect(JSON.stringify(b)).not.toContain('desconto(');
    await send(page, 'Que tal mudar a regra?');
    await expect(page.locator('.chat-status')).toContainText(/não corresponde/);
    await expect(page.locator('.chat-reply')).toHaveCount(1);
    expect(m.posts).toHaveLength(2);
  });

test('valores e ações de duas instâncias não migram para o contexto, o armazenamento nem outra execução', async ({
  page,
}) => {
  const m = await setup(page, ['tools'], (r) => r.fulfill({ json: nativeApp(radio) }));
  await page.goto('/#/assistente');
  await send(page, radioAsk);
  const apps = page.locator('.gen-app'),
    first = apps.first(),
    f = first.frameLocator('iframe');
  await expect(f.locator('output')).toContainText('0 de 15');
  await f.getByLabel('Pautas, uma por linha').fill('EDIÇÃO_APENAS_AQUI');
  await f.getByRole('button', { name: 'Incluir na grade' }).click();
  await expect(first.getByRole('button', { name: 'Retirar EDIÇÃO_APENAS_AQUI' })).toBeVisible();
  await send(page, 'Quero iniciar uma segunda grade com a mesma duração.');
  const next = apps.nth(1).frameLocator('iframe');
  await expect(next.locator('output')).toContainText('0 de 15');
  await expect(f.locator('output')).toContainText('3 de 15');
  expect(JSON.stringify(m.posts[1].messages)).not.toMatch(
    /EDIÇÃO_APENAS_AQUI|grade\.reduce|tirar_/,
  );
  expect(await page.evaluate((k) => sessionStorage.getItem(k), key)).not.toContain(
    'EDIÇÃO_APENAS_AQUI',
  );
  await page.reload();
  await expect(page.locator('iframe')).toHaveCount(0);
  await first.getByRole('button', { name: 'Executar miniapp' }).click();
  await expect(f.locator('output')).toContainText('0 de 15');
  await expect(first.getByRole('button', { name: /^Retirar / })).toHaveCount(0);
  expect(m.posts).toHaveLength(2);
  expect(m.errors).toEqual([]);
});

test('rajada de botões não perde ações de um programa com estado e encerrar descarta a instância', async ({
  page,
}) => {
  const props = {
    ...fita,
    html: '<button id="pulso">Marcar pulso</button><output></output>',
    js: 'let n=0;function atualizar(a){if(a==="pulso")n++;return "Pulsos: "+n}',
  };
  const m = await setup(page, ['tools'], (r) => r.fulfill({ json: nativeApp(props) }));
  await page.goto('/#/assistente');
  await send(page, 'Preciso marcar cada batida que ouvir.');
  const f = page.frameLocator('iframe');
  await expect(f.locator('output')).toHaveText('Pulsos: 0');
  await f.getByRole('button').evaluate((el) => {
    for (let i = 0; i < 18; i++) (el as HTMLButtonElement).click();
  });
  await expect(f.locator('output')).toHaveText('Pulsos: 18');
  await page.getByRole('button', { name: 'Encerrar miniapp' }).click();
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.getByRole('button', { name: 'Executar miniapp' }).click();
  await expect(f.locator('output')).toHaveText('Pulsos: 0');
  expect(m.posts).toHaveLength(1);
});

test('apenas o contrato miniapp autoriza um documento maior; a oferta reduzida também limita a projeção parcial', async () => {
  const doc = { ...radio, js: radio.js + '/*' + 'A'.repeat(4600) + '*/' };
  expect(JSON.stringify(doc).length).toBeGreaterThan(6000);
  await expect(decodeView('miniapp', doc)).resolves.toMatchObject({ tool: 'miniapp' });
  expect(() => readView('miniapp', { ...doc, js: ' '.repeat(20) + 'A'.repeat(6001) })).toThrow();
  const partials: unknown[] = [];
  const stream = toolStream((s) => partials.push(s), 'author');
  const c = call('miniapp', doc),
    args = c.function.arguments;
  await stream.append([{ ...c, index: 0, function: { name: 'miniapp', arguments: '' } }]);
  for (let i = 0; i < args.length; i += 6)
    await stream.append([{ index: 0, function: { arguments: args.slice(i, i + 6) } }]);
  expect(partials.length).toBeLessThanOrEqual(5);
  expect(partials.at(-1)).toMatchObject({ name: 'miniapp', slots: 5 });
  expect(stream.close()?.[0].function.arguments).toBe(c.function.arguments);
  await expect(
    toolStream(undefined, 'author').append([{ ...call('mapa', {}), index: 0 }]),
  ).rejects.toThrow();
  await expect(toolStream().append([{ ...call('grafico', doc), index: 0 }])).rejects.toThrow();
  const shapes: unknown[] = [];
  const project = projectStructure((x) => shapes.push(x), 'author');
  await project('{"tool":"grafico","props":{"dados":[{}]}}');
  expect(shapes).toHaveLength(0);
});

test('JSON com documento autoral maior chega inteiro; texto excedente, tabela inválida e código em prosa nunca ganham capacidades', async ({
  page,
}) => {
  const long = { ...radio, js: radio.js + '/*' + 'A'.repeat(4600) + '*/' },
    bad = {
      ...fita,
      js: 'function atualizar(){return {texto:"Incompleto",tabela:{colunas:["Um","Dois"],linhas:[["Só um"]]}}}',
    };
  const replies = [
    jsonApp(long),
    complete({ content: JSON.stringify({ texto: 'a'.repeat(6001) }) }),
    jsonApp(bad),
    complete({
      content: JSON.stringify({ texto: JSON.stringify({ tool: 'miniapp', props: fita }) }),
    }),
  ];
  const m = await setup(page, ['response_format'], (r, n) => r.fulfill({ json: replies[n - 1] }));
  await page.goto('/#/assistente');
  await send(page, radioAsk);
  await expect(page.frameLocator('iframe').locator('output')).toContainText('0 de 15');
  await send(page, 'E agora?');
  await expect(page.locator('.chat-status')).toContainText('formato solicitado');
  await send(page, 'Crie outro exercício.');
  await expect(page.getByRole('alert')).toContainText('dentro dos limites');
  await expect(page.locator('iframe')).toHaveCount(1);
  await send(page, 'Mostre a representação em texto.');
  await expect(page.locator('.chat-reply').last()).toContainText('function atualizar');
  await expect(page.locator('iframe')).toHaveCount(1);
  expect(m.posts).toHaveLength(4);
});

test('sem controles fixos, o programa precisa oferecer ao menos uma escolha inicial', async ({
  page,
}) => {
  const props = { ...fita, js: 'function atualizar(){return "Nenhuma escolha"}' };
  const m = await setup(page, ['tools'], (r) => r.fulfill({ json: nativeApp(props) }));
  await page.goto('/#/assistente');
  await send(page, fitaAsk);
  await expect(page.getByRole('alert')).toContainText('dentro dos limites');
  await expect(page.locator('.chat-reply')).toContainText(fita.resumo);
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(m.posts).toHaveLength(1);
});

test('pacote offline reabre a definição sem executar sozinho e recalcula a grade sem IA', async ({
  page,
  context,
}) => {
  const m = await setup(page, ['tools'], (r) => r.fulfill({ json: nativeApp(radio) }));
  await page.goto('/#/assistente');
  await send(page, radioAsk);
  const f = page.frameLocator('iframe'),
    include = f.getByRole('button', { name: 'Incluir na grade' });
  await include.click();
  await expect(f.locator('output')).toContainText('6 de 15');
  await page.goto('/#/inicio');
  await page.getByRole('button', { name: 'Personalizar meu perfil local' }).click();
  await page.getByRole('button', { name: 'Guardar material sem internet' }).click();
  await expect(page.getByRole('button', { name: 'Remover pacote de estudo' })).toBeVisible({
    timeout: 12000,
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.unroute('**/*');
  const external: string[] = [],
    own = new URL(page.url()).origin;
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith('http') && u.origin !== own) external.push(u.href);
  });
  await context.setOffline(true);
  await page.goto('/#/assistente');
  await page.reload();
  const run = page.getByRole('button', { name: 'Executar miniapp' });
  await expect(run).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  await run.click();
  await expect(f.locator('output')).toContainText('0 de 15');
  await include.click();
  await page.getByRole('button', { name: 'Retirar Oficina de som' }).click();
  await expect(f.locator('output')).toContainText('3 de 15');
  await expect(page.getByRole('row', { name: 'Feira da praça 3 min 3 min' })).toBeVisible();
  expect(m.posts).toHaveLength(1);
  expect([...m.unexpected, ...external]).toEqual([]);
  expect(m.errors).toEqual([]);
});

test('Descrever minha ideia só inicia um rascunho; sem recurso estruturado um pedido aberto continua em prosa', async ({
  page,
}) => {
  const m = await setup(page, [], (r) =>
    r.fulfill({
      json: complete({
        content: 'Você pode agrupar os blocos pela duração e reservar o tempo da vinheta.',
      }),
    }),
  );
  await page.goto('/#/assistente');
  await selectTool(page, 'Ideias com miniapps');
  await page.getByRole('button', { name: 'Descrever minha ideia' }).click();
  await expect(box(page)).toBeFocused();
  await expect(box(page)).toHaveValue(/Crie um miniapp sob medida/);
  expect(m.catalogs()).toBe(0);
  await send(page, radioAsk);
  await expect(page.locator('.chat-reply')).toContainText('reservar o tempo');
  await expect(page.locator('.gen-view,iframe')).toHaveCount(0);
  expect(m.posts[0].response_format).toBeUndefined();
  expect(m.posts[0].tools).toBeUndefined();
});
