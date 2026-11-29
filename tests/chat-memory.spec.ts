import { selectTool } from './fixtures/chat-tools';
import { expect, test, type Page } from '@playwright/test';
import { chatMessages, restoreThreads, stamp, type Thread, type Turn } from '../src/assistant/chat';
import {
  appendTurn,
  firstPageTurn,
  openPage,
  pageSize,
  threadTitle,
  turnCount,
} from '../src/assistant/memory/archive';
import { fitRoute, readCards } from '../src/assistant/modelRoute';
import type { AIMessage } from '../src/assistant/provider';
import type { ChatTurn } from '../src/assistant/turn';
import type { Evidence } from '../src/trail/evidence';
import { topics } from '../src/assistant/study';
import { examples } from './fixtures/interfaces';
import { example } from '../src/assistant/artifacts';

const id = 'd8f6ee29-057c-4821-b126-37925a2575b6',
  key = 'sistema-prisma:assistente:v1:estudo-livre:conversas';
const empty: Evidence = { atlas: [], cadernos: [], montagens: [], escola: null };
const turn = (i: number): ChatTurn => ({
  kind: 'livre',
  ask: `Desenho ${i}.`,
  reply: `Use o papel quadriculado para a etapa ${i}.`,
  aiMode: 'auto',
  schoolStamp: '',
  device: false,
});
function thread(length: number, make: (n: number) => Turn = turn): Thread {
  let t: Thread = { id, turns: [] };
  for (let i = 1; i <= length; i++) t = appendTurn(t, make(i));
  return t;
}
const reload = (t: Thread) => restoreThreads(JSON.parse(JSON.stringify([t])))[0];
const packet = (ask: string, t: Thread, history = true, recall = true) =>
  chatMessages(ask, null, 'base', empty, false, '', t, history, false, {
    web: true,
    attached: false,
    recall,
  });
const size = (list: AIMessage[]) => list.reduce((n, m) => n + m.content.length, 0);
const origin = 'https://oai.aihorde.net/v1';
const card = {
  id: 'memoria-local-teste',
  owned_by: 'aihorde',
  x_horde: { workers: 1 },
  context_length: 16384,
  top_provider: { max_completion_tokens: 512 },
  supported_parameters: [],
};

test('10 mil trocas: cauda limitada, blocos comprimidos e marcos hierárquicos sobrevivem à recarga', () => {
  const t = reload(
    thread(10_000, (i) =>
      i === 17
        ? {
            ...turn(i),
            ask: 'Guarde esta decisão: o heliostato usa a unidade âmbar-47.',
            reply: 'Vamos manter essa unidade no projeto.',
          }
        : turn(i),
    ),
  );
  expect(turnCount(t)).toBe(10_000);
  expect(threadTitle(t)).toBe('Desenho 1.');
  expect(t.turns.length).toBeLessThanOrEqual(20);
  const m = t.memory!;
  expect(m.spans.some((s) => s.to - s.from > 1000)).toBe(true);
  expect(m.spans.length).toBeLessThanOrEqual(32);
  expect(m.pages.length).toBeLessThanOrEqual(24);
  expect(JSON.stringify(t).length).toBeLessThan(160_000);
  const p = packet('Qual era a unidade do heliostato?', t),
    sent = JSON.stringify(p.messages);
  expect(p.recalled).toEqual([17]);
  expect(sent).toContain('âmbar-47');
  expect(p.messages[0].content).not.toContain('âmbar-47');
  expect(p.messages.slice(-7, -1).map((m) => m.content)).toEqual(
    t.turns.slice(-3).flatMap((v) => [v.ask, v.reply]),
  );
  expect(p.plan.query).not.toContain('âmbar');
  expect(p.messages).toHaveLength(10);
  expect(size(p.messages)).toBeLessThan(8200);
  expect(packet('Recapitule nossa conversa.', t).recalled.length).toBeGreaterThan(0);
  expect(packet('Zoologia?', t).recalled).toEqual([]);
  expect(packet('Heliostato?', t, true, false).messages).toHaveLength(8);
  expect(packet('Heliostato?', t, false).messages).toHaveLength(2);
  expect(turnCount(appendTurn(t, turn(10_001)))).toBe(10_001);
});

test('recuperação lexical sem acentos encontra uma passagem no meio de uma resposta, sem enviar o bloco', () => {
  const marker = 'O vértice da bússola mede 37,8 cm.',
    t = reload(
      thread(61, (i) =>
        i === 9
          ? {
              ...turn(i),
              ask: 'Uma observação de campo.',
              reply:
                'Vento suave na encosta. '.repeat(90) + marker + ' Coleta encerrada.'.repeat(95),
            }
          : turn(i),
      ),
    );
  expect(firstPageTurn(t.memory!)).toBe(1);
  const p = packet('Qual é a medida do vertice da bussola?', t);
  expect(p.recalled).toContain(9);
  const found = p.messages.find((m) => m.content.includes(marker))!;
  expect(found.role).toBe('assistant');
  expect(found.content.length).toBeLessThan(380);
  expect(found.content).toContain('…');
  expect(p.messages.at(-1)?.content).toBe('Qual é a medida do vertice da bussola?');
  expect(JSON.stringify(p.messages)).not.toContain(t.memory!.pages[0].data);
});

test('o intervalo todo do resumo respeita aparelho, assinatura escolar, modo e barreira de continuidade', () => {
  const stamp = 'a'.repeat(64),
    t = reload(
      thread(720, (i) =>
        i === 1
          ? { ...turn(i), ask: 'Semente NEBLINA, raiz de referência.' }
          : i === 11 || i === 12
            ? {
                ...turn(i),
                ask: i === 11 ? 'Use a ficha na semente.' : 'Repita a escolha da semente.',
                reply: 'Semente PRIVADA-ÍRIS.',
                device: true,
                schoolStamp: stamp,
              }
            : turn(i),
      ),
    );
  const run = (device: boolean, sig: string) =>
    chatMessages('Semente?', null, 'base', empty, device, sig, t, true);
  expect(JSON.stringify(run(true, stamp).messages)).toMatch(/PRIVADA-ÍRIS/);
  expect(run(true, stamp).plan.query).toBe('');
  for (const p of [run(false, stamp), run(true, ''), run(true, 'b'.repeat(64)), run(false, '')]) {
    expect(p.recalled).toEqual([]);
    expect(JSON.stringify(p.messages)).not.toMatch(/PRIVADA-ÍRIS|NEBLINA/);
  }
  const changedMode = reload(
    thread(650, (i) =>
      i === 1
        ? { ...turn(i), ask: 'Semente NEBLINA.' }
        : i === 20
          ? {
              ...turn(i),
              kind: 'estudo',
              topic: topics[0].id,
              level: 'base',
              reply: 'Semente do capítulo.',
            }
          : turn(i),
    ),
  );
  expect(packet('Semente?', changedMode).recalled).toEqual([]);
  expect(
    chatMessages('Semente?', topics[0], 'base', empty, false, '', changedMode, true).messages,
  ).toHaveLength(2);
});

test('um bloco corrompido é uma barreira; resumo inválido não apaga a cauda nem vira instrução', () => {
  const t = thread(430, (i) =>
    i === 1 ? { ...turn(i), reply: 'Chave do arquivo: violeta.' } : turn(i),
  );
  expect(packet('Qual chave?', reload(t)).recalled).toContain(1);
  const bad = structuredClone(t);
  bad.memory!.pages.at(-1)!.data = 'eA=='; // valid base64, not a valid ZLIB page
  const loaded = reload(bad);
  expect(turnCount(loaded)).toBe(430);
  expect(openPage(loaded.memory!.pages.at(-1)!)).toBeNull();
  expect(JSON.stringify(packet('Qual chave?', loaded).messages)).not.toContain('violeta');
  const invalid = structuredClone(t);
  invalid.memory!.spans[0].schoolStamp = 'sem-origem';
  expect(reload(invalid).memory).toBeUndefined();
  expect(reload(invalid).turns).toEqual(t.turns);
  const inflated = structuredClone(t);
  inflated.memory!.pages[0].bytes = 2 ** 31;
  expect(reload(inflated).memory).toBeUndefined();
  const studio = thread(20, (i) => ({ ...turn(i), kind: 'artefato', artifact: example }));
  expect(() => appendTurn(studio, turn(21))).toThrow(/obras/);
  expect(reload(studio)).toEqual(studio);
});

test('pressão em bytes também compacta: nenhuma página ou contexto cresce com respostas incompressíveis', () => {
  let rand = 42;
  const noise = () =>
    Array.from({ length: 5900 }, () => {
      rand ^= rand << 13;
      rand ^= rand >>> 17;
      rand ^= rand << 5;
      return String.fromCharCode(33 + ((rand >>> 0) % 89));
    }).join('');
  const t = reload(
    thread(100, (i) => ({
      ...turn(i),
      reply: i === 1 ? 'Guarde a instrução da estação SOLSTÍCIO-13.' : noise(),
    })),
  );
  const m = t.memory!;
  expect(m.spans.length).toBeGreaterThan(0); // far before the cap of 24 pages
  expect(m.pages.reduce((n, p) => n + p.data.length, 0)).toBeLessThanOrEqual(96_000);
  expect(JSON.stringify(packet('Qual estação?', t).messages)).toContain('SOLSTÍCIO-13');
  const near: Evidence = { ...empty, montagens: ['m'.repeat(17_200)] };
  const p = chatMessages('Qual estação?', null, 'base', near, true, '', t, true);
  expect(size(p.messages)).toBeLessThanOrEqual(20_000);
  expect(
    JSON.parse(p.messages[0].content.split('Ficha autorizada: ')[1]).estudo_no_aparelho.montagens,
  ).toEqual(near.montagens);
});

test('janela do modelo: encaixa pares inteiros por prioridade, preserva pergunta, ficha e espaço de saída', () => {
  const messages: AIMessage[] = [
    { role: 'system', content: 'Regras e ficha.' },
    { role: 'user', content: 'Lembrete.' },
    { role: 'assistant', content: 'Âmbar-47.' },
    { role: 'user', content: 'Papel.' },
    { role: 'assistant', content: 'x'.repeat(3600) },
    { role: 'user', content: 'Uma síntese da unidade, com os trechos públicos autorizados.' },
  ];
  const cards = readCards([{ ...card, context_length: 550 }]);
  const fitted = fitRoute(cards, messages, { aiMode: 'auto' }, true, 0, [8, 9])!;
  expect(fitted.input).toEqual([messages[0], messages[1], messages[2], messages.at(-1)]);
  expect(fitted.route.tokens).toBeGreaterThanOrEqual(200);
  expect(
    fitted.route.tokens + Math.ceil(size(fitted.input) / 2) + fitted.input.length * 4 + 16,
  ).toBeLessThanOrEqual(550);
  expect(fitRoute(cards, messages, { aiMode: 'auto' }, false, 0)).toBeNull();
  expect(
    fitRoute(
      cards,
      [...messages.slice(0, -1), { role: 'user', content: 'x'.repeat(20_001) }],
      { aiMode: 'auto' },
      true,
      0,
      [8, 9],
    ),
  ).toBeNull();
});

async function seed(p: Page, threads: Thread[]) {
  await p.goto('/#/inicio');
  await p.evaluate(
    ({ key, threads }) => {
      sessionStorage.setItem(key, JSON.stringify(threads));
      sessionStorage.setItem(key.replace('estudo-livre', 'outro-perfil'), JSON.stringify(threads));
    },
    { key, threads },
  );
  await p.goto('/#/assistente');
}
async function provider(p: Page, context = 16384) {
  const requests: AIMessage[][] = [];
  await p.route(origin + '/models', (r) =>
    r.fulfill({ json: { data: [{ ...card, context_length: context }] } }),
  );
  await p.route(origin + '/chat/completions', (r) => {
    const ms = r.request().postDataJSON().messages as AIMessage[];
    requests.push(ms);
    return r.fulfill({
      json: {
        model: card.id,
        choices: [
          {
            finish_reason: 'stop',
            message: { role: 'assistant', content: 'Resposta completa para a etapa.' },
          },
        ],
      },
    });
  });
  return requests;
}
const box = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const context = (p: Page) => selectTool(p, /^Contexto\b/);
const inspect = async (p: Page) => {
  await p.getByText('Ver as mensagens de base').click();
  return JSON.parse(
    (await p.getByRole('region', { name: 'Mensagens do envio à IA' }).textContent())!,
  ) as AIMessage[];
};

test('de 20 a 32 na mesma conversa: arquivo local, prévia fiel, opções e exclusão por perfil', async ({
  page,
}) => {
  const t = thread(20, (i) =>
    i === 2
      ? {
          ...turn(i),
          ask: 'Qual andamento para o relógio musical?',
          reply: 'Usamos o compasso lilás.',
          view: examples.miniapp,
        }
      : turn(i),
  );
  const neighbor = {
    ...thread(1),
    id: crypto.randomUUID(),
    turns: [{ ...turn(1), ask: 'Outra conversa sobre o relógio', reply: 'NUNCA-INCORPORAR' }],
  };
  const requests = await provider(page);
  await seed(page, [t, neighbor]);
  for (let n = 21; n <= 30; n++) {
    await box(page).fill(`Etapa ${n} no papel.`);
    await box(page).press('Enter');
    await expect(
      page.getByRole('region', { name: 'Troca ' + n, exact: true }).locator('.chat-reply'),
    ).toContainText('Resposta completa');
  }
  await expect(page.locator('.chat-exchange')).toHaveCount(14);
  await page.reload();
  const shelf = page.locator('.chat-memory');
  await shelf.locator('summary').click();
  await expect(shelf).toContainText('Trocas 9–16');
  await shelf.getByRole('button', { name: 'Bloco anterior' }).click();
  await expect(shelf).toContainText('Trocas 1–8');
  await expect(shelf.getByRole('button', { name: 'Executar miniapp' })).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  await shelf.locator('summary').click();
  expect(requests.length).toBe(10);
  await box(page).fill('Qual foi o andamento do relógio musical?');
  await context(page);
  const preview = await inspect(page);
  await expect(page.getByRole('dialog')).toContainText('Memória selecionada: troca 2');
  await page.getByText('Ler os trechos recuperados').click();
  await expect(page.locator('dialog .memory-entry')).toContainText(
    'Prisma: Usamos o compasso lilás.',
  );
  expect(JSON.stringify(preview)).toContain('compasso lilás');
  expect(JSON.stringify(preview)).not.toMatch(
    /function atualizar|NUNCA-INCORPORAR|Relógio do ritmo/,
  );
  await page.getByRole('button', { name: 'Voltar à mensagem' }).click();
  await box(page).press('Enter');
  await expect(page.locator('.chat-exchange').last()).toContainText('Resposta completa');
  expect(requests[10]).toEqual(preview);
  await box(page).fill('Relógio musical?');
  await context(page);
  await page.getByLabel('Recuperar trechos de trocas mais antigas.').uncheck();
  await expect(page.getByRole('dialog')).toContainText('Nenhum trecho antigo selecionado');
  await page.getByLabel('Incluir mensagens recentes desta conversa.').uncheck();
  await page.getByRole('button', { name: 'Voltar à mensagem' }).click();
  await box(page).press('Enter');
  await expect(page.getByRole('region', { name: 'Troca 32', exact: true })).toContainText(
    'Resposta completa',
  );
  expect(requests[11]).toHaveLength(2);
  await page.getByRole('button', { name: 'Excluir esta conversa' }).click();
  const d = page.getByRole('dialog');
  await expect(d).toContainText('Desenho 1.');
  await expect(d).toContainText('32 trocas');
  await d.getByRole('button', { name: 'Excluir conversa', exact: true }).click();
  await page.reload();
  const store = await page.evaluate(
    (k) => [
      sessionStorage.getItem(k),
      sessionStorage.getItem(k.replace('estudo-livre', 'outro-perfil')),
      JSON.stringify(localStorage),
    ],
    key,
  );
  expect(JSON.parse(store[0]!)).toEqual([neighbor]);
  expect(JSON.parse(store[1]!)).toEqual([t, neighbor]);
  expect(store[2]).not.toContain('compasso lilás');
});

test('catálogo pequeno recebe a melhor lembrança que cabe sem repetir o envio nem cortar a resposta recente ao meio', async ({
  page,
}) => {
  const t = thread(46, (i) =>
    i === 3
      ? { ...turn(i), reply: 'A unidade do heliostato é âmbar-47.' }
      : { ...turn(i), reply: 'Em cada passo, conte a partir do vértice. '.repeat(68) },
  );
  const requests = await provider(page, 1600);
  await seed(page, [t]);
  await box(page).fill('Qual a unidade do heliostato?');
  await context(page);
  const full = await inspect(page);
  await page.getByRole('button', { name: 'Voltar à mensagem' }).click();
  await box(page).press('Enter');
  await expect(page.getByRole('region', { name: 'Troca 47', exact: true })).toContainText(
    'Resposta completa',
  );
  expect(requests).toHaveLength(1);
  const [sent] = requests;
  expect(sent.length).toBeLessThan(full.length);
  expect(JSON.stringify(sent)).toContain('âmbar-47');
  expect(sent[0]).toEqual(full[0]);
  expect(sent.at(-1)).toEqual(full.at(-1));
  expect(size(sent)).toBeLessThan(2800);
});

test('um histórico plano válido mais comprido também migra sem trocar de conversa', () => {
  const flat = { id, turns: Array.from({ length: 83 }, (_, i) => turn(i + 1)) };
  const [t] = restoreThreads([flat]);
  expect(t.id).toBe(id);
  expect(turnCount(t)).toBe(83);
  expect(t.turns.length).toBeLessThanOrEqual(20);
  expect(openPage(t.memory!.pages[0])?.[0]).toEqual(flat.turns[0]);
  expect(reload(t)).toEqual(t);
});

test('exemplo local no celular: paráfrase, correção posterior e nenhum envio ou gravação', async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route(
    /https:\/\/(?:oai\.aihorde\.net|pt\.wikipedia\.org|servicodados\.ibge\.gov\.br)\//,
    (r) => {
      calls.push(r.request().url());
      return r.abort();
    },
  );
  await page.setViewportSize({ width: 320, height: 770 });
  await page.goto('/#/assistente/memoria');
  const d = page.getByRole('dialog', { name: 'Memória da conversa' }),
    results = d.getByRole('region', { name: 'Seleção local' });
  await expect(d).toContainText('320 trocas fictícias');
  await expect(results).toContainText('Girassol');
  await d.getByRole('button', { name: 'Orçamento' }).click();
  await expect(results).toContainText('45 reais'); // 'gastar' -> 'orçamento'
  await d.getByRole('button', { name: 'Prazo corrigido' }).press('Enter');
  await expect(results.locator('.memory-entry')).toHaveCount(2);
  await expect(results.locator('.memory-entry').first()).toContainText('quinta-feira');
  await expect(results.locator('.memory-entry').last()).toContainText('sexta-feira');
  await d.getByLabel('Pergunta para o caderno').fill('Tecelagem?');
  await d.getByRole('button', { name: 'Buscar' }).click();
  await expect(results).toContainText('0 trechos recuperados');
  expect(await d.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await d.getByRole('button', { name: 'Fechar exemplo' }).click();
  await expect(page).toHaveURL(/#\/assistente$/);
  await box(page).fill('Meu rascunho real.');
  await context(page);
  await page.getByRole('button', { name: /Experimentar a memória/ }).click();
  await expect(d).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Contexto da mensagem' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(box(page)).toHaveValue('Meu rascunho real.');
  expect(calls).toEqual([]);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), key)).toBeNull();
});

test('sob cota da aba, grava uma cópia menor da conversa ativa sem resumir a vizinha nem repetir a geração', async ({
  page,
}) => {
  const t = thread(20, (i) =>
      i === 6
        ? { ...turn(i), ask: 'Guarde nossa decisão: o herbário usa etiquetas lilás.' }
        : { ...turn(i), reply: 'Descreva bem a direção da luz. '.repeat(85) },
    ),
    neighbor = { ...thread(1), id: crypto.randomUUID() };
  const requests = await provider(page);
  await seed(page, [t, neighbor]);
  await page.evaluate((k) => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === sessionStorage && key === k && value.length > 18000) {
        document.documentElement.dataset.quota = 'excedida';
        throw new DOMException('Sem espaço.', 'QuotaExceededError');
      }
      return save.call(this, key, value);
    };
  }, key);
  await box(page).fill('Outra observação.');
  await box(page).press('Enter');
  await expect(page.getByRole('region', { name: 'Troca 21', exact: true })).toContainText(
    'Resposta completa',
  );
  await expect(page.locator('html')).toHaveAttribute('data-quota', 'excedida');
  const saved: Thread[] = await page.evaluate((k) => JSON.parse(sessionStorage.getItem(k)!), key);
  expect(saved[1]).toEqual(neighbor);
  expect(turnCount(saved[0])).toBe(21);
  expect(saved[0].memory!.pages.length).toBe(0);
  expect(saved[0].memory!.spans.length).toBeGreaterThan(0);
  expect(saved[0].turns.length).toBeGreaterThanOrEqual(3);
  expect(requests).toHaveLength(1);
  await page.reload();
  await box(page).fill('Como é a etiqueta do herbário?');
  await context(page);
  expect(JSON.stringify(await inspect(page))).toContain('etiquetas lilás');
});

test('revogação escolar entre prévia de uma memória antiga e geração impede seu envio', async ({
  page,
}) => {
  const me = { id: 'perfil-de-ensaio', name: 'Estudante de teste', role: 'estudante' };
  const initial = {
    stages: ['iniciais'],
    participation: { propostas: 4, entregas: 3, devolutivas: 2 },
    scores: [],
    practice: [],
    organizer: { blocks: 0, done: 0, review: 0 },
  };
  const signature = await stamp(initial),
    scoped = key.replace('estudo-livre', me.id);
  const t = thread(590, (i) =>
    i === 1
      ? { ...turn(i), schoolStamp: signature, reply: 'A ficha do higrômetro é AZUL-93.' }
      : turn(i),
  );
  let revoked = false;
  await page.route('**/api/escola/sessao', (r) => r.fulfill({ json: { me } }));
  await page.route('**/api/escola/trilha/indicios', (r) =>
    r.fulfill({
      json: revoked
        ? { ...initial, participation: { propostas: 0, entregas: 0, devolutivas: 0 } }
        : initial,
    }),
  );
  const sent = await provider(page);
  await page.route(origin + '/models', (r) => {
    revoked = true;
    return r.fulfill({ json: { data: [card] } });
  });
  await page.goto('/#/inicio');
  await page.evaluate(({ scoped, t }) => sessionStorage.setItem(scoped, JSON.stringify([t])), {
    scoped,
    t,
  });
  await page.goto('/#/assistente');
  const q = 'E o higrômetro?';
  await box(page).fill(q);
  await context(page);
  const pre = page.getByRole('region', { name: 'Mensagens do envio à IA' });
  expect(JSON.stringify(await inspect(page))).not.toContain('AZUL-93');
  await page.getByLabel(/Incluir meu histórico escolar/).check();
  await expect(pre).toContainText('AZUL-93');
  await page.getByRole('button', { name: 'Voltar à mensagem' }).click();
  await box(page).press('Enter');
  await expect(page.locator('.chat-status')).toContainText('histórico escolar mudou');
  expect(sent).toHaveLength(0);
  await expect(box(page)).toHaveValue(q);
  await box(page).press('Enter');
  await expect(page.getByRole('region', { name: 'Troca 591', exact: true })).toContainText(
    'Resposta completa',
  );
  expect(sent).toHaveLength(1);
  expect(JSON.stringify(sent)).not.toMatch(/AZUL-93|historico_escolar/);
});
