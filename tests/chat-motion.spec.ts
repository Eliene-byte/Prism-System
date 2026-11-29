import { addTools, selectTool } from './fixtures/chat-tools';
import { expect, test, type Page } from '@playwright/test';

const horde = 'https://oai.aihorde.net/v1';
const card = {
  id: 'teste-de-leitura',
  owned_by: 'aihorde',
  x_horde: { workers: 1 },
  context_length: 8192,
  top_provider: { max_completion_tokens: 512 },
  supported_parameters: [],
};
const key = 'sistema-prisma:assistente:v1:estudo-livre:conversas';
const reply =
  'Um prisma pode **separar as cores** da luz. Observe como cada faixa segue uma direção diferente ao sair do vidro. 🌈\n\n- Luz branca: várias cores.\n- Lente limpa: observação nítida.\n\n3. Compare dois pontos.\n4. Descreva o que mudou.';
const draft = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const send = (p: Page) => p.getByRole('button', { name: 'Enviar mensagem', exact: true });
// Hold only the local ink animation so tests can inspect a frame or use its
// shortcut even on a slow CI worker. Removing the style lets the real CSS finish.
const holdInk = (p: Page) =>
  p.addStyleTag({
    content: '.ink-token, .ink-row::marker { animation-play-state: paused !important; }',
  });

async function submitChat(p: Page, ask: string) {
  await draft(p).fill(ask);
  await send(p).click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
}
// Hold a complete response at the transport boundary so waiting, cancellation
// and a user's scroll choice are deterministic, without using public inference.
async function provider(p: Page, content = reply) {
  let catalogue = 0,
    posts = 0;
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await p.route(horde + '/models', async (r) => {
    catalogue++;
    await r.fulfill({ json: { data: [card] } });
  });
  await p.route(horde + '/chat/completions', async (r) => {
    posts++;
    await gate;
    await r
      .fulfill({
        json: {
          model: card.id,
          choices: [{ finish_reason: 'stop', message: { role: 'assistant', content } }],
        },
      })
      .catch(() => {});
  });
  return { deliver: release, counts: () => [catalogue, posts] };
}

test('amostra local: tinta e espera sem envio, atalho por teclado e movimento reduzido alterado ao vivo', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 320, height: 780 });
  let external = 0;
  await page.route(horde + '/**', (r) => {
    external++;
    return r.abort();
  });
  await page.goto('/#/assistente');
  await holdInk(page);
  const action = page.getByRole('button', { name: 'Voz e leitura' });
  await expect(action).toBeEnabled();
  await expect(send(page)).toHaveCount(0);
  expect((await action.textContent())?.trim()).toBe('');
  const dimensions = await action.evaluate((el) => {
    const css = getComputedStyle(el);
    return [css.width, css.height, css.borderRadius];
  });
  expect(dimensions[0]).toBe(dimensions[1]);
  expect(parseFloat(dimensions[0])).toBeGreaterThanOrEqual(44);
  expect(dimensions[2]).toBe('50%');
  const trigger = addTools(page);
  await selectTool(page, 'Ver exemplo de resposta');
  const sample = page.getByRole('dialog', { name: 'Exemplo de resposta' });
  await expect(sample).toContainText('SEM IA');
  const frames = await sample.locator('.ink-token').evaluateAll((nodes) => {
    // Seek the actual CSS animations, not a JS approximation or a timed screenshot.
    const frame = (ms: number) => {
      for (const n of nodes) for (const a of n.getAnimations()) a.currentTime = ms;
      return nodes.map((n) => Number(getComputedStyle(n).opacity));
    };
    return {
      words: nodes.map((n) => n.textContent!.trim()),
      start: frame(0),
      early: frame(110),
      later: frame(230),
      middle: frame(550),
    };
  });
  expect(frames.words.length).toBeGreaterThan(1);
  expect(frames.words.every((w) => /^\S+$/u.test(w))).toBe(true);
  expect(frames.start.every((v) => v === 0)).toBe(true);
  expect(frames.early[0]).toBeGreaterThan(0);
  expect(frames.later[0]).toBeGreaterThan(frames.early[0]);
  expect(frames.later[0]).toBeLessThan(1);
  expect(frames.middle[0]).toBe(1);
  expect(frames.middle.filter((v) => v > 0 && v < 1).length).toBeGreaterThan(1);
  expect(frames.middle.at(-1)).toBe(0);
  expect(frames.middle).toEqual([...frames.middle].sort((a, b) => b - a));
  const skip = sample.getByRole('button', { name: 'Mostrar tudo' });
  await skip.focus();
  await skip.press('Enter');
  await expect(sample.locator('[data-ink-flow]')).toHaveCount(0);
  await expect(sample.getByRole('article')).toBeFocused();
  await expect(sample.locator('.ink-token').last()).toHaveCSS('animation-name', 'none');
  await expect(sample.locator('.ink-token').last()).toHaveCSS('opacity', '1');
  await expect(sample.locator('strong')).toHaveText('vermelho, verde e azul');
  await sample.getByRole('button', { name: 'Rever efeito' }).click();
  await expect(skip).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(skip).toHaveCount(0);
  await expect(sample.locator('[data-ink-flow]')).toHaveCount(0);
  await expect(sample.locator('.reply-prose').last()).toContainText(
    'A foto original continua igual.',
  );
  await sample.getByRole('button', { name: 'Ver exemplo de espera' }).click();
  await expect(sample.locator('.chat-thinking')).toContainText('Nenhum pedido foi enviado');
  const dot = sample.locator('.thinking-dot');
  await expect(dot).toBeInViewport();
  await expect(dot).toHaveAttribute('aria-hidden', 'true');
  await expect(dot).toHaveCSS('animation-name', 'none');
  await expect(sample.locator('.thinking-label')).toHaveText('Pensando');
  await expect(sample.locator('.thinking-label')).toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(dot).toHaveCSS('animation-name', 'thinking-pulse');
  await expect(sample.locator('.thinking-label')).toHaveCSS('animation-name', 'thinking-shimmer');
  await sample.getByRole('button', { name: 'Ver resposta', exact: true }).click();
  await expect(sample.locator('.chat-thinking')).toHaveCount(0);
  await expect(skip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  expect(external).toBe(0);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), key)).toBeNull();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`Pensando no tema ${scheme}: uma bolinha pulsa ao lado das letras sem deslocar o texto`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: scheme === 'dark' ? 390 : 1280, height: 780 });
    const m = await provider(page);
    await page.goto('/#/assistente');
    await submitChat(page, 'Como funciona a luz?');
    const dot = page.locator('.chat-thinking .thinking-dot');
    await expect(dot).toBeInViewport();
    await expect(dot).toHaveCSS('border-radius', '50%');
    await expect(dot).toHaveCSS(
      'border-top-color',
      scheme === 'dark' ? 'rgb(243, 243, 243)' : 'rgb(13, 13, 13)',
    );
    await expect(dot).toHaveCSS('animation-name', 'thinking-pulse');
    const label = page.locator('.thinking-label');
    await expect(label).toHaveText('Pensando');
    await expect(label).toHaveCSS('animation-name', 'thinking-shimmer');
    await expect(page.locator('.chat-thinking')).toHaveCSS('animation-name', 'none');
    const paint = await label.evaluate(async (el) => {
      const dot = el.previousElementSibling!;
      const a = el.getAnimations()[0],
        pulse = dot.getAnimations()[0];
      a.pause();
      pulse.pause();
      await Promise.all([a.ready, pulse.ready]);
      const frame = (time: number) => {
        a.currentTime = pulse.currentTime = time;
        const r = el.getBoundingClientRect(),
          d = dot.getBoundingClientRect();
        return {
          x: parseFloat(getComputedStyle(el).backgroundPositionX),
          box: [r.left, r.top, r.width, r.height],
          diameter: d.width,
          besideLabel:
            d.right < r.left && Math.abs(d.top + d.height / 2 - (r.top + r.height / 2)) < 1,
        };
      };
      const css = getComputedStyle(el);
      return {
        gradient: css.backgroundImage,
        ink: css.color,
        clip: css.backgroundClip,
        size: css.backgroundSize,
        easing: css.animationTimingFunction,
        duration: css.animationDuration,
        delay: css.animationDelay,
        frames: [0, 500, 1250, 2700, 3500, 3601].map(frame),
      };
    });
    expect(paint).toMatchObject({
      ink: scheme === 'dark' ? 'rgb(175, 175, 175)' : 'rgb(93, 93, 93)',
      clip: 'text',
      size: '50% 200%',
      easing: 'ease',
      duration: '3s',
      delay: '0.6s',
    });
    expect(paint.gradient).toContain(
      scheme === 'dark' ? 'rgb(237, 237, 237)' : 'rgb(205, 205, 205)',
    );
    const [initial, delay, sweep, end, rest, next] = paint.frames.map((f) => f.x);
    expect([initial, delay, end, rest]).toEqual([-100, -100, 250, 250]);
    expect(sweep).toBeGreaterThan(-100);
    expect(sweep).toBeLessThan(250);
    expect(next).toBeCloseTo(-100, 0);
    const diameters = paint.frames.map((f) => f.diameter);
    expect(Math.min(...diameters)).toBeGreaterThan(0);
    expect(Math.max(...diameters) - Math.min(...diameters)).toBeGreaterThan(1);
    for (const { box, besideLabel } of paint.frames) {
      expect(box).toEqual(paint.frames[0].box);
      expect(besideLabel).toBe(true);
    }
    // No transparent/invisible text when the animated backgrounds are unavailable.
    for (const media of [
      { reducedMotion: 'reduce' },
      { reducedMotion: 'no-preference', forcedColors: 'active' },
      { forcedColors: 'none', media: 'print' },
    ] as const) {
      await page.emulateMedia(media);
      await expect(dot).toBeVisible();
      await expect(dot).toHaveCSS('animation-name', 'none');
      await expect(label).toHaveCSS('animation-name', 'none');
      await expect(label).toHaveCSS('background-image', 'none');
      const ink = await label.evaluate((el) => getComputedStyle(el).color);
      expect(ink).not.toBe('rgba(0, 0, 0, 0)');
      await expect(label).toHaveCSS('-webkit-text-fill-color', ink);
    }
    m.deliver();
    await expect(label).toHaveCount(0);
    await expect(dot).toHaveCount(0);
    expect(m.counts()).toEqual([1, 1]);
  });
}

test('o link de demonstração abre o exemplo diretamente e volta ao chat sem enviar uma pergunta', async ({
  page,
}) => {
  const m = await provider(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#/assistente/exemplo');
  const sample = page.getByRole('dialog', { name: 'Exemplo de resposta' });
  await expect(sample).toContainText('SEM IA');
  await expect(sample.getByRole('button', { name: 'Rever efeito' })).toBeVisible();
  await sample.getByRole('button', { name: 'Fechar janela' }).click();
  await expect(page).toHaveURL(/#\/assistente$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(draft(page)).toBeEditable();
  expect(await page.evaluate((k) => sessionStorage.getItem(k), key)).toBeNull();
  expect(m.counts()).toEqual([0, 0]);
});

test('Enter deliberado envia uma vez: espaço em branco, quebra de linha, composição e tecla mantida não iniciam geração', async ({
  page,
}) => {
  const m = await provider(page);
  await page.goto('/#/assistente');
  const input = draft(page);
  await input.fill('   ');
  await expect(send(page)).toBeDisabled();
  await input.press('Enter');
  await input.fill('Uma pergunta');
  await input.press('Shift+Enter');
  await input.pressSequentially('em duas linhas.');
  const value = await input.inputValue();
  expect(value).toBe('Uma pergunta\nem duas linhas.');
  for (const guard of [{ isComposing: true }, { keyCode: 229 }, { repeat: true }]) {
    await input.dispatchEvent('keydown', { key: 'Enter', ...guard });
  }
  await expect(input).toBeEnabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(m.counts()).toEqual([0, 0]);
  await input.press('Enter');
  await expect.poll(m.counts).toEqual([1, 1]);
  await expect(input).toBeDisabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // A duplicate submit event while this turn is pending must not enqueue a second request.
  await page.locator('.chat-composer').dispatchEvent('submit');
  m.deliver();
  await expect(page.locator('.chat-user p')).toHaveText(value);
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  expect(m.counts()).toEqual([1, 1]);
});

test('a espera mostra Pensando; o aparecimento das palavras só começa no texto aceito e não se repete no histórico', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const m = await provider(page);
  await page.goto('/#/assistente');
  const hold = await holdInk(page);
  await submitChat(page, 'Como um prisma separa a luz?');
  await expect.poll(m.counts).toEqual([1, 1]);
  await expect(page.locator('.chat-thinking')).toHaveAttribute('title', /Aguardando resposta/);
  await expect(page.locator('.chat-thinking')).toHaveText('Pensando');
  await expect(page.locator('.chat-thinking')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.chat-status[role="status"]')).toContainText('Aguardando resposta');
  await expect(page.locator('.thinking-label')).toHaveCSS('animation-name', 'thinking-shimmer');
  await expect(page.getByRole('button', { name: 'Cancelar espera' })).toHaveClass(/chat-orb/);
  await expect(page.locator('.chat-reply,.ink-token')).toHaveCount(0);
  m.deliver();
  await expect(page.locator('.chat-thinking')).toHaveCount(0);
  const turn = page.locator('.chat-reply');
  await expect(turn.getByRole('button', { name: 'Mostrar tudo' })).toBeVisible();
  await expect(draft(page)).toBeEditable();
  await expect(turn.locator('strong')).toHaveText('separar as cores');
  await expect(turn.locator('ol')).toHaveAttribute('start', '3');
  await expect(turn.locator('ul li')).toHaveCount(2);
  expect(
    JSON.parse((await page.evaluate((k) => sessionStorage.getItem(k), key))!)[0].turns[0].reply,
  ).toBe(reply);
  await expect(turn.locator('.ink-token').last()).toHaveCSS('opacity', '0');
  expect(await turn.locator('ol').ariaSnapshot()).toContain('Descreva o que mudou.');
  const markerColor = () =>
    turn
      .locator('ol li')
      .last()
      .evaluate((el) => getComputedStyle(el, '::marker').color);
  expect(await markerColor()).toBe('rgba(0, 0, 0, 0)');
  await hold.evaluate((el) => (el as HTMLStyleElement).remove());
  await expect(turn.locator('.ink-skip,[data-ink-flow]')).toHaveCount(0);
  await expect(turn.locator('.ink-token').last()).toHaveCSS('opacity', '1');
  expect(await markerColor()).not.toBe('rgba(0, 0, 0, 0)');
  await expect(turn.locator('p')).toContainText('sair do vidro. 🌈');
  expect(
    await turn.locator('p').evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(18);
  await page.getByRole('button', { name: 'Nova conversa', exact: true }).click();
  await page.getByRole('button', { name: 'Mostrar barra lateral' }).click();
  await page.getByRole('button', { name: 'Como um prisma separa a luz?', exact: true }).click();
  await expect(page.locator('.ink-token,.is-arriving')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.chat-reply ol')).toHaveText(
    'Compare dois pontos.Descreva o que mudou.',
  );
  await expect(page.locator('.ink-token,.is-arriving')).toHaveCount(0);
  expect(m.counts()).toEqual([1, 1]);
});

test('cancelar na própria seta preserva o rascunho; uma resposta tardia não exibe texto nem grava uma troca', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const m = await provider(page);
  await page.goto('/#/assistente');
  await submitChat(page, 'Minha pergunta em edição.');
  await expect.poll(m.counts).toEqual([1, 1]);
  const stop = page.getByRole('button', { name: 'Cancelar espera' });
  await stop.focus();
  await stop.press('Enter');
  await expect(page.locator('.chat-status')).toContainText('cancelada');
  m.deliver();
  await expect(draft(page)).toHaveValue('Minha pergunta em edição.');
  await expect(send(page)).toBeEnabled();
  await expect(page.locator('.chat-thinking,.ink-token,.chat-reply')).toHaveCount(0);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), key)).toBeNull();
  expect(m.counts()).toEqual([1, 1]);
});

test('com movimento reduzido, voltar para ler o início durante a espera preserva a posição; o atalho leva à nova resposta já inteira', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 810 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(
    ({ key, reply }) => {
      if (!sessionStorage.getItem(key))
        sessionStorage.setItem(
          key,
          JSON.stringify([
            {
              id: crypto.randomUUID(),
              turns: Array.from({ length: 8 }, (_, i) => ({
                kind: 'livre',
                ask: 'Observação ' + i,
                reply,
                model: 'modelo do histórico',
                schoolStamp: '',
                device: false,
              })),
            },
          ]),
        );
    },
    { key, reply },
  );
  const m = await provider(page);
  await page.goto('/#/assistente');
  await expect(page.locator('.reply-source').first()).toContainText('IA · Auto');
  await expect(page.locator('body')).not.toContainText('modelo do histórico');
  await submitChat(page, 'Uma última dúvida.');
  await expect.poll(m.counts).toEqual([1, 1]);
  await expect(page.locator('.thinking-label')).toHaveCSS('animation-name', 'none');
  await expect(page.getByRole('button', { name: 'Excluir esta conversa' })).toBeDisabled();
  await page.getByRole('button', { name: 'Abrir histórico de conversas' }).click();
  await expect(page.getByRole('button', { name: 'Excluir conversa: Observação 0' })).toBeDisabled();
  await page.keyboard.press('Escape');
  const log = page.locator('.chat-transcript');
  await log.focus();
  await log.evaluate((el) => {
    el.scrollTop = 0;
    return new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  });
  m.deliver();
  const jump = page.getByRole('button', { name: 'Ir à nova resposta' });
  await expect(jump).toBeInViewport();
  expect(await log.evaluate((el) => el.scrollTop)).toBe(0);
  await expect(log).toBeFocused();
  await expect(page.locator('.ink-token')).toHaveCount(0);
  await jump.click();
  await expect(page.locator('.chat-reply').last()).toBeFocused();
  expect(await log.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expect(page.locator('.chat-reply').last().locator('ol li').last()).toHaveText(
    'Descreva o que mudou.',
  );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('.ink-skip,.ink-token')).toHaveCount(0);
});

test('onda curta mesmo em resposta extensa: orçamento de grupos, seleção, largura, emoji e ênfase preservados', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 320, height: 756 });
  const first = 'Observe 👩🏽‍🔬 a luz. '.repeat(180).trim(),
    last = 'a'.repeat(708),
    message = first + '\n\n**' + last + '**';
  const m = await provider(page, message);
  await page.goto('/#/assistente');
  const hold = await holdInk(page);
  await submitChat(page, 'Investigar por partes.');
  m.deliver();
  await expect(page.locator('.chat-reply strong')).toHaveText(last);
  const runs = page.locator('.reply-prose .ink-token');
  const timings = await runs.evaluateAll((els) =>
    els.map((el) => el.getAnimations()[0].effect!.getComputedTiming()),
  );
  expect(timings.length).toBeGreaterThan(1);
  expect(timings.length).toBeLessThanOrEqual(64);
  expect(timings[0].delay).toBe(0);
  expect(timings.at(-1)!.delay).toBeGreaterThan(0);
  // The CSS values are integer milliseconds; Chromium converts via seconds.
  expect(Math.round(Math.max(...timings.map((t) => Number(t.endTime))))).toBeLessThanOrEqual(1400);
  const frame = () =>
    page
      .locator('.reply-prose')
      .evaluateAll((els) => els.map((el) => [el.clientWidth, el.clientHeight]));
  const boxes = await frame();
  const selected = await runs.first().evaluate((el) => {
    const selection = getSelection()!,
      range = document.createRange();
    range.selectNodeContents(el);
    selection.removeAllRanges();
    selection.addRange(range);
    return selection.toString();
  });
  expect(selected).toContain('👩🏽‍🔬');
  await hold.evaluate((el) => (el as HTMLStyleElement).remove());
  await expect(page.locator('[data-ink-flow]')).toHaveCount(0);
  expect(await frame()).toEqual(boxes);
  expect(await page.evaluate(() => getSelection()?.toString())).toBe(selected);
  expect(
    await page.locator('.chat-transcript').evaluate((el) => el.scrollWidth === el.clientWidth),
  ).toBe(true);
  expect(await page.locator('.chat-reply .reply-prose').allTextContents()).toEqual([first, last]);
  expect(m.counts()).toEqual([1, 1]);
});

test('sair da aba encerra a onda; uma resposta entregue com a aba oculta não anima ao voltar', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const m = await provider(page);
  await page.goto('/#/assistente');
  await holdInk(page);
  // Headless tabs remain visible. Deliver the same Page Visibility signal that
  // a background/foreground transition would send, independently of timing.
  const hide = (hidden: boolean) =>
    page.evaluate((value) => {
      if (value) Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      else Reflect.deleteProperty(document, 'hidden');
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await submitChat(page, 'Qual é a cor?');
  await expect.poll(m.counts).toEqual([1, 1]);
  await hide(true);
  m.deliver();
  const turns = page.locator('.chat-reply');
  await expect(turns).toHaveCount(1);
  await hide(false);
  await expect(turns.locator('.ink-token,.ink-skip')).toHaveCount(0);
  await submitChat(page, 'Pode dar outro exemplo?');
  await expect(turns).toHaveCount(2);
  await expect(turns.last().locator('.ink-skip')).toBeVisible();
  await hide(true);
  await expect(turns.locator('[data-ink-flow],.ink-skip')).toHaveCount(0);
  await hide(false);
  await expect(turns.last().locator('.ink-token').last()).toHaveCSS('animation-name', 'none');
  expect(m.counts()).toEqual([1, 2]);
});

test('muitos blocos curtos conservam a formatação sem multiplicar animações', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const lines = Array.from({ length: 80 }, (_, i) => `${i + 1}. **Ponto ${i + 1}**: observe.`);
  const m = await provider(page, lines.join('\n'));
  await page.goto('/#/assistente');
  await submitChat(page, 'Liste as observações.');
  m.deliver();
  const turn = page.locator('.chat-reply');
  await expect(turn.locator('ol li')).toHaveCount(lines.length);
  await expect(turn.locator('ol li').last()).toHaveText('Ponto 80: observe.');
  await expect(turn.locator('.ink-token,.ink-skip,[data-ink-flow]')).toHaveCount(0);
  expect(m.counts()).toEqual([1, 1]);
});

test('a impressão não congela palavras invisíveis; as cores forçadas dão acesso imediato ao texto', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const m = await provider(page, 'Observe.');
  await page.goto('/#/assistente');
  await holdInk(page);
  await submitChat(page, 'Uma palavra?');
  m.deliver();
  const token = page.locator('.chat-reply .ink-token');
  await expect(token).toHaveCount(1);
  await expect(token).toHaveCSS('opacity', '0');
  await page.emulateMedia({ media: 'print' });
  await expect(token).toHaveCSS('opacity', '1');
  await expect(page.locator('.ink-skip,[data-ink-flow]')).toHaveCount(0);
  await page.emulateMedia({ media: 'screen', forcedColors: 'active' });
  await submitChat(page, 'E agora?');
  const replies = page.locator('.chat-reply');
  await expect(replies).toHaveCount(2);
  await expect(replies.last().locator('.reply-prose')).toHaveText('Observe.');
  await page.emulateMedia({ forcedColors: 'none' });
  await expect(replies.last().locator('.ink-skip,.ink-token')).toHaveCount(0);
  expect(m.counts()).toEqual([1, 2]);
});
