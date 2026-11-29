import { expect, test, type Page } from '@playwright/test';
import { readChatStream } from '../src/assistant/chatStream';
import { reviewPortuguese } from '../src/assistant/portuguese';
import { readCards, selectRoute } from '../src/assistant/modelRoute';

const origin = 'https://oai.aihorde.net/v1';
const historyKey = 'sistema-prisma:assistente:v1:estudo-livre:conversas';
const model = 'modelo-de-teste';
const card = {
  id: model,
  owned_by: 'aihorde',
  context_length: 16384,
  top_provider: { max_completion_tokens: 1536 },
  x_horde: { workers: 2, queued: 1 },
  supported_parameters: ['reasoning_effort'],
};
const event = (delta: Record<string, unknown>, finish_reason: string | null = null) =>
  'data: ' + JSON.stringify({ model, choices: [{ index: 0, delta, finish_reason }] }) + '\r\n\r\n';
const end = event({}, 'stop') + 'data: [DONE]\r\n\r\n';
const ask = async (p: Page, q: string) => {
  const box = p.getByLabel('Sua mensagem ao assistente');
  await box.fill(q);
  await box.press('Enter');
};

test('revisão local: corrige a prosa sem mudar material literal, código, links ou matemática', () => {
  const verbatim = [
    '“voce nao”',
    '`nao`',
    '[voce](https://exemplo.org/nao)',
    'voce@example.org',
    'https://exemplo.org/nao',
    '[2]',
    '$nao$',
    '\\(voce\\)',
    '\n> veja o exemlpo',
    '\n```js\nlet voce = "nao";\n```',
    '\n    possivel',
  ].join(' ');
  const input = 'Voçe tambem tem uma questao ! **Concerteza**, é possivel.\n' + verbatim;
  expect(reviewPortuguese(input, 'Me dê um exemplo.')).toBe(
    'Você também tem uma questão! **Com certeza**, é possível.\n' + verbatim,
  );
  for (const q of [
    'Transcreva literalmente.',
    'Como se escreve essa palavra?',
    'Traduza para italiano.',
    'Mostre o código.',
  ])
    expect(reviewPortuguese(input, q)).toBe(input);
  expect(reviewPortuguese('Esta forma esta_em_teste. Valor: 9,81. Voz: VOCE.', 'Um exemplo.')).toBe(
    'Esta forma esta_em_teste. Valor: 9,81. Voz: VOCÊ.',
  );
});

test('orçamentos e rotas: um conjunto compatível, com até três modelos; Pro não espera contexto além da faixa necessária', () => {
  const cards = readCards([
    { ...card, owned_by: 'outro', id: 'fora' },
    { ...card, x_horde: { workers: 0 }, id: 'inativo' },
    { ...card, context_length: 299, id: 'curto' },
    ...[0, 1, 2, 3, 4].map((i) => ({
      ...card,
      id: 'm' + i,
      x_horde: { workers: 1, queued: i },
      context_length: i === 3 ? 262144 : i === 2 ? 32768 : 8192,
      supported_parameters: i === 0 ? [] : ['reasoning_effort'],
    })),
  ]);
  const route = (aiMode: 'auto' | 'rapido' | 'pro', effort: 'none' | 'low' = 'none') =>
    selectRoute(
      cards,
      1024,
      { aiMode, effort, budget: 'standard', task: effort === 'low' ? 'analysis' : 'brief' },
      true,
    )!;
  expect(route('auto').ids).toEqual(['m0', 'm1', 'm2']);
  expect(route('auto').effort).toBeUndefined(); // Do not require a feature missing on the fastest card.
  expect(route('auto', 'low')).toMatchObject({
    ids: ['m1'],
    target: 2048,
    tokens: 1536,
    effort: 'low',
  });
  expect(route('rapido')).toMatchObject({ ids: ['m0'], tokens: 256 });
  expect(selectRoute(cards, 1024, { aiMode: 'rapido', budget: 'compact' }, true)?.tokens).toBe(200);
  expect(route('pro')).toMatchObject({ ids: ['m0'], tokens: 512, effort: undefined });
  expect(route('pro', 'low')).toMatchObject({ ids: ['m1'], tokens: 1536, effort: 'low' });
  expect(selectRoute(cards, 300000, { aiMode: 'auto' }, true)).toBeNull();
});

test('SSE preserva UTF-8 fragmentado; recusa corte de transporte, erro tardio, recusa, ferramenta e texto excessivo', async () => {
  const updates: string[] = [],
    ac = new AbortController(),
    terms = 'Você vê refração. 🌈';
  const bytes = new TextEncoder().encode(
    ': horde queue_position=2 wait_time=12\r\n\r\n' +
      event({ role: 'assistant' }) +
      event({ reasoning_content: 'interno' }) +
      event({ content: terms }) +
      end,
  );
  const split = new ReadableStream<Uint8Array>({
    start(c) {
      for (let i = 0; i < bytes.length; i += 5) c.enqueue(bytes.slice(i, i + 5));
      c.close();
    },
  });
  const ok = await readChatStream(new Response(split), ac.signal, (s) => updates.push(s));
  expect(ok).toEqual({
    model,
    choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: terms } }],
  });
  expect(updates).toEqual([
    'Na fila da IA · espera estimada pelo serviço: 12 s.',
    'A IA está escrevendo a resposta…',
  ]);
  for (const failed of [
    event({}, 'stop'),
    'data: [DONE]\n\n',
    event({ content: 'incompleto' }) +
      'data: {"error":{"code":"ChatStreamDiverged"}}\n\ndata: [DONE]\n\n',
    event({ refusal: 'recusa' }) + end,
    event({ tool_calls: [{}] }) + end,
    event({ content: 'x'.repeat(6001) }) + end,
    'data: {\n\n' + end,
  ]) {
    await expect(readChatStream(new Response(failed), ac.signal, () => {})).rejects.toThrow();
  }
  const hanging = readChatStream(new Response(new ReadableStream()), ac.signal, () => {});
  ac.abort();
  await expect(hanging).rejects.toThrow();
});

test('a fila e a geração têm retorno real antes da conclusão; só o texto final revisado entra na conversa ou na cópia', async ({
  page,
}) => {
  // A controlled fetch body makes inter-chunk delivery and cancellation observable.
  // No public generation and no wall-clock sleeps.
  await page.addInitScript(
    ({ origin }) => {
      const fetch = window.fetch.bind(window);
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => (document.documentElement.dataset.copied = text),
        },
      });
      window.fetch = (input, init) => {
        if (String(input) !== origin + '/chat/completions') return fetch(input, init);
        const body = new ReadableStream<Uint8Array>({
          start(c) {
            const enc = new TextEncoder();
            const receive = (e: Event) => {
              const text = (e as CustomEvent<string>).detail;
              if (text) c.enqueue(enc.encode(text));
              else {
                c.close();
                window.removeEventListener('mock:chunk', receive);
              }
            };
            window.addEventListener('mock:chunk', receive);
            c.enqueue(enc.encode(': horde queue_position=2 wait_time=8\n\n'));
          },
        });
        return Promise.resolve(
          new Response(body, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } }),
        );
      };
    },
    { origin },
  );
  await page.route(origin + '/models', (r) => r.fulfill({ json: { data: [card] } }));
  const chunk = (text: string) =>
    page.evaluate(
      (value) => window.dispatchEvent(new CustomEvent('mock:chunk', { detail: value })),
      text,
    );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#/assistente');
  await page.addStyleTag({ content: '.ink-token {animation-play-state:paused !important;}' });
  await ask(page, 'Voce pode explicar a luz?');
  const waiting = page.locator('.chat-thinking');
  await expect(waiting).toHaveAttribute('title', /8 s/);
  const animations = await waiting.evaluateHandle((el) => el.getAnimations({ subtree: true }));
  await chunk(
    event({ reasoning_content: 'material interno' }) + event({ content: 'Voce tambem ve' }),
  );
  await expect(page.locator('.chat-status')).toContainText('escrevendo');
  await expect(waiting).toHaveText('Pensando');
  expect(
    await waiting.evaluate((el, original) => {
      const current = el.getAnimations({ subtree: true });
      return original.length === 2 && original.every((a) => current.includes(a));
    }, animations),
  ).toBe(true);
  await expect(page.locator('.ink-token')).toHaveCount(0);
  await expect(page.locator('.chat-reply')).toHaveCount(0);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), historyKey)).toBeNull();
  await chunk(event({ content: 'rifica o exemlpo.' }) + end);
  const fixed = 'Você também verifica o exemplo.';
  await expect(page.locator('.reply-prose')).toHaveText(fixed);
  await expect(page.locator('.chat-user p')).toHaveText('Voce pode explicar a luz?');
  await expect(page.locator('.thinking-label')).toHaveCount(0);
  await expect(page.locator('.reply-prose')).toHaveAttribute('data-ink-flow', 'true');
  const saved = await page.evaluate((k) => JSON.parse(sessionStorage.getItem(k)!), historyKey);
  expect(saved[0].turns[0].reply).toBe(fixed);
  await expect(page.locator('body')).not.toContainText('material interno');
  await page.getByRole('button', { name: 'Copiar resposta' }).click();
  await expect(page.locator('.reply-copy-feedback')).toHaveText('Resposta copiada.');
  expect(await page.locator('html').getAttribute('data-copied')).toBe(fixed);
});

test('catálogo curto só em memória: reutilização, expiração, descarte de resposta de outro modelo e recuperação por envio manual', async ({
  page,
}) => {
  let gets = 0,
    posts = 0,
    served = model;
  await page.clock.setFixedTime(new Date('2026-11-01T10:00:00Z'));
  await page.route(origin + '/models', (r) => {
    gets++;
    return r.fulfill({ json: { data: [card] } });
  });
  await page.route(origin + '/chat/completions', (r) => {
    posts++;
    const b = r.request().postDataJSON();
    expect(b.stream).toBe(true);
    expect(b.model).toBe(model);
    return r.fulfill({
      contentType: 'text/event-stream',
      body: event({ content: 'Uma resposta válida.' }) + end.replaceAll(model, served),
    });
  });
  await page.goto('/#/assistente');
  for (const [i, label] of ['Um prisma.', 'Uma lente.', 'Um vidro.'].entries()) {
    if (i === 2) await page.clock.setFixedTime(new Date('2026-11-01T10:00:21Z'));
    await ask(page, label);
    await expect(page.locator('.reply-prose')).toHaveCount(i + 1);
    expect(gets).toBe(i === 2 ? 2 : 1);
  }
  served = 'fora-da-lista';
  await ask(page, 'Luz e cor.');
  await expect(page.locator('.chat-status')).toContainText('não corresponde ao modelo');
  await expect(page.locator('.chat-thinking')).toHaveCount(0);
  expect([posts, gets]).toEqual([4, 2]);
  await expect(page.getByLabel('Sua mensagem ao assistente')).toHaveValue('Luz e cor.');
  served = model;
  await page.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(page.locator('.reply-prose')).toHaveCount(4);
  expect([posts, gets]).toEqual([5, 3]);
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(
    model,
  );
});

test('a barra lateral recolhe e volta por teclado sem alterar rascunho nem enviar dados', async ({
  page,
}) => {
  let calls = 0;
  await page.route(origin + '/**', (r) => {
    calls++;
    return r.abort();
  });
  await page.goto('/#/assistente');
  await page.getByLabel('Sua mensagem ao assistente').fill('Só um rascunho.');
  const expand = page.getByRole('button', { name: 'Mostrar barra lateral' });
  await expect(page.locator('.chat-rail')).toBeHidden();
  await expand.press('Space');
  await page.getByRole('button', { name: 'Recolher barra lateral' }).press('Enter');
  await expect(expand).toBeFocused();
  await expect(page.locator('.chat-rail')).toBeHidden();
  await expand.press('Space');
  await expect(page.getByRole('button', { name: 'Recolher barra lateral' })).toBeFocused();
  await expect(page.getByLabel('Sua mensagem ao assistente')).toHaveValue('Só um rascunho.');
  expect(calls).toBe(0);
});
