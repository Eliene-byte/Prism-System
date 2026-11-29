import { tools, selectTool } from './fixtures/chat-tools';
import { test, expect, type Page } from '@playwright/test';
import { needsEvidence, planInquiry } from '../src/assistant/inquiry';
import { citesReadings } from '../src/assistant/answerInquiry';
import { readReadings } from '../src/assistant/research';
const api = 'https://oai.aihorde.net/v1',
  wiki = 'https://pt.wikipedia.org/w/api.php',
  news = 'https://servicodados.ibge.gov.br/api/v3/noticias/',
  article =
    'https://agenciadenoticias.ibge.gov.br/agencia-noticias/2012-agencia-de-noticias/noticias/12345-censo',
  title = 'Xiloteca',
  excerpt =
    'Uma xiloteca é uma coleção de amostras de madeira usada para estudo e identificação das espécies.',
  wikiHit = {
    pageid: 42,
    ns: 0,
    title,
    extract: excerpt,
    index: 1,
    fullurl: 'https://nao-e-uma-fonte.invalid/',
  },
  url = 'https://pt.wikipedia.org/?curid=42',
  card = {
    id: 'modelo-de-pesquisa',
    owned_by: 'aihorde',
    x_horde: { workers: 1 },
    context_length: 16384,
    top_provider: { max_completion_tokens: 2048 },
    supported_parameters: ['reasoning_effort'],
  };
type Body = {
  messages: { role: string; content: string }[];
  reasoning_effort?: string;
  horde: { include_reasoning: boolean };
  max_tokens: number;
};
const input = (p: Page) => p.getByLabel('Sua mensagem ao assistente'),
  notes = (p: Page) => p.getByRole('region', { name: 'Fontes consultadas' }),
  send = async (p: Page, s: string) => {
    await input(p).fill(s);
    await input(p).press('Enter');
  },
  answer = (content: string, end = 'stop') => ({
    model: card.id,
    choices: [
      { message: { content, reasoning_content: 'BASTIDOR NÃO VISÍVEL' }, finish_reason: end },
    ],
  }),
  wikiData = (pages: unknown[]) => ({ batchcomplete: true, query: { pages } });
async function provider(
  p: Page,
  respond: (n: number, b: Body) => ReturnType<typeof answer> | number,
) {
  let catalog = 0;
  const sent: Body[] = [];
  await p.route(api + '/models', (r) => {
    catalog++;
    return r.fulfill({ json: { data: [card] } });
  });
  await p.route(api + '/chat/completions', (r) => {
    const b: Body = r.request().postDataJSON();
    sent.push(b);
    const response = respond(sent.length, b);
    return typeof response === 'number'
      ? r.fulfill({ status: response, json: { error: 'indisponível' } })
      : r.fulfill({ json: response });
  });
  return { sent, catalog: () => catalog };
}

test('plano de pesquisa: tema só da pergunta, formato sensível ao retorno e rejeição de links ou citações indevidas', () => {
  for (const a of ['Pesquise isso na internet.', 'Pesquise na web', 'pesquise esse tema'])
    expect(planInquiry(a, null, true, false).pause).toBe('sem-tema');
  expect(planInquiry('Pesquise o que é a fotossíntese.', null, true, false)).toMatchObject({
    query: 'fotossíntese',
    searchFirst: true,
    ibge: null,
  });
  for (const q of [
    'Pesquise o CPF 123.456.789-00',
    'Consulte meu boletim',
    'Pesquise a@exemplo.br',
    'Busque minha escola',
    'Pesquise meu desempenho',
    'Consulte https://example.org',
  ])
    expect(planInquiry(q, null, true, false).query).toBe('');
  expect(planInquiry('Pesquise o Censo 2022', 'desafio', true, true)).toMatchObject({
    approach: 'desafio',
    query: '',
    ibge: null,
  });
  expect(planInquiry('Explique sem pesquisar na internet', null, true, false).query).toBe('');
  expect(planInquiry('Quanto mudou o IPCA de 2023 a 2024?', null, true, false).ibge).toBe('IPCA');
  expect(planInquiry('Qual é a cotação do dólar hoje?', null, true, false).searchFirst).toBe(true);
  expect(planInquiry('Quero praticar luz hoje.', null, true, false).searchFirst).toBe(false);
  expect(planInquiry('Continue assim.', null, true, false, 'pista').approach).toBe('pista');
  expect(planInquiry('Ainda não entendi.', null, true, false, 'exemplo').approach).toBe('etapas');
  for (const q of [
    'CONSULTAR_FONTE',
    'Não sei ao certo.',
    'Infelizmente, não tenho dados suficientes.',
    'Desculpe, mas não posso confirmar isso.',
  ])
    expect(needsEvidence(q)).toBe(true);
  expect(needsEvidence('Não posso ajudar com esse pedido.')).toBe(false);
  for (const text of [
    'SEM_BASE',
    'Um dado sem referência.',
    'Fato apoiado por [0].',
    'Segundo [1] e [9].',
    'Leia [1](https://outro.invalid).',
  ])
    expect(citesReadings(text, 2)).toBe(false);
  expect(citesReadings('A observação está descrita em [2].', 2)).toBe(true);
  const pack = { at: '2026-11-27T00:00:00.000Z', sources: [{ site: 'wiki', title, excerpt, url }] };
  expect(readReadings(pack)).toEqual(pack);
  for (const bad of [
    'javascript:alert(1)',
    'https://pt.wikipedia.org.evil.invalid/?curid=42',
    'https://agenciadenoticias.ibge.gov.br@evil.invalid/agencia-noticias/x',
  ])
    expect(readReadings({ ...pack, sources: [{ ...pack.sources[0], url: bad }] })).toBeUndefined();
});

test('só os dados do enunciado: reconhece o que falta sem enviar a incerteza a uma busca pública', async ({
  page,
}) => {
  for (const ask of [
    'Responda apenas com os dados fornecidos.',
    'Use somente o texto acima.',
    'Use somente estes valores.',
  ]) {
    expect(planInquiry(ask, null, true, false)).toMatchObject({
      suppliedOnly: true,
      query: '',
      searchFirst: false,
    });
  }
  expect(planInquiry('Pesquise apenas no IBGE sobre o Censo.', null, true, false)).toMatchObject({
    suppliedOnly: false,
    searchFirst: true,
  });
  const searches: string[] = [];
  await page.route(wiki + '?**', (r) => {
    searches.push(r.request().url());
    return r.abort();
  });
  const result =
    'Não há dados suficientes. Sabemos apenas que há pelo menos 12 peças; falta a quantidade da caixa B.';
  const m = await provider(page, () => answer(result));
  await page.goto('/#/assistente');
  await send(
    page,
    'A caixa A tem 12 peças e a B está fechada. Avalie o total usando só esses dados.',
  );
  await expect(page.locator('.reply-prose')).toHaveText(result);
  expect(searches).toEqual([]);
  expect(m.sent).toHaveLength(1);
  expect(m.sent[0].messages[0].content).not.toContain('CONSULTAR_FONTE');
});

test('uma abstenção dispara busca real no transporte e uma única síntese; referências sobrevivem à recarga; a ajuda muda sem pesquisar de novo', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const queries: string[] = [];
  await page.route(wiki + '?**', async (r) => {
    queries.push(new URL(r.request().url()).searchParams.get('gsrsearch')!);
    const headers = await r.request().allHeaders();
    for (const h of ['cookie', 'authorization', 'referer']) expect(headers[h]).toBeUndefined();
    await r.fulfill({ json: wikiData([wikiHit]) });
  });
  const m = await provider(page, (n) =>
    answer(
      [
        'Não tenho informações suficientes para confirmar.',
        'Uma xiloteca guarda amostras de madeira para identificação e estudo [1].\n\n::grifo ideia: amostras de madeira',
        'Imagine uma biblioteca de madeiras.',
        'Primeiro observe a amostra; depois compare as fibras.',
      ][n - 1] || 'Fim.',
    ),
  );
  await page.goto('/#/assistente');
  await selectTool(page, 'Sugestões de perguntas');
  await page.getByRole('button', { name: 'Pesquisar com fontes' }).click();
  await expect(input(page)).toHaveValue(/Caatinga/);
  expect(m.catalog()).toBe(0);
  expect(queries).toEqual([]);
  await send(page, 'O que é uma xiloteca?');
  await expect(notes(page)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(queries).toEqual(['xiloteca']);
  expect(m.sent).toHaveLength(2);
  expect(m.sent[0].messages.at(-1)?.content).toBe('O que é uma xiloteca?');
  const payload = JSON.parse(m.sent[1].messages.at(-1)!.content);
  expect(payload.leituras).toEqual([
    { numero: 1, publicacao: 'Wikipédia · PT', titulo: title, trecho: excerpt },
  ]);
  expect(m.sent[1].messages[0].content).not.toContain(excerpt);
  expect(JSON.stringify(m.sent[1])).not.toContain('Não tenho informações suficientes');
  expect(m.sent.map((b) => b.reasoning_effort)).toEqual(['none', 'low']);
  expect(m.sent.every((b) => b.horde.include_reasoning === false)).toBe(true);
  await expect(notes(page).getByRole('link')).toHaveAttribute('href', url);
  await expect(page.locator('.reply-prose a').first()).toHaveAttribute('href', url);
  await expect(page.locator('.reply-prose mark')).toHaveText('amostras de madeira');
  await expect(page.locator('.reply-prose mark a, .inline-source mark')).toHaveCount(0);
  await expect(page.locator('.reply-prose .ink-token').first()).toBeVisible();
  await expect(page.locator('.inline-source .ink-token,.ink-token .inline-source')).toHaveCount(0);
  await expect(notes(page).getByRole('link')).toHaveAttribute('rel', /noreferrer/);
  await notes(page).getByText('Ver trechos consultados').click();
  await expect(notes(page).getByRole('blockquote')).toContainText(excerpt);
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toMatch(
    /BASTIDOR NÃO VISÍVEL|nao-e-uma-fonte|Não tenho informações suficientes/,
  );
  await page.reload();
  await expect(notes(page).getByRole('link')).toHaveAttribute('href', url);
  await send(page, 'Não entendi, tente de outro jeito.');
  await expect(page.locator('.reply-source').last()).toContainText('Outro jeito de explicar');
  await send(page, 'Ainda não entendi.');
  await expect(page.locator('.reply-source').last()).toContainText('Passo a passo');
  expect(m.sent[3].messages[0].content).toContain('Divida a solução');
  expect(m.sent[3].reasoning_effort).toBe('low');
  expect(queries).toHaveLength(1);
});

test('pesquisa explícita vai antes da geração e combina verbete com publicação datada do IBGE; histórico não vai aos buscadores', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  const urls: string[] = [];
  const m = await provider(page, (n) =>
    answer(
      n === 1
        ? 'A conversa anterior ficou na aba.'
        : 'O Censo conta moradores em uma data de referência [1]. O verbete explica o que é um recenseamento [2].',
    ),
  );
  await page.route(wiki + '?**', (r) => {
    expect(m.sent).toHaveLength(1);
    urls.push(r.request().url());
    return r.fulfill({
      json: wikiData([
        {
          ...wikiHit,
          title: 'Recenseamento',
          extract:
            'O recenseamento reúne dados sobre as pessoas que vivem em determinado território.',
        },
      ]),
    });
  });
  await page.route(news + '?**', (r) => {
    expect(m.sent).toHaveLength(1);
    urls.push(r.request().url());
    return r.fulfill({
      json: {
        items: [
          {
            titulo: 'Censo e data de referência',
            introducao: 'O Censo conta os residentes tomando uma data de referência.',
            data_publicacao: '22/08/2024 10:00:00',
            link: article,
          },
          { titulo: 'Saída inválida', introducao: excerpt, link: 'https://outra.invalid/' },
        ],
      },
    });
  });
  await page.goto('/#/assistente');
  await send(page, 'Minha frase particular é vento-laranja.');
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  await send(page, 'Pesquise o Censo no Brasil segundo o IBGE.');
  await expect(notes(page).getByRole('link')).toHaveCount(2);
  expect(urls).toHaveLength(2);
  expect(urls.some((u) => new URL(u).searchParams.get('busca') === 'Censo')).toBe(true);
  expect(urls.join(' ')).not.toMatch(/vento|laranja|particular|aba/);
  await expect(notes(page).getByRole('link').first()).toHaveAttribute('href', article);
  await expect(notes(page)).toContainText('22/08/2024');
  expect(JSON.parse(m.sent[1].messages.at(-1)!.content).leituras).toHaveLength(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(m.sent).toHaveLength(2);
});

test('desligar a web persiste; registros anexados, dados pessoais e pedido sem tema não viram busca', async ({
  page,
}) => {
  let searched = 0;
  await page.route(wiki + '?**', (r) => {
    searched++;
    return r.abort();
  });
  const m = await provider(page, () => answer('CONSULTAR_FONTE'));
  await page.goto('/#/assistente');
  const toggle = page.getByRole('button', { name: /Pesquisa na web/ });
  await selectTool(page, /Pesquisa na web/);
  await page.reload();
  await tools(page);
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Escape');
  await send(page, 'Qual é a origem da xiloteca?');
  await expect(page.locator('.chat-status')).toContainText('desligada');
  await selectTool(page, /Pesquisa na web/);
  await input(page).fill('Pesquise madeira.');
  await selectTool(page, 'Contexto da mensagem');
  await page.getByLabel(/Incluir meu estudo no aparelho/).check();
  await expect(page.getByRole('dialog')).toContainText('Pausada');
  await page.keyboard.press('Escape');
  await input(page).press('Enter');
  await expect(page.locator('.chat-status')).toContainText('sem dados pessoais ou registros');
  await send(page, 'Pesquise meu boletim.');
  await expect(page.locator('.chat-status')).toContainText('sem dados pessoais ou registros');
  await send(page, 'Pesquise isso na web.');
  await expect(page.locator('.chat-status')).toContainText('Qual tema público');
  expect(searched).toBe(0);
  expect(m.sent).toHaveLength(1);
  await expect(page.locator('.chat-reply')).toHaveCount(0);
});

test('sem resultado, falha de rede, citação inventada e fonte insuficiente nunca viram resposta; leituras obtidas ficam disponíveis se a fila falhar', async ({
  page,
}) => {
  let mode = 'vazio',
    searches = 0;
  await page.route(wiki + '?**', (r) => {
    searches++;
    return mode === 'rede'
      ? r.abort()
      : r.fulfill({ json: wikiData(mode === 'vazio' ? [] : [wikiHit]) });
  });
  const m = await provider(page, () =>
    mode === 'fila'
      ? 503
      : mode === 'filtrada'
        ? answer('não liberar', 'content_filter')
        : answer(mode === 'incerta' ? 'SEM_BASE' : 'Uma falsa conclusão com referência [9].'),
  );
  await page.goto('/#/assistente');
  for (const [path, error, readings] of [
    ['vazio', 'Não encontrei uma fonte', false],
    ['rede', 'Não consegui consultar', false],
    ['inventada', 'referências válidas', true],
    ['incerta', 'referências válidas', true],
    ['fila', 'fila gratuita', true],
    ['filtrada', 'não liberou esse conteúdo', false],
  ] as const) {
    mode = path;
    const ask = 'Pesquise a xiloteca: ' + path;
    await send(page, ask);
    await expect(page.locator('.chat-status')).toContainText(error);
    await expect(notes(page)).toHaveCount(readings ? 1 : 0);
    await expect(input(page)).toHaveValue(ask);
    await expect(page.locator('.chat-reply')).toHaveCount(0);
  }
  expect(searches).toBe(6);
  expect(m.sent).toHaveLength(4);
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toMatch(
    /falsa conclusão|SEM_BASE|Pesquise a xiloteca/,
  );
});

test('cancelar na pesquisa aborta a continuação e mudar de conta durante a consulta impede a síntese', async ({
  page,
}) => {
  let release = () => {},
    started = 0;
  await page.route(wiki + '?**', async (r) => {
    started++;
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    await r.fulfill({ json: wikiData([wikiHit]) }).catch(() => {});
  });
  const m = await provider(page, () => answer('Não deveria ser chamado.'));
  const role = (path: string, value: string) =>
    page.request.post('/api/escola/' + path, {
      headers: { 'X-Prisma-Escola': '1' },
      data: { role: value },
    });
  expect((await role('demo', 'estudante')).ok()).toBe(true);
  await page.goto('/#/assistente');
  const ask = 'Pesquise sobre xilotecas.';
  await send(page, ask);
  await expect.poll(() => started).toBe(1);
  await page.getByRole('button', { name: 'Cancelar espera' }).click();
  release();
  await expect(page.locator('.chat-status')).toContainText('cancelada');
  await expect(input(page)).toHaveValue(ask);
  await input(page).press('Enter');
  await expect.poll(() => started).toBe(2);
  expect((await role('papel', 'familia')).ok()).toBe(true);
  release();
  await expect(page.locator('.chat-rail-bottom')).toContainText('Família');
  await expect(input(page)).toHaveValue('');
  expect(m.catalog()).toBe(0);
  await expect(notes(page)).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(ask);
});

test('recusa, corte e erro de transporte não são desconhecimento; não há busca nem repetição automática', async ({
  page,
}) => {
  let lookups = 0;
  await page.route(wiki + '?**', (r) => {
    lookups++;
    return r.abort();
  });
  const m = await provider(
    page,
    (n) =>
      [
        answer('Não posso ajudar com isso.'),
        answer('Não sei ainda', 'length'),
        503,
        answer('<think>texto interno não visível</think>'),
      ][n - 1],
  );
  await page.goto('/#/assistente');
  await send(page, 'Conte uma curiosidade sobre papel.');
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  for (const [q, msg] of [
    ['Conte outra curiosidade.', 'resposta completa'],
    ['Outra ideia.', 'fila gratuita'],
    ['Mais uma ideia.', 'anotações internas'],
  ]) {
    await send(page, q);
    await expect(page.locator('.chat-status')).toContainText(msg);
  }
  expect(lookups).toBe(0);
  expect(m.sent).toHaveLength(4);
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('texto interno');
});

test('tentativa curta pode encontrar leituras sem gerar de novo nem transmitir uma consulta sugerida pelo modelo', async ({
  page,
}) => {
  const queries: string[] = [];
  await page.route(wiki + '?**', (r) => {
    queries.push(new URL(r.request().url()).searchParams.get('gsrsearch')!);
    return r.fulfill({ json: wikiData([wikiHit]) });
  });
  const m = await provider(page, (n) =>
    n === 1
      ? answer('Trecho interrompido', 'length')
      : answer('CONSULTAR_FONTE: consulta proposta pelo modelo'),
  );
  await page.goto('/#/assistente');
  await send(page, 'O que é uma xiloteca?');
  const shorter = page.getByRole('button', { name: 'Tentar resposta curta' });
  await expect(shorter).toBeVisible();
  expect(queries).toEqual([]);
  await shorter.click();
  await expect(page.locator('.chat-status')).toContainText('nenhum segundo pedido');
  await expect(notes(page).getByRole('link')).toHaveAttribute('href', url);
  expect(queries).toEqual(['xiloteca']);
  expect(m.sent.map((b) => b.max_tokens)).toEqual([512, 256]);
  expect(m.sent[1].reasoning_effort).toBe('none');
  await expect(input(page)).toHaveValue('O que é uma xiloteca?');
  await expect(page.locator('.chat-reply')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toMatch(
    /Trecho interrompido|CONSULTAR_FONTE/,
  );
});

test('uma fonte que excede o tempo não impede usar a outra e não vira referência', async ({
  page,
}) => {
  await page.clock.install();
  let release = () => {},
    started = 0;
  await page.route(news + '?**', async (r) => {
    started++;
    await new Promise<void>((done) => {
      release = done;
    });
    await r.abort().catch(() => {});
  });
  await page.route(wiki + '?**', (r) =>
    r.fulfill({
      json: wikiData([
        {
          ...wikiHit,
          title: 'Censo',
          extract: 'O censo reúne informações sobre todos os moradores do território estudado.',
        },
      ]),
    }),
  );
  const m = await provider(page, () =>
    answer('O censo considera o conjunto dos moradores do território [1].'),
  );
  try {
    await page.goto('/#/assistente');
    // The fast source must actually finish before we advance the shared deadline.
    const wikiDone = page.waitForEvent('requestfinished', (r) => r.url().startsWith(wiki + '?'));
    await send(page, 'Pesquise o Censo.');
    await wikiDone;
    await expect.poll(() => started).toBe(1);
    await page.clock.fastForward(8600);
    await expect(notes(page).getByRole('link')).toHaveCount(1);
    await expect(notes(page)).not.toContainText('IBGE');
    expect(m.sent).toHaveLength(1);
    expect(JSON.parse(m.sent[0].messages.at(-1)!.content).leituras).toHaveLength(1);
  } finally {
    release();
  }
});
