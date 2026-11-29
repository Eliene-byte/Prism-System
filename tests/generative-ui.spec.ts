import { expect, test, type Page, type Route } from '@playwright/test';
import { examples } from './fixtures/interfaces';
import {
  toolNames,
  jsonGuide,
  baseJsonGuide,
  singleJsonGuide,
  type ToolName,
} from '../src/assistant/generative/kinds';
import { readResult } from '../src/assistant/generative/Scene';
import { parseInterfaceJson } from '../src/assistant/generative/wireJson';
import { checkDocument } from '../src/assistant/generative/miniDocument';
import { readView } from '../src/assistant/generative/schema';
import { decodeView, interfaceTools } from '../src/assistant/generative/tools';
import { projectStructure, toolStream } from '../src/assistant/generative/stream';
import { readChatStream } from '../src/assistant/chatStream';
import { readCards, selectRoute } from '../src/assistant/modelRoute';
import { restoreThreads } from '../src/assistant/chat';

const origin = 'https://oai.aihorde.net/v1',
  model = 'prisma-teste',
  history = 'sistema-prisma:assistente:v1:estudo-livre:conversas';
const card = (features: string[], id = model) => ({
  id,
  owned_by: 'aihorde',
  context_length: 16384,
  top_provider: { max_completion_tokens: 1536 },
  x_horde: { workers: 2, queued: 0 },
  supported_parameters: features,
});
const call = (name: string, props: unknown) => ({
  id: 'call_1',
  type: 'function',
  function: { name, arguments: JSON.stringify(props) },
});
const completion = (message: object, finish_reason = 'stop') => ({
  model,
  choices: [{ finish_reason, message: { role: 'assistant', ...message } }],
});
const toolReply = (name: ToolName, props: unknown = examples[name].props) =>
  completion({ content: null, tool_calls: [call(name, props)] }, 'tool_calls');
const event = (delta: object, finish_reason: string | null = null) =>
  'data: ' + JSON.stringify({ model, choices: [{ index: 0, delta, finish_reason }] }) + '\n\n';
const end = event({}, 'tool_calls') + 'data: [DONE]\n\n';
const box = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const send = async (p: Page, ask: string) => {
  await box(p).fill(ask);
  await box(p).press('Enter');
};
type Body = {
  messages: { role: string; content: string }[];
  tools?: { type: string; function: { name: string; parameters: unknown } }[];
  model?: string;
  models?: string[];
  response_format?: unknown;
};
async function mock(
  p: Page,
  features: string[],
  reply: (r: Route, b: Body, n: number) => Promise<void>,
  mixed = false,
) {
  const requests: Body[] = [];
  await p.route(origin + '/models', (r) =>
    r.fulfill({
      json: {
        data: [
          ...(mixed ? [card([], 'somente-texto'), card(['response_format'], 'json')] : []),
          card(features),
        ],
      },
    }),
  );
  await p.route(origin + '/chat/completions', (r) => {
    const b = r.request().postDataJSON() as Body;
    requests.push(b);
    return reply(r, b, requests.length);
  });
  return requests;
}

test('catálogo tipado, árvores fechadas, HTML inerte e degradação segura de um histórico antigo', async () => {
  for (const k of Object.keys(examples) as ToolName[]) {
    const t = (await interfaceTools()).definitions.find((d) => d.function.name === k);
    expect(t).toMatchObject({
      type: 'function',
      function: { name: k, parameters: { type: 'object', additionalProperties: false } },
    });
    expect(await decodeView(k, examples[k].props)).toEqual(examples[k]);
  }
  const p = examples.painel.props,
    head = { titulo: p.titulo, resumo: p.resumo };
  const leaf = { id: 'texto', component: 'Text', text: 'Oi.' };
  for (const drawing of [
    [{ forma: 'circulo', x: 201, y: 12, r: 6, cor: 'verde' }],
    [{ forma: 'linha', x1: 1, y1: 0, x2: 9, y2: 4, cor: 'uma cor fora da paleta' }],
    Array(33).fill({ forma: 'circulo', x: 10, y: 10, r: 1, cor: 'uva' }),
    [{ forma: 'imagem', url: '/externa' }],
  ])
    expect(() =>
      readResult(JSON.stringify({ texto: 'Perfil da curva', desenho: drawing })),
    ).toThrow();
  for (const nodes of [
    [leaf],
    [{ id: 'root', component: 'Card', children: ['root'] }, leaf],
    [{ id: 'root', component: 'Card', children: ['outro'] }, leaf],
    [{ id: 'root', component: 'Card', children: ['texto', 'texto'] }, leaf],
    [{ id: 'root', component: 'Card', children: ['texto'] }, leaf, { ...leaf, id: 'solto' }],
    [
      { id: 'root', component: 'Card', children: ['texto'] },
      { ...leaf, component: 'Image' },
    ],
    [
      { id: 'root', component: 'Card', children: ['texto'] },
      { ...leaf, text: { path: '/private' } },
    ],
  ])
    expect(() => readView('painel', { ...head, components: nodes })).toThrow();
  for (const change of [
    { html: '<iframe></iframe>' },
    { html: '<input id="a"><output></output>' },
    { html: '<button id="a">ok</button><button id="a">ok</button><output/>' },
    { css: 'p {background-image:url(https://example.invalid/image);}' },
    { css: '@import "colors.css";' },
  ])
    expect(() => checkDocument({ ...examples.miniapp.props, ...change })).toThrow();
  expect(() =>
    readView('grafico', { ...examples.grafico.props, dados: [{ rotulo: 'A', valor: Infinity }] }),
  ).toThrow();
  const thread = {
    id: 'ba1a169f-d69d-445e-8169-3119486e9dfd',
    turns: [
      {
        kind: 'livre',
        ask: 'Uma ficha',
        reply: 'Resumo preservado.',
        device: false,
        schoolStamp: '',
        aiMode: 'auto',
        view: { tool: 'painel', props: { ...head, components: [] } },
      },
    ],
  };
  const restored = restoreThreads([thread]);
  expect(restored[0].turns[0]).toMatchObject({ reply: 'Resumo preservado.' });
  expect(restored[0].turns[0]).not.toHaveProperty('view');
  for (const [kind, props] of [
    [
      'quiz',
      { ...examples.quiz.props, perguntas: [{ ...examples.quiz.props.perguntas[0], correta: 4 }] },
    ],
    [
      'comparacao',
      { ...examples.comparacao.props, linhas: [{ criterio: 'Tempo', valores: ['5', '6'] }] },
    ],
    ['diagrama', { ...examples.diagrama.props, ligacoes: [{ de: 1, para: 8 }] }],
    [
      'mapa',
      { ...examples.mapa.props, pontos: [{ ...examples.mapa.props.pontos[0], latitude: 95 }] },
    ],
    ['divisao', { ...examples.divisao.props, pessoas: 0 }],
    ['constructor', head],
  ])
    expect(() => readView(kind, props)).toThrow();
  const small = readCards([{ ...card(['tools', 'response_format']), context_length: 1024 }]);
  expect(selectRoute(small, 800, { aiMode: 'auto' }, true, 1200, 40)).toMatchObject({
    ids: [model],
    tools: false,
    json: true,
    tokens: 204,
  });
});

test('eventos AG-UI de uma chamada: os argumentos só se completam com o fim e DONE; parciais transmitem só a estrutura', async () => {
  const args = JSON.stringify(examples.grafico.props),
    start = event({
      tool_calls: [
        {
          index: 0,
          id: 'call_1',
          type: 'function',
          function: { name: 'grafico', arguments: args.slice(0, 38) },
        },
      ],
    }),
    rest = event({ tool_calls: [{ index: 0, function: { arguments: args.slice(38) } }] });
  const ac = new AbortController(),
    shapes: unknown[] = [];
  const stream = (data: string) =>
    readChatStream(
      new Response(data),
      ac.signal,
      () => {},
      toolStream((s) => shapes.push(s)),
    );
  const good = await stream(start + rest + end);
  expect(good.choices[0].message.tool_calls).toEqual([call('grafico', examples.grafico.props)]);
  expect(shapes).toEqual([
    { name: 'grafico', slots: 1 },
    { name: 'grafico', slots: 5 },
  ]);
  for (const bad of [
    start + rest,
    start.replace(model, 'troca-de-modelo') + rest + end,
    start + rest + event({}, 'tool_calls'),
    start + rest + 'data: {"error":true}\n\n' + end,
    start + start + end,
    start + event({ tool_calls: [{ index: 1, function: { arguments: '{}' } }] }) + end,
    start +
      event({ tool_calls: [{ index: 0, function: { name: 'miniapp', arguments: '{}' } }] }) +
      end,
    start + event({ refusal: 'não' }) + end,
  ]) {
    await expect(stream(bad)).rejects.toThrow();
  }
});

test('JSON em SSE: as silhuetas A2UI mudam com os componentes, sem expor labels, ações nem dados de campos', async () => {
  const shapes: unknown[] = [];
  const project = projectStructure((s) => shapes.push(s));
  const first =
      '{"tool":"painel","props":{"components":[{"id":"root","component":"Card","children":["campo","pista"]},{"id":"campo","component":"TextField","label":"Manter privado"}',
    other = ',{"id":"pista","component":"Button","label":"Ver","reveal":"Ajuda"}]}}';
  const result = await readChatStream(
    new Response(
      event({ content: first }) +
        event({ content: other }) +
        event({}, 'stop') +
        'data: [DONE]\n\n',
    ),
    new AbortController().signal,
    () => {},
    undefined,
    project,
  );
  expect(result.choices[0].message.content).toBe(first + other);
  expect(shapes).toEqual([
    { name: 'painel', slots: 2, blocks: ['TextField'] },
    { name: 'painel', slots: 3, blocks: ['TextField', 'Button'] },
  ]);
});

test('o link antigo abre só a conversa; escrever não seleciona um formato nem envia à IA', async ({
  page,
}) => {
  const req = await mock(page, ['tools'], (r) => r.abort());
  await page.setViewportSize({ width: 320, height: 770 });
  await page.goto('/#/assistente/bancada');
  await expect(page).toHaveURL(/#\/assistente$/);
  await box(page).fill('Quero um simulador.');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /bancada|somente texto/i })).toHaveCount(0);
  await expect(page.locator('.gen-view,iframe')).toHaveCount(0);
  expect(req).toHaveLength(0);
});

test('chat real com modelo simulado: escolhe o modelo de tools, monta gráfico de deltas SSE e restaura sem revelar de novo', async ({
  page,
}) => {
  const f = call('grafico', examples.grafico.props),
    args = f.function.arguments;
  const requests = await mock(
    page,
    ['tools', 'response_format'],
    async (r, b, n) => {
      if (n > 1)
        return r.fulfill({
          json: {
            ...completion({ content: 'Continuamos com texto.' }),
            model: b.models?.[0] || b.model,
          },
        });
      return r.fulfill({
        contentType: 'text/event-stream',
        body:
          event({ role: 'assistant' }) +
          event({
            tool_calls: [
              { ...f, index: 0, function: { name: 'grafico', arguments: args.slice(0, 120) } },
            ],
          }) +
          event({ tool_calls: [{ index: 0, function: { arguments: args.slice(120) } }] }) +
          end,
      });
    },
    true,
  );
  await page.goto('/#/assistente');
  await send(page, 'Como a sombra varia entre 8h e 16h com estas medidas: 96, 48, 18, 39 e 78 cm?');
  await expect(page.locator('.chat-reply .gen-view')).toContainText(examples.grafico.props.titulo);
  expect(requests[0].model).toBe(model);
  expect(requests[0].tools?.map((t) => t.function.name)).toEqual(toolNames);
  expect(requests[0].response_format).toBeUndefined();
  await page.getByRole('button', { name: '10h: 48 cm' }).click();
  await expect(page.locator('.gen-reading')).toContainText('48 cm');
  await page.getByRole('button', { name: 'Editar valores' }).click();
  await page.getByLabel('Valor de 8h (cm)').fill('-12');
  await page.getByRole('button', { name: 'Barras', exact: true }).click();
  await expect(page.getByRole('button', { name: '8h: -12 cm' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: '8h: 96 cm' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('[data-ink-flow]')).toHaveCount(0);
  expect(requests).toHaveLength(1);
  await send(page, 'O que significa a palavra sombra?');
  await expect(page.locator('.chat-reply')).toHaveCount(2);
  expect(requests[1].tools?.map((t) => t.function.name)).toEqual(toolNames);
  await expect(page.locator('.chat-reply').last().locator('.gen-view')).toHaveCount(0);
  expect(JSON.stringify(requests[1].messages)).not.toContain('rotulo');
  expect(requests[1].messages.filter((x) => x.role === 'assistant')).toEqual([
    { role: 'assistant', content: examples.grafico.props.resumo },
  ]);
});

test('modelo sem tools aceita JSON A2UI; controles, rascunhos e ações de uma ficha não vão ao histórico nem à geração seguinte', async ({
  page,
}) => {
  const requests = await mock(page, ['response_format'], (r) =>
    r.fulfill({ json: completion({ content: JSON.stringify(examples.painel) }) }),
  );
  await page.goto('/#/assistente');
  await send(page, 'Quero anotar uma hipótese sobre sombras e ter uma pista para conferir depois.');
  await page.getByLabel('Minha hipótese').fill('Anotação exclusivamente local.');
  await page.getByLabel('Comparei dois horários.').check();
  await page.getByRole('button', { name: 'Alternar pista' }).click();
  await expect(page.locator('.gen-hint')).toBeVisible();
  expect(requests[0].tools).toBeUndefined();
  expect(requests[0].response_format).toEqual({ type: 'json_object' });
  expect(requests).toHaveLength(1);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), history)).not.toContain(
    'exclusivamente local',
  );
  await page.reload();
  await expect(page.getByLabel('Minha hipótese')).toHaveValue('');
  await expect(page.getByLabel('Comparei dois horários.')).not.toBeChecked();
});

for (const mode of ['sem recurso', 'sem chamada', 'prosa em JSON'] as const)
  test(`fallback ${mode}: uma resposta de texto, sem execução nem repetição`, async ({ page }) => {
    const texto = 'Quais valores você gostaria de comparar?';
    const req = await mock(
      page,
      mode === 'sem recurso' ? [] : mode === 'prosa em JSON' ? ['response_format'] : ['tools'],
      (r) =>
        r.fulfill({
          json: completion({
            content: mode === 'prosa em JSON' ? JSON.stringify({ texto }) : texto,
          }),
        }),
    );
    await page.goto('/#/assistente');
    await box(page).fill('Quero um gráfico de barras.');
    await box(page).press('Enter');
    await expect(page.locator('.reply-prose')).toContainText('Quais valores');
    await expect(page.locator('.gen-view')).toHaveCount(0);
    expect(req).toHaveLength(1);
    expect(!!req[0].tools).toBe(mode === 'sem chamada');
    expect(req[0].response_format).toEqual(
      mode === 'prosa em JSON' ? { type: 'json_object' } : undefined,
    );
  });

test('miniapp aceito já roda na mensagem; VM sem APIs do navegador e descarte da instância ao rever o histórico', async ({
  page,
}) => {
  const props = {
    ...examples.miniapp.props,
    titulo: 'Pulso independente',
    js: 'function atualizar(acao,campos){return [typeof document, typeof fetch, typeof localStorage, campos.bpm].join(" / ")}',
  };
  const req = await mock(page, ['tools'], (r) => r.fulfill({ json: toolReply('miniapp', props) }));
  await page.goto('/#/assistente');
  await send(page, 'O que muda no intervalo entre batidas quando acelero uma música?');
  const start = page.getByRole('button', { name: 'Executar miniapp' });
  await expect(start).toHaveCount(0);
  const f = page.frameLocator('iframe');
  await expect(f.locator('output')).toHaveText('undefined / undefined / undefined / 80');
  await expect(page.locator('iframe')).toHaveAttribute('sandbox', 'allow-scripts');
  await f.getByLabel(/Andamento/).press('End');
  await expect(f.locator('output')).toContainText('/ 160');
  await page.reload();
  await expect(start).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(req).toHaveLength(1);
});

test('modelo não autorizado, chamada desconhecida, esquema inválido, recusa e miniapp externo nunca viram interface', async ({
  page,
}) => {
  const bad = [
    { ...toolReply('grafico'), model: 'outro' },
    completion({ tool_calls: [call('nao_existe', {})] }, 'tool_calls'),
    toolReply('grafico', { titulo: 'incompleto' }),
    completion(
      { refusal: 'Não liberado', tool_calls: [call('grafico', examples.grafico.props)] },
      'tool_calls',
    ),
    toolReply('miniapp', {
      ...examples.miniapp.props,
      html: '<script src="/recurso.js"></script>',
    }),
  ];
  const req = await mock(page, ['tools'], (r, b, n) => r.fulfill({ json: bad[n - 1] }));
  await page.goto('/#/assistente');
  for (const [i, msg] of [
    'modelo solicitado',
    'não corresponde',
    'formato solicitado',
    'não liberou',
    'formato solicitado',
  ].entries()) {
    const ask = i === 4 ? 'Crie um miniapp.' : `Monte um gráfico de barras: tentativa ${i}.`;
    await send(page, ask);
    await expect(page.locator('.chat-status')).toContainText(msg);
    await expect(
      page.getByRole('button', { name: /Gerar (?:interface|miniapp) novamente/ }),
    ).toHaveCount(0);
    await expect(box(page)).toHaveValue(ask);
    await expect(page.locator('.chat-reply,iframe')).toHaveCount(0);
  }
  expect(req).toHaveLength(5);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), history)).toBeNull();
});

test('cancelar e perder a conta depois do POST descartam a interface sem mostrar nem persistir os argumentos', async ({
  page,
}) => {
  // No school needs to be provisioned. Revocation is observed by the final
  // viewer-bound /sessao check, not by a test-triggered rerender.
  let revoked = false,
    refused = 0;
  await page.route('**/api/escola/sessao', (r) => {
    if (revoked && r.request().headers()['x-prisma-pessoa']) {
      refused++;
      return r.fulfill({ status: 403, json: { error: 'Acesso revogado.' } });
    }
    return r.fulfill({
      json: {
        me: revoked ? null : { id: 'perfil-teste', role: 'familia', name: 'Pessoa de teste' },
      },
    });
  });
  let release = () => {};
  const requests = await mock(page, ['tools'], async (r) => {
    await new Promise<void>((done) => (release = done));
    await r.fulfill({ json: toolReply('calculadora') }).catch(() => {});
  });
  await page.goto('/#/assistente');
  const ask = 'Faça uma calculadora para escala.';
  await send(page, ask);
  await expect.poll(() => requests.length).toBe(1);
  await page.getByRole('button', { name: 'Cancelar espera' }).click();
  release();
  await expect(page.locator('.chat-status')).toContainText('cancelada');
  await expect(box(page)).toHaveValue(ask);
  await box(page).press('Enter');
  await expect.poll(() => requests.length).toBe(2);
  revoked = true;
  release();
  await expect.poll(() => refused).toBe(1);
  await expect(page.locator('.chat-rail-bottom')).toContainText('Estudo livre');
  await expect(page.locator('.gen-view')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(
    examples.calculadora.props.titulo,
  );
  expect(requests).toHaveLength(2);
});

test('stream pausado: os blocos acompanham props recebidas, sem renderizar valores ou publicar uma resposta se o encerramento falhar', async ({
  page,
}) => {
  await page.route(origin + '/models', (r) => r.fulfill({ json: { data: [card(['tools'])] } }));
  await page.addInitScript(
    ({ origin }) => {
      const forward = window.fetch.bind(window);
      window.fetch = (url, init) => {
        if (String(url) !== origin + '/chat/completions') return forward(url, init);
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            const write = (e: Event) =>
              controller.enqueue(new TextEncoder().encode((e as CustomEvent<string>).detail));
            window.addEventListener('prisma:parte', write);
            init?.signal?.addEventListener(
              'abort',
              () => window.removeEventListener('prisma:parte', write),
              { once: true },
            );
            document.documentElement.dataset.readingTool = 'true';
          },
        });
        return Promise.resolve(
          new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } }),
        );
      };
    },
    { origin },
  );
  const put = (s: string) =>
    page.evaluate((s) => window.dispatchEvent(new CustomEvent('prisma:parte', { detail: s })), s);
  await page.goto('/#/assistente');
  await send(page, 'Crie um gráfico de barras ilustrativo.');
  await expect(page.locator('html')).toHaveAttribute('data-reading-tool', 'true');
  await put(
    event({
      tool_calls: [
        {
          index: 0,
          id: 'call_1',
          type: 'function',
          function: {
            name: 'grafico',
            arguments: '{"titulo":"VALOR AINDA PRIVADO","dados":[{"rotulo":"A","valor":8}',
          },
        },
      ],
    }),
  );
  await expect(page.locator('.gen-pending i')).toHaveCount(1);
  await put(
    event({ tool_calls: [{ index: 0, function: { arguments: ',{"rotulo":"B","valor":5}]}' } }] }),
  );
  await expect(page.locator('.gen-pending i')).toHaveCount(2);
  await expect(page.locator('body')).not.toContainText('VALOR AINDA PRIVADO');
  await expect(page.locator('.gen-view')).toHaveCount(0);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), history)).toBeNull();
  await put('data: {"error":{"code":"ChatStreamDiverged"}}\n\n');
  await expect(page.locator('.chat-status')).toContainText('incompleto foi descartado');
  await expect(page.locator('.gen-pending')).toHaveCount(0);
  await expect(box(page)).toHaveValue('Crie um gráfico de barras ilustrativo.');
});

test('o prazo de execução do miniapp não bloqueia o chat e não dispara uma nova geração', async ({
  page,
}) => {
  const req = await mock(page, ['tools'], (r) =>
    r.fulfill({
      json: toolReply('miniapp', {
        ...examples.miniapp.props,
        js: 'function atualizar() { let n = 0; while (true) n++; }',
      }),
    }),
  );
  await page.goto('/#/assistente');
  await send(page, 'Crie um miniapp de ritmo.');
  await expect(page.getByRole('alert')).toContainText('dentro dos limites');
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  await box(page).fill('Ainda posso editar.');
  expect(req).toHaveLength(1);
});

test('o corte de argumentos só oferece uma tentativa manual em texto, sem reenviar o fragmento ou a fonte do aparelho', async ({
  page,
}) => {
  const req = await mock(page, ['tools'], (r, b, n) =>
    r.fulfill({
      json:
        n === 1
          ? completion(
              {
                content: null,
                tool_calls: [
                  {
                    id: 'call_x',
                    type: 'function',
                    function: { name: 'grafico', arguments: '{"resumo":"Trecho cortado' },
                  },
                ],
              },
              'length',
            )
          : completion({ content: 'Os três números podem ser comparados em ordem crescente.' }),
    }),
  );
  await page.goto('/#/assistente');
  await box(page).fill('Faça um gráfico de barras: A 1, B 2, C 3.');
  await page.getByRole('button', { name: 'Contexto da mensagem' }).click();
  await page.getByLabel(/Incluir meu estudo no aparelho/).check();
  await page.getByRole('button', { name: 'Voltar à mensagem' }).click();
  await box(page).press('Enter');
  await expect(page.locator('.chat-status')).toContainText('limite de saída');
  expect(req).toHaveLength(1);
  await expect(page.locator('.gen-view')).toHaveCount(0);
  expect(JSON.stringify(req[0].messages)).toContain('estudo_no_aparelho');
  await page.getByRole('button', { name: 'Tentar resposta curta' }).click();
  await expect(page.locator('.reply-prose')).toContainText('três números');
  expect(req).toHaveLength(2);
  expect(req[1].tools).toBeUndefined();
  expect(JSON.stringify(req[1].messages)).not.toMatch(/Trecho cortado|estudo_no_aparelho/);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), history)).not.toContain(
    'Trecho cortado',
  );
});

test('uma pergunta de jantar, sem nome de ferramenta: rateio editável em centavos no próprio turno', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 770 });
  const req = await mock(page, ['tools'], (r) => r.fulfill({ json: toolReply('divisao') }));
  await page.goto('/#/assistente');
  await send(
    page,
    'Nosso jantar deu R$ 168 para quatro. Quanto fica para cada um e se chegar mais alguém?',
  );
  const reply = page.locator('.chat-reply'),
    result = reply.getByLabel('Divisão por pessoa');
  await expect(result).toContainText('42,00');
  expect(req[0].tools?.map((t) => t.function.name)).toEqual(toolNames);
  expect(req[0]).toMatchObject({ parallel_tool_calls: false });
  expect(req[0]).not.toHaveProperty('tool_choice');
  const saved = await page.evaluate((k) => sessionStorage.getItem(k), history);
  await reply.getByLabel('Pessoas', { exact: true }).fill('3');
  await reply.getByLabel('Serviço (%)').fill('10');
  await expect(result).toContainText('61,60');
  await reply.getByLabel('Serviço (%)').fill('0');
  await reply.getByLabel('Total da conta').fill('100');
  await expect(result).toContainText(/2 pessoas pagam R\$\s*33,33; 1 pessoa paga R\$\s*33,34/);
  await reply.getByLabel('Pessoas', { exact: true }).fill('0');
  await expect(result).toContainText('de 1 a 100 pessoas');
  expect(await page.evaluate((k) => sessionStorage.getItem(k), history)).toBe(saved);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(req).toHaveLength(1);
});

test('o mesmo contrato JSON produz comparação, mapa, diagrama e quiz; a navegação e as respostas ficam no navegador', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const kinds = ['comparacao', 'mapa', 'diagrama', 'quiz'] as const;
  const req = await mock(page, ['response_format'], (r, b, n) =>
    r.fulfill({ json: completion({ content: JSON.stringify(examples[kinds[n - 1]]) }) }),
  );
  await page.goto('/#/assistente');
  await send(
    page,
    'Vale ir a pé, de ônibus ou de bicicleta para o ensaio? Use um exemplo ilustrativo.',
  );
  const reply = page.locator('.chat-reply').last();
  await reply.getByLabel('Segunda opção').selectOption('2');
  await expect(reply.getByRole('table')).toContainText('Bicicleta');
  await reply.getByLabel('Mostrar apenas diferenças').check();
  await expect(reply.getByRole('table')).not.toContainText('Custo');
  await send(page, 'Onde ficam Natal e Angicos? Quero explorar os dois lugares.');
  const svg = reply.locator('.gen-world svg');
  await expect(svg).toBeVisible();
  const bounds = await svg.getAttribute('viewBox');
  await reply.getByLabel('Afastar mapa').click();
  await expect(svg).not.toHaveAttribute('viewBox', bounds!);
  await reply.getByLabel('Explorar lugar').selectOption('1');
  await expect(reply.locator('.gen-detail')).toContainText('litoral potiguar');
  await send(page, 'Como uma canção sai da ideia e chega ao palco?');
  await reply.getByRole('button', { name: 'Etapa 2: Ensaio' }).click();
  await expect(reply.locator('.gen-detail')).toContainText('Recebe de: Composição.');
  await expect(reply.locator('.gen-detail')).toContainText('Leva a: Apresentação.');
  await send(page, 'Quero ver se entendi pulsação. Pode me pôr à prova?');
  await reply.getByRole('button', { name: 'O volume', exact: true }).click();
  await expect(reply.locator('.gen-quiz [role=status]')).toContainText('Resposta: O metrônomo.');
  await reply.getByRole('button', { name: 'Próxima pergunta' }).click();
  await reply.getByRole('button', { name: 'O intervalo cai pela metade' }).press('Enter');
  await reply.getByRole('button', { name: 'Ver resultado' }).click();
  await expect(reply.locator('.gen-result')).toContainText('1 de 2 acertos');
  await reply.getByRole('button', { name: 'Refazer quiz' }).click();
  await expect(reply.getByText('Pergunta 1 de 2')).toBeVisible();
  expect(req).toHaveLength(4);
  expect(
    req.every(
      (r) => !r.tools && !!r.response_format && r.messages[0].content.startsWith(jsonGuide),
    ),
  ).toBe(true);
  expect(req[3].messages.filter((m) => m.role === 'assistant').map((m) => m.content)).toEqual(
    kinds.slice(0, 3).map((k) => examples[k].props.resumo),
  );
  expect(JSON.stringify(req[3].messages.slice(1))).not.toMatch(/Passagem|latitude|O grupo testa/);
});

test('calculadora no chat: editar operandos e operação não cria turnos', async ({ page }) => {
  const req = await mock(page, ['tools'], (r) => r.fulfill({ json: toolReply('calculadora') }));
  await page.goto('/#/assistente');
  await send(page, 'Tenho 4 cm no papel e cada um vale 25 metros. E se eu mudar a medida?');
  await page.getByLabel('Primeiro valor').fill('6');
  await expect(page.getByLabel('Resultado')).toContainText('150');
  await page.getByLabel('Operação').selectOption('dividir');
  await page.getByLabel('Segundo valor').fill('0');
  await expect(page.getByLabel('Resultado')).toContainText('dividir por zero');
  expect(req).toHaveLength(1);
});

test('envelope JSON inválido, misto ou cortado não exibe controles, resultados nem argumentos', async ({
  page,
}) => {
  const parts = [
    { content: '{"tool":"miniapp",' },
    { content: JSON.stringify({ ...examples.quiz, texto: 'AMBÍGUO' }) },
    { content: JSON.stringify({ tool: 'enviar', props: {} }) },
    { content: JSON.stringify(examples.quiz.props) },
  ];
  const req = await mock(page, ['response_format'], (r, b, n) =>
    r.fulfill({ json: completion(parts[n - 1]) }),
  );
  await page.goto('/#/assistente');
  for (let i = 0; i < parts.length; i++) {
    const ask = `Como posso praticar o tema ${i}?`;
    await send(page, ask);
    await expect(page.locator('.chat-status')).toContainText(
      i ? 'formato solicitado' : 'ler a resposta',
    );
    await expect(box(page)).toHaveValue(ask);
    await expect(page.locator('.chat-reply,iframe,.gen-view')).toHaveCount(0);
  }
  expect(req).toHaveLength(parts.length);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), history)).toBeNull();
});

test('simulação sob medida: função gerada move o desenho com o controle, sem código do modelo no DOM', async ({
  page,
}) => {
  const props = {
    titulo: 'O pêndulo inclinado',
    resumo: 'Mova o ângulo para explorar a posição da esfera pendurada.',
    html: '<label for="angulo">Ângulo da corda</label><input type="range" id="angulo" min="0" max="90" value="0"><output></output>',
    css: 'input {width: 100%;}',
    js: `function atualizar(acao,campos){const a=Number(campos.angulo)*Math.PI/180,x=100+65*Math.sin(a),y=12+65*Math.cos(a);return {texto:'Inclinação: '+campos.angulo+' graus.',desenho:[{forma:'linha',x1:100,y1:12,x2:x,y2:y,cor:'verde'},{forma:'circulo',x,y,r:6,cor:'azul'}]}}`,
  };
  const req = await mock(page, ['response_format'], (r) =>
    r.fulfill({ json: completion({ content: JSON.stringify({ tool: 'miniapp', props }) }) }),
  );
  await page.goto('/#/assistente');
  await send(
    page,
    'Como muda a posição de uma esfera pendurada se inclino a corda? Quero variar o ângulo.',
  );
  const drawing = page.locator('.gen-scene'),
    frame = page.frameLocator('.gen-app iframe');
  await expect(drawing.locator('circle')).toHaveAttribute('cx', '100');
  const rect = await drawing.boundingBox();
  expect(rect!.height).toBeGreaterThan(100);
  expect(rect!.width).toBeGreaterThan(200);
  await frame.getByRole('slider', { name: 'Ângulo da corda' }).press('End');
  await expect(drawing.locator('circle')).toHaveAttribute('cx', '165');
  await expect(frame.locator('output')).toHaveText('Inclinação: 90 graus.');
  expect(await page.locator('iframe').getAttribute('srcdoc')).not.toContain('Math.sin');
  await page.getByRole('button', { name: 'Encerrar miniapp' }).click();
  await expect(drawing).toHaveCount(0);
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(req).toHaveLength(1);
});

test('janela curta: o guia JSON também custa contexto; a escolha automática não descarta a pergunta nem a ficha', async () => {
  const { fitRoute } = await import('../src/assistant/modelRoute'),
    { chars } = await interfaceTools();
  const cards = readCards([
    {
      ...card(['tools', 'response_format']),
      context_length: Math.ceil(jsonGuide.length / 2) + 1670,
    },
  ]);
  const base = { role: 'system' as const, content: 'Ficha autorizada: {}' },
    ask = { role: 'user' as const, content: 'Quanto fica para cada pessoa?' },
    optional = [
      { role: 'user' as const, content: 'Assunto anterior.' },
      { role: 'assistant' as const, content: 'a'.repeat(3000) },
    ];
  const raw = fitRoute(
    cards,
    [base, ...optional, ask],
    { aiMode: 'auto' },
    true,
    chars,
    undefined,
    jsonGuide.length,
  )!;
  expect(raw.route).toMatchObject({ tools: false, json: false });
  const fitted = fitRoute(
    cards,
    [base, ...optional, ask],
    { aiMode: 'auto' },
    true,
    chars,
    [1],
    jsonGuide.length,
  )!;
  expect(fitted.input).toEqual([base, ask]);
  expect(fitted.route).toMatchObject({ tools: false, json: true, tokens: 1024 });
  const original = readCards([{ ...card(['tools', 'response_format']), context_length: 2700 }]);
  expect(
    fitRoute(
      original,
      [base, ...optional, ask],
      { aiMode: 'auto' },
      true,
      (await interfaceTools()).baseChars,
      [1],
      baseJsonGuide.length,
    )?.route,
  ).toMatchObject({ json: true, tokens: 1024 });
  const tiny = readCards([{ ...card(['tools', 'response_format']), context_length: 700 }]);
  expect(
    fitRoute(tiny, [base, ask], { aiMode: 'auto' }, true, chars, [], jsonGuide.length)?.route,
  ).toMatchObject({ tools: false, json: false, tokens: 512 });
});

test('substituir a definição da última mensagem pelo storage não herda o início automático', async ({
  page,
}) => {
  const req = await mock(page, ['tools'], (r) => r.fulfill({ json: toolReply('miniapp') }));
  await page.goto('/#/assistente');
  await send(page, 'Quero variar o andamento entre as batidas.');
  await expect(page.frameLocator('iframe').locator('output')).toContainText('0,75 s');
  await page.evaluate((k) => {
    const book = JSON.parse(sessionStorage.getItem(k)!);
    book[0].turns[0].view.props.titulo = 'Cópia restaurada';
    sessionStorage.setItem(k, JSON.stringify(book));
    window.dispatchEvent(new StorageEvent('storage', { key: k, storageArea: sessionStorage }));
  }, history);
  await expect(page.getByRole('heading', { name: 'Cópia restaurada' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Executar miniapp' })).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(req).toHaveLength(1);
});

test('uma aparência de interface em prosa não é execução e duas chamadas no mesmo turno são recusadas', async ({
  page,
}) => {
  let native = false,
    calls = 0;
  await page.route(origin + '/models', (r) =>
    r.fulfill({ json: { data: [card(native ? ['tools'] : [])] } }),
  );
  await page.route(origin + '/chat/completions', (r) => {
    calls++;
    return r.fulfill({
      json: native
        ? completion(
            {
              tool_calls: [
                call('calculadora', examples.calculadora.props),
                { ...call('painel', examples.painel.props), id: 'call_2' },
              ],
            },
            'tool_calls',
          )
        : completion({ content: JSON.stringify(examples.calculadora) }),
    });
  });
  await page.goto('/#/assistente');
  await send(page, 'Como se representa esse objeto em JSON?');
  await expect(page.locator('.chat-reply')).toContainText('"operacao"');
  await expect(page.locator('.gen-view')).toHaveCount(0);
  native = true;
  await page.reload();
  await send(page, 'Que tal variar os números agora?');
  await expect(page.locator('.chat-status')).toContainText('não corresponde');
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  await expect(page.locator('.gen-view')).toHaveCount(0);
  expect(calls).toBe(2);
});

// Regression: a worker can finish a native call with syntactically unreadable
// arguments. Only complete, unambiguous representations may be read locally.
test('JSON da interface preserva literais completos e não reconstrói estrutura ou código que falta', () => {
  const value = { fragmento: 'ele disse "olá"; \\n literal; linha A\r\nlinha B\t{fim}' },
    wire = JSON.stringify(value).replace('linha A\\r\\nlinha B\\t', 'linha A\r\nlinha B\t');
  for (const body of [wire, '\uFEFF ```JSON\r\n' + wire + '\r\n``` ', '```json' + wire + '```'])
    expect(parseInterfaceJson(body)).toEqual(value);
  const ok = JSON.stringify(value);
  // A quoted representation stays a string, never a second object to execute.
  expect(parseInterfaceJson(JSON.stringify(ok))).toBe(ok);
  for (const bad of [
    '',
    wire.slice(0, -1),
    '{"js":"meio',
    '{"js":"x\\\ny"}',
    '```json\n' + ok,
    'Antes: ' + ok,
    ok + ok,
    ok + '\nDepois',
    '```json\n' + ok + '\n```\n```json\n{}\n```',
  ])
    expect(() => parseInterfaceJson(bad)).toThrow();
});

for (const transport of ['buffered', 'sse'] as const)
  test(`argumentos completos com bloco JSON e quebra literal abrem o miniapp em um envio (${transport})`, async ({
    page,
  }) => {
    const app = {
      ...examples.miniapp.props,
      html: '<button id="somar">Somar um</button><output></output>',
      js: 'let n=0;\nfunction atualizar(a){if(a==="somar")n++;return "Itens: "+n}',
    };
    const args =
      '```json\n' + JSON.stringify(app).replace('n=0;\\nfunction', 'n=0;\nfunction') + '\n```';
    const c = { ...call('miniapp', app), function: { name: 'miniapp', arguments: args } };
    const i = args.indexOf('function atualizar');
    const req = await mock(page, ['tools'], (r) =>
      transport === 'buffered'
        ? r.fulfill({ json: completion({ tool_calls: [c] }, 'tool_calls') })
        : r.fulfill({
            contentType: 'text/event-stream',
            body:
              event({
                tool_calls: [
                  { ...c, index: 0, function: { name: 'miniapp', arguments: args.slice(0, i) } },
                ],
              }) +
              event({ tool_calls: [{ index: 0, function: { arguments: args.slice(i) } }] }) +
              end,
          }),
    );
    await page.goto('/#/assistente');
    await send(page, 'Crie um contador de itens.');
    const f = page.frameLocator('iframe');
    await expect(f.locator('output')).toHaveText('Itens: 0');
    await f.getByRole('button', { name: 'Somar um' }).click();
    await expect(f.locator('output')).toHaveText('Itens: 1');
    expect(req).toHaveLength(1);
  });

test('argumentos realmente truncados: preserva rascunho, não reenvia o fragmento e só gera outro miniapp após clique', async ({
  page,
}) => {
  const ask = 'Quero ajustar o andamento do metrônomo.',
    part = '{"html":"FRAGMENTO_PRIVADO';
  const req = await mock(page, ['tools', 'response_format'], (r, b, n) => {
    if (n === 1) return r.fulfill({ json: completion({ content: 'Mensagem anterior aceita.' }) });
    if (n === 2)
      return r.fulfill({
        contentType: 'text/event-stream',
        body:
          event({
            tool_calls: [
              {
                index: 0,
                id: 'c_incompleta',
                type: 'function',
                function: { name: 'miniapp', arguments: part },
              },
            ],
          }) + end,
      });
    return r.fulfill({ json: completion({ content: JSON.stringify(examples.miniapp) }) });
  });
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/#/assistente');
  await send(page, 'Pergunta anterior.');
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  await box(page).fill(ask);
  await page.getByRole('button', { name: 'Contexto da mensagem' }).click();
  await page.getByLabel(/Incluir meu estudo no aparelho/).check();
  await page.keyboard.press('Escape');
  await box(page).press('Enter');
  const retry = page.getByRole('button', { name: 'Gerar miniapp novamente' });
  await expect(retry).toBeVisible();
  await expect(box(page)).toHaveValue(ask);
  await expect(page.locator('iframe,.gen-view')).toHaveCount(0);
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  await expect(page.locator('body')).not.toContainText('FRAGMENTO_PRIVADO');
  expect(await page.evaluate((k) => sessionStorage.getItem(k), history)).not.toContain(
    'FRAGMENTO_PRIVADO',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(JSON.stringify(req[1].messages)).toContain('estudo_no_aparelho');
  await page.getByRole('button', { name: 'Contexto da mensagem' }).click();
  await expect(page.getByLabel(/Incluir meu estudo no aparelho/)).not.toBeChecked();
  await expect(page.getByLabel(/Incluir mensagens recentes/)).not.toBeChecked();
  await page.getByText('Ver as mensagens de base').click();
  const preview = JSON.parse(
    (await page.getByRole('region', { name: 'Mensagens do envio à IA' }).textContent())!,
  );
  await page.keyboard.press('Escape');
  expect(req).toHaveLength(2);
  await retry.click();
  await expect(page.frameLocator('iframe').locator('output')).toContainText('80');
  await expect(page.locator('.chat-reply')).toHaveCount(2);
  const b = req[2];
  expect(b.response_format).toEqual({ type: 'json_object' });
  expect(b.tools).toBeUndefined();
  expect(b.messages).toEqual([
    { role: 'system', content: singleJsonGuide('miniapp') + preview[0].content },
    { role: 'user', content: ask },
  ]);
  expect(JSON.stringify(b)).not.toMatch(
    /estudo_no_aparelho|FRAGMENTO_PRIVADO|Mensagem anterior aceita|desconto\(/,
  );
  expect(req).toHaveLength(3);
});

test('regeneração sem json_object oferece só a ferramenta que falhou e recusa a troca por outra', async ({
  page,
}) => {
  const req = await mock(page, ['tools'], (r, b, n) =>
    r.fulfill({
      json:
        n === 1
          ? completion(
              {
                tool_calls: [
                  { ...call('grafico', {}), function: { name: 'grafico', arguments: ' ' } },
                ],
              },
              'tool_calls',
            )
          : toolReply('calculadora'),
    }),
  );
  await page.goto('/#/assistente');
  await send(page, 'Compare estas medidas em um gráfico.');
  await page.getByRole('button', { name: 'Gerar interface novamente' }).click();
  await expect(page.locator('.chat-status')).toContainText('não corresponde');
  await expect(page.locator('.gen-view,.chat-reply')).toHaveCount(0);
  expect(req).toHaveLength(2);
  expect(req[1].tools?.map((t) => t.function.name)).toEqual(['grafico']);
  expect(req[1].response_format).toBeUndefined();
});

test('corte nativo em SSE prevalece mesmo com argumentos legíveis; editar desfaz a tentativa direcionada', async ({
  page,
}) => {
  const final =
    'data: ' +
    JSON.stringify({
      model,
      choices: [
        { index: 0, delta: {}, finish_reason: 'tool_calls', native_finish_reason: 'max_tokens' },
      ],
    }) +
    '\n\ndata: [DONE]\n\n';
  const req = await mock(page, ['tools'], (r, b, n) =>
    n === 1
      ? r.fulfill({
          contentType: 'text/event-stream',
          body:
            event({ tool_calls: [{ ...call('miniapp', examples.miniapp.props), index: 0 }] }) +
            final,
        })
      : r.fulfill({ json: completion({ content: 'Explicação em texto.' }) }),
  );
  await page.goto('/#/assistente');
  await send(page, 'Monte um instrumento.');
  await expect(page.locator('.chat-status')).toContainText('limite de saída');
  await expect(page.locator('iframe,.chat-reply')).toHaveCount(0);
  const retry = page.getByRole('button', { name: 'Gerar miniapp novamente' });
  await expect(retry).toBeVisible();
  await box(page).fill('Prefiro outra coisa.');
  await expect(retry).toHaveCount(0);
  expect(req).toHaveLength(1);
  await box(page).press('Enter');
  await expect(page.locator('.chat-reply')).toContainText('Explicação em texto');
  expect(req[1].tools?.map((t) => t.function.name)).toEqual(toolNames);
});

test('Enter no rascunho preservado também refaz só o instrumento anterior em tools; a resposta funciona', async ({
  page,
}) => {
  const req = await mock(page, ['tools'], (r, b, n) =>
    r.fulfill({
      json:
        n === 1
          ? completion(
              {
                tool_calls: [
                  {
                    ...call('calculadora', {}),
                    function: { name: 'calculadora', arguments: '{"a":4,' },
                  },
                ],
              },
              'tool_calls',
            )
          : toolReply('calculadora'),
    }),
  );
  await page.goto('/#/assistente');
  await send(page, 'Se cada centímetro representa 25 metros, quanto representam 4?');
  await expect(page.getByRole('button', { name: 'Gerar interface novamente' })).toBeVisible();
  await expect(box(page)).toBeFocused();
  expect(req).toHaveLength(1);
  await box(page).press('Enter');
  await expect(page.getByLabel('Resultado')).toContainText('100');
  await page.getByLabel('Primeiro valor').fill('6');
  await expect(page.getByLabel('Resultado')).toContainText('150');
  expect(req).toHaveLength(2);
  expect(req[1].tools?.map((t) => t.function.name)).toEqual(['calculadora']);
  expect(req[1].response_format).toBeUndefined();
});

test('se a oferta estruturada desaparecer, a tentativa de interface não envia a pergunta só para receber prosa', async ({
  page,
}) => {
  let lookups = 0,
    posts = 0;
  await page.route(origin + '/models', (r) =>
    r.fulfill({ json: { data: [card(++lookups === 1 ? ['tools'] : [])] } }),
  );
  await page.route(origin + '/chat/completions', (r) => {
    posts++;
    return r.fulfill({
      json: completion(
        {
          tool_calls: [
            {
              ...call('miniapp', {}),
              function: { name: 'miniapp', arguments: '{"titulo":"rascunho' },
            },
          ],
        },
        'tool_calls',
      ),
    });
  });
  await page.goto('/#/assistente');
  const ask = 'Quero um contador de pulsos.';
  await send(page, ask);
  await page.getByRole('button', { name: 'Gerar miniapp novamente' }).click();
  await expect(page.locator('.chat-status')).toContainText('Seu pedido não foi enviado');
  await expect(box(page)).toHaveValue(ask);
  await expect(page.locator('iframe,.chat-reply')).toHaveCount(0);
  expect(posts).toBe(1);
  expect(lookups).toBe(2);
});
