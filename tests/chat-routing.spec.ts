import { selectTool } from './fixtures/chat-tools';
import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { taskForQuestion } from '../src/assistant/chatTask';
import { planInquiry } from '../src/assistant/inquiry';
import { outputMode } from '../src/assistant/output/folio';
import { fitRoute, readCards, selectRoute } from '../src/assistant/modelRoute';
import type { AIMessage } from '../src/assistant/provider';
import { examples } from './fixtures/interfaces';

const card = (
  id: string,
  output: number,
  queued?: number,
  params: string[] = [],
  context = 16384,
) => ({
  id,
  owned_by: 'aihorde',
  context_length: context,
  supported_parameters: params,
  top_provider: { max_completion_tokens: output },
  x_horde: { workers: 1, queued },
});
const reason = ['reasoning_effort'];
const modes = ['rapido', 'pro'] as const;
const fileAsk = 'Crie um site de página de vendas em HTML para o livro Maré Baixa.';

test('o perfil é da pergunta e da saída autorizada, não de uma palavra isolada', () => {
  for (const [ask, choice, task] of [
    ['O que é HTML?', 'direct', 'brief'],
    ['O que é HTML? Responda apenas em texto.', 'direct', 'brief'],
    ['Compare juros simples e compostos somente em texto.', 'direct', 'analysis'],
    ['Compare as medidas em um arquivo: entregue em CSV.', 'direct', 'document'],
    [fileAsk, 'direct', 'document'],
    ['Quanto é 3 + 5? Responda em uma frase.', 'content', 'brief'],
    ['Explique por etapas a diferença entre um arquivo HTML e um XML.', 'direct', 'analysis'],
    ['Como funciona uma calculadora?', 'direct', 'conversation'],
    ['Quero uma pista para ler o gráfico.', 'direct', 'brief'],
    ['Quero uma calculadora para testar a escala do desenho.', 'direct', 'interface'],
    ['Quero ajustar o número de parcelas e ver como muda o valor.', 'direct', 'interface'],
    ['Crie um miniapp em HTML para variar o tempo.', 'direct', 'interface'],
    ['Crie um miniapp em HTML para variar o tempo.', 'content', 'document'],
    ['Pesquise o que é uma xiloteca.', 'direct', 'analysis'],
    [fileAsk, 'page', 'page'],
  ] as const) {
    const format = outputMode(choice, ask);
    expect(taskForQuestion(ask, format, planInquiry(ask, null, true, false)), ask).toBe(task);
  }
});

test('Rápido compara a fila só com espaço útil; Pro troca janela excedente por espaço de saída ou análise', () => {
  const cards = readCards([
    card('a', 512, 0, reason, 131072),
    card('b', 2480, 1),
    card('c', 4096, 8),
    card('d', 1500, 2, reason),
    card('e', 820, 1, reason),
    card('bad:variant', 8192, 0, reason),
    { ...card('fora', 8192, 0), owned_by: 'outro' },
  ]);
  expect(cards.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  const route = (aiMode: (typeof modes)[number], task: 'analysis' | 'document' | 'brief') =>
    selectRoute(cards, 1100, { aiMode, task }, true);
  for (const mode of modes)
    expect(route(mode, 'brief')).toMatchObject({ ids: ['a'], effort: 'none' });
  expect(route('rapido', 'document')).toMatchObject({ ids: ['b'], tokens: 2480 });
  expect(route('pro', 'document')).toMatchObject({ ids: ['c'], tokens: 4096 });
  expect(route('rapido', 'analysis')).toMatchObject({ ids: ['e'], tokens: 820, effort: 'low' });
  expect(route('pro', 'analysis')).toMatchObject({ ids: ['d'], tokens: 1500, effort: 'low' });
  for (const aiMode of modes) {
    expect(
      selectRoute(
        readCards([card('curto', 220, 0), card('melhor', 640)]),
        250,
        { aiMode, task: 'document' },
        true,
      ),
    ).toMatchObject({ ids: ['melhor'], tokens: 640 });
    expect(selectRoute(cards, 131072 - 199, { aiMode, task: 'document' }, true)).toBeNull();
  }
});

test('qualquer ID autorizado cabe no mesmo contrato; não mistura esforços, capacidades ou filas desconhecidas', () => {
  const cards = readCards([
    card('sufixo-invalido:1', 4096, 0),
    card('fila-desconhecida', 4096, undefined, reason),
    ...['a', 'b', 'c', 'd'].map((id) => card(id, 4096, 1, reason)),
    card('sem-controle', 4096, 1),
    card('curto', 400, 0, reason),
    card('maior-fila', 4096, 2, reason),
  ]);
  for (const aiMode of modes) {
    expect(selectRoute(cards, 1100, { aiMode, task: 'document' }, true)).toMatchObject({
      ids: ['a', 'b', 'c'],
      effort: 'none',
      tools: false,
      json: false,
    });
    expect(
      selectRoute(
        readCards([card('tambem-faz-apps', 4096, 1, ['response_format', 'tools'])]),
        1000,
        { aiMode, task: 'brief' },
        true,
        3000,
        200,
      ),
    ).toMatchObject({ ids: ['tambem-faz-apps'], tools: false, json: false });
    // One dual-capability card: native tools leave only 288 tokens. JSON can
    // return a complete program; prose isn't an equivalent interface channel.
    const dual = readCards([
      card('dois-canais', 4096, 1, ['response_format', 'tools'], 2300),
      card('prosa', 4096, 0),
    ]);
    expect(selectRoute(dual, 512, { aiMode, task: 'interface' }, true, 3000, 200)).toMatchObject({
      ids: ['dois-canais'],
      tokens: aiMode === 'rapido' ? 1536 : 1688,
      json: true,
      tools: false,
    });
    expect(
      selectRoute(dual, 512, { aiMode, task: 'interface', budget: 'compact' }, true, 3000, 200),
    ).toMatchObject({
      ids: ['prosa'],
      tokens: aiMode === 'rapido' ? 200 : 256,
      json: false,
      tools: false,
    });
  }
});

test('a análise reserva saída antes de pedir esforço, só em trabalhadores compatíveis', () => {
  const route = (mode: 'auto' | 'pro', pool: ReturnType<typeof card>[], compact = false) =>
    selectRoute(
      readCards(pool),
      1000,
      { aiMode: mode, task: 'analysis', budget: compact ? 'compact' : 'standard' },
      true,
      2500,
      600,
    );
  // A schema on a short worker is not evidence of better reasoning.
  expect(
    route('auto', [card('estreito', 512, 0, ['tools', ...reason]), card('cabe', 2048, 1)]),
  ).toMatchObject({ ids: ['cabe'], tokens: 2048, tools: false, effort: undefined });
  expect(route('auto', [card('limitado', 512, 0, [...reason, 'response_format'])])).toMatchObject({
    ids: ['limitado'],
    tokens: 512,
    effort: 'none',
    json: false,
  });
  for (const [room, effort] of [
    [512, 'none'],
    [1024, 'low'],
    [3071, 'low'],
    [3072, 'medium'],
  ] as const) {
    expect(route('pro', [card('apto', room, 0, reason)])).toMatchObject({ tokens: room, effort });
  }
  expect(route('pro', [card('sem-controle', 4096, 1)])?.effort).toBeUndefined();
  expect(route('pro', [card('apto', 4096, 0, [...reason, 'tools'])], true)).toMatchObject({
    tokens: 256,
    effort: 'none',
    tools: false,
  });
});

test('encaixe usa a entrada real: preserva a ficha e a pergunta e não descarta memória que outro modelo comporta', () => {
  const messages: AIMessage[] = [
    { role: 'system', content: 'Regras e ficha autorizada para este envio.' },
    { role: 'user', content: 'Assunto anterior.' },
    { role: 'assistant', content: 'x'.repeat(4800) },
    { role: 'user', content: 'Qual é o título?' },
    { role: 'assistant', content: 'Maré Baixa.' },
    { role: 'user', content: fileAsk },
  ];
  for (const aiMode of modes) {
    const p = { aiMode, task: 'document', contentOnly: true } as const;
    const small = card('janela-justa', 4096, 0, reason, 4430);
    const fit = (pool: ReturnType<typeof card>[], priorities?: number[]) =>
      fitRoute(readCards(pool), messages, p, true, 0, priorities);
    expect(fit([small], [0, 2])?.input).toEqual([messages[0], ...messages.slice(-3)]);
    expect(fit([small, card('cabe-tudo', 4096, 4, reason)], [0, 2])).toMatchObject({
      input: messages,
      route: { ids: ['cabe-tudo'] },
    });
    expect(fit([small])?.input).toEqual(messages); // no permission to prune these pairs
  }
});

const origin = 'https://oai.aihorde.net/v1';
type Body = {
  model?: string;
  models?: string[];
  messages: AIMessage[];
  max_tokens: number;
  reasoning_effort?: string;
  tools?: { function: { name: string } }[];
  response_format?: unknown;
};
const completion = (content: string, finish_reason = 'stop') => ({
  choices: [{ finish_reason, message: { role: 'assistant', content } }],
});
async function network(
  page: Page,
  cards: ReturnType<typeof card>[] | ((read: number) => ReturnType<typeof card>[]),
  reply: (body: Body) => object,
) {
  let catalogues = 0;
  const posts: Body[] = [],
    other: string[] = [];
  await page.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.href === origin + '/models') {
      catalogues++;
      return r.fulfill({ json: { data: typeof cards === 'function' ? cards(catalogues) : cards } });
    }
    if (u.href === origin + '/chat/completions') {
      const b: Body = r.request().postDataJSON();
      posts.push(b);
      // The provider is free to pick even the LAST entry of an offered list.
      return r.fulfill({ json: { model: b.models?.at(-1) ?? b.model, ...reply(b) } });
    }
    if (u.hostname === '127.0.0.1') return r.continue();
    other.push(u.href);
    return r.abort();
  });
  return { posts, catalogues: () => catalogues, other };
}
const box = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const pool = [
  card('rota-a', 512, 0, [], 131072),
  card('rota-b', 2048, 1, reason),
  card('rota-c', 3072, 2, reason),
  card('rota-d', 4096, 8, reason),
  card('rota-e', 3072, 5, ['tools', 'response_format']),
];
const html =
  '<!doctype html>\n<html lang="pt-BR"><title>Maré Baixa</title><main><h1>Maré Baixa</h1><p>Uma história do litoral.</p></main></html>\n';

const fullHtml = html.replace(
  '</main>',
  '<section><h2>Folheie a amostra</h2>' +
    Array.from(
      { length: 48 },
      (_, i) =>
        `<article><h3>Trecho ${i + 1}</h3><p>O barco chega à enseada. Na feira, cada morador reconhece uma história nas marcas deixadas pela maré.</p></article>`,
    ).join('\n') +
    '</section></main>',
);

for (const mode of modes)
  test(`${mode}: quatro perguntas, mesmo catálogo; a geração recebe o modelo, o canal e o espaço da tarefa`, async ({
    page,
  }) => {
    const asks = [
      'O que é HTML?',
      'Compare HTML e Markdown, com exemplos e uma justificativa.',
      fileAsk,
      'Crie um gráfico para comparar as medidas da sombra.',
    ];
    const net = await network(page, pool, (b) => {
      const ask = b.messages.at(-1)!.content;
      if (ask === fileAsk)
        return b.max_tokens >= 2304 && !b.tools && !b.response_format
          ? completion(fullHtml)
          : completion('INCOMPLETO', 'length');
      if (ask === asks[3] && b.tools)
        return {
          choices: [
            {
              finish_reason: 'tool_calls',
              message: {
                role: 'assistant',
                content: null,
                tool_calls: [
                  {
                    id: 'call_1',
                    type: 'function',
                    function: {
                      name: 'grafico',
                      arguments: JSON.stringify(examples.grafico.props),
                    },
                  },
                ],
              },
            },
          ],
        };
      return completion(
        ask === asks[0]
          ? 'HTML é uma linguagem de marcação.'
          : 'Markdown usa marcadores; HTML usa elementos.',
      );
    });
    await page.clock.setFixedTime(new Date('2026-11-27T15:00:00Z'));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/assistente');
    await page.getByLabel('Modo de IA').selectOption(mode);
    const labels = [
      'resposta breve',
      'análise ou síntese',
      'texto ou arquivo completo',
      'recurso interativo',
    ];
    for (const [i, ask] of asks.entries()) {
      await box(page).fill(ask);
      await selectTool(page, 'Contexto da mensagem');
      const dialog = page.getByRole('dialog');
      await expect(dialog).toContainText('Seleção para esta pergunta: ' + labels[i]);
      if (i) await dialog.getByLabel('Incluir mensagens recentes desta conversa.').uncheck();
      await page.keyboard.press('Escape');
      expect(net.catalogues()).toBe(i ? 1 : 0);
      expect(net.posts).toHaveLength(i);
      await box(page).press('Enter');
      await expect(page.locator('.chat-reply')).toHaveCount(i + 1);
      const b = net.posts[i];
      expect(b.messages).toHaveLength(2);
      expect(b.messages.at(-1)?.content).toBe(ask);
      expect(b.model).toBe(
        [
          'rota-a',
          mode === 'rapido' ? 'rota-b' : 'rota-c',
          mode === 'rapido' ? 'rota-c' : 'rota-d',
          'rota-e',
        ][i],
      );
      expect(b.models).toBeUndefined();
      expect(b.max_tokens).toBe(
        (mode === 'rapido' ? [256, 1024, 3072, 1536] : [512, 3072, 4096, 3072])[i],
      );
      expect(b.reasoning_effort).toBe(
        [undefined, mode === 'rapido' ? 'low' : 'medium', 'none', undefined][i],
      );
      expect(b.response_format).toBeUndefined();
      if (i === 3) {
        expect(b.tools?.map((t) => t.function.name)).toContain('miniapp');
        await expect(page.locator('.gen-view')).toContainText(examples.grafico.props.titulo);
      } else expect(b.tools).toBeUndefined();
      if (i === 2) {
        expect(b.messages[0].content).not.toMatch(/45 palavras|CONSULTAR_FONTE/);
        const wait = page.waitForEvent('download');
        await page.getByRole('button', { name: 'Baixar index.html', exact: true }).click();
        const download = await wait;
        expect(download.suggestedFilename()).toBe('index.html');
        expect(fullHtml.length).toBeGreaterThan(6000);
        expect(await readFile((await download.path())!, 'utf8')).toBe(fullHtml);
      }
    }
    expect(net.posts).toHaveLength(4);
    expect(net.catalogues()).toBe(1);
    expect(net.other).toEqual([]);
    expect(await page.locator('body').innerText()).not.toMatch(/rota-[abcde]/);
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toMatch(/rota-[abcde]/);
  });

test('sem mudar de Auto: pergunta curta e problema em etapas têm envios diferentes, sem trocar de provedor ou repetir a geração', async ({
  page,
}) => {
  const small = card('simples', 512, 0, ['tools']);
  const net = await network(
    page,
    (n) => (n === 1 ? [small] : [small, card('analise', 4096, 1, reason)]),
    () => completion('Resposta de ensaio.'),
  );
  await page.clock.setFixedTime(new Date('2026-11-27T12:00:00Z'));
  await page.goto('/#/assistente');
  const questions = [
    'Em uma frase, o que é uma tarifa fixa?',
    'A cobra R$ 18 mais R$ 2 por aula; B cobra R$ 6 por aula. Qual compensa para 4 e 10 aulas? Justifique.',
  ];
  for (const [i, ask] of questions.entries()) {
    await box(page).fill(ask);
    await selectTool(page, 'Contexto da mensagem');
    await expect(page.getByRole('dialog')).toContainText(
      'Seleção para esta pergunta: ' + ['resposta breve', 'análise ou síntese'][i],
    );
    await page.keyboard.press('Escape');
    expect(net.posts).toHaveLength(i);
    expect(net.catalogues()).toBe(i);
    await box(page).press('Enter');
    await expect(page.locator('.chat-reply')).toHaveCount(i + 1);
  }
  expect(net.posts.map((b) => [b.model, b.max_tokens, b.reasoning_effort])).toEqual([
    ['simples', 512, undefined],
    ['analise', 2048, 'low'],
  ]);
  for (const b of net.posts) {
    expect(b.tools || b.response_format).toBeFalsy();
    expect(b).toMatchObject({ horde: { trusted_workers: true, include_reasoning: false } });
  }
  expect(net.posts[1].messages[0].content).toContain('com base nos dados');
  expect(net.posts[1].messages.slice(1)).toEqual([
    { role: 'user', content: questions[0] },
    { role: 'assistant', content: 'Resposta de ensaio.' },
    { role: 'user', content: questions[1] },
  ]);
  expect(net.catalogues()).toBe(2);
  expect(net.other).toEqual([]);
});

test('catálogo limitado: usa a maior saída viável, preserva o pedido cortado e só refaz por escolha explícita', async ({
  page,
}) => {
  const net = await network(
    page,
    [card('livre', 256, 0), card('menos-curto', 640, 3, reason)],
    (b) =>
      b.model === 'menos-curto'
        ? completion('<html>FRAGMENTO_NAO_REENVIAR', 'length')
        : completion(html),
  );
  await page.goto('/#/assistente');
  await page.getByLabel('Modo de IA').selectOption('rapido');
  await box(page).fill(fileAsk);
  await box(page).press('Enter');
  await expect(page.locator('.chat-status')).toContainText('limite de saída');
  await expect(box(page)).toHaveValue(fileAsk);
  await expect(page.locator('.chat-reply')).toHaveCount(0);
  await expect(page.getByText(/Exemplo pronto, não gerado para este pedido/)).toBeVisible();
  expect(net.posts).toHaveLength(1);
  expect(net.posts[0]).toMatchObject({
    model: 'menos-curto',
    max_tokens: 640,
    reasoning_effort: 'none',
  });
  await page.getByRole('button', { name: 'Tentar versão menor' }).click();
  await expect(page.getByRole('button', { name: 'Baixar index.html', exact: true })).toBeVisible();
  expect(net.posts).toHaveLength(2);
  expect(net.posts[1]).toMatchObject({ model: 'livre', max_tokens: 200 });
  expect(JSON.stringify(net.posts[1])).not.toContain('FRAGMENTO_NAO_REENVIAR');
  expect(net.other).toEqual([]);
});

test('um catálogo recente mas curto para o arquivo é reconsultado antes do único POST da página', async ({
  page,
}) => {
  const small = card('curto', 512, 0),
    large = card('agora-disponivel', 4096, 2, reason);
  const net = await network(
    page,
    (n) => (n === 1 ? [small] : [large]),
    (b) => completion(b.model === small.id ? 'HTML estrutura o conteúdo.' : html),
  );
  await page.clock.setFixedTime(new Date('2026-11-27T12:00:00Z'));
  await page.goto('/#/assistente');
  await page.getByLabel('Modo de IA').selectOption('pro');
  await box(page).fill('O que é HTML?');
  await box(page).press('Enter');
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  expect(net.catalogues()).toBe(1);
  await box(page).fill(fileAsk);
  await box(page).press('Enter');
  await expect(page.getByRole('button', { name: 'Baixar index.html', exact: true })).toBeVisible();
  expect(net.posts.map((b) => [b.model, b.max_tokens])).toEqual([
    [small.id, 512],
    [large.id, 4096],
  ]);
  expect(net.catalogues()).toBe(2);
  expect(net.other).toEqual([]);
});

test('a síntese reavalia a tarefa incluindo o custo das leituras, sem oferecer ferramentas', async ({
  page,
}) => {
  const net = await network(page, pool, (b) =>
    completion(
      b.model === 'rota-a'
        ? 'CONSULTAR_FONTE'
        : 'Uma xiloteca é uma coleção de madeiras para estudo [1].',
    ),
  );
  const queries: string[] = [];
  await page.route('https://pt.wikipedia.org/w/api.php?**', (r) => {
    queries.push(new URL(r.request().url()).searchParams.get('gsrsearch')!);
    return r.fulfill({
      json: {
        batchcomplete: true,
        query: {
          pages: [
            {
              pageid: 42,
              ns: 0,
              index: 1,
              title: 'Xiloteca',
              extract:
                'Uma xiloteca guarda amostras de madeira usadas para estudo e identificação das espécies.',
            },
          ],
        },
      },
    });
  });
  await page.goto('/#/assistente');
  await page.getByLabel('Modo de IA').selectOption('pro');
  await box(page).fill('O que é uma xiloteca?');
  await box(page).press('Enter');
  await expect(page.getByRole('region', { name: 'Fontes consultadas' })).toBeVisible();
  expect(net.posts.map((b) => [b.model, b.reasoning_effort, b.max_tokens])).toEqual([
    ['rota-a', undefined, 512],
    ['rota-c', 'medium', 3072],
  ]);
  const synthesis = net.posts[1];
  expect(synthesis.tools).toBeUndefined();
  expect(synthesis.response_format).toBeUndefined();
  expect(JSON.parse(synthesis.messages.at(-1)!.content).leituras).toHaveLength(1);
  expect(queries).toEqual(['xiloteca']);
  expect(net.other).toEqual([]);
  await expect(page.locator('.chat-reply')).toHaveCount(1);
});

test('o contrato completo de ferramentas que mal cabe não toma o espaço do recurso pedido', async ({
  page,
}) => {
  const net = await network(page, [card('limitado', 4096, 1, ['tools'], 8500)], () => ({
    choices: [
      {
        finish_reason: 'tool_calls',
        message: {
          role: 'assistant',
          content: null,
          tool_calls: [
            {
              id: 'call_1',
              type: 'function',
              function: { name: 'grafico', arguments: JSON.stringify(examples.grafico.props) },
            },
          ],
        },
      },
    ],
  }));
  await page.goto('/#/assistente');
  await page.getByLabel('Modo de IA').selectOption('pro');
  await box(page).fill('Crie um gráfico da sombra com medidas de 80 e 30 cm.');
  await box(page).press('Enter');
  await expect(page.locator('.chat-reply .gen-view')).toContainText(examples.grafico.props.titulo);
  expect(net.posts).toHaveLength(1);
  const b = net.posts[0];
  expect(b.tools?.map((t) => t.function.name)).toContain('miniapp');
  expect(b.tools?.map((t) => t.function.name)).not.toContain('aplicativo');
  expect(b.tools).toHaveLength(9);
  expect(b.max_tokens).toBeGreaterThanOrEqual(2304);
  expect(b.response_format).toBeUndefined();
  expect(net.other).toEqual([]);
});

test('revogação durante a atualização do catálogo barra o POST que levaria a nova pergunta', async ({
  page,
}) => {
  const small = card('curto', 512, 0);
  let revoked = false,
    denied = 0;
  const net = await network(
    page,
    (n) => {
      if (n === 1) return [small];
      revoked = true;
      return pool;
    },
    () => completion('HTML organiza o conteúdo.'),
  );
  await page.route('**/api/escola/sessao', (r) => {
    if (revoked && r.request().headers()['x-prisma-pessoa']) {
      denied++;
      return r.fulfill({ status: 403, json: { error: 'Acesso revogado.' } });
    }
    return r.fulfill({
      json: {
        me: revoked ? null : { id: 'teste-escolha', role: 'familia', name: 'Família de teste' },
      },
    });
  });
  await page.goto('/#/assistente');
  await page.getByLabel('Modo de IA').selectOption('pro');
  await box(page).fill('O que é HTML?');
  await box(page).press('Enter');
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  await box(page).fill(fileAsk);
  await box(page).press('Enter');
  await expect.poll(() => denied).toBeGreaterThan(0);
  await expect(page.locator('.chat-rail-bottom')).toContainText('Estudo livre');
  expect(net.catalogues()).toBe(2);
  expect(net.posts).toHaveLength(1);
  expect(net.posts[0].messages.at(-1)?.content).toBe('O que é HTML?');
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(fileAsk);
  expect(net.other).toEqual([]);
});
