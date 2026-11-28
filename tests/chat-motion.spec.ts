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

test('seta circular sem texto, amostra local em pulsos, pulo pelo teclado e preferência de movimento alterada ao vivo', async ({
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
  const action = send(page);
  await expect(action).toBeDisabled();
  expect((await action.textContent())?.trim()).toBe('');
  const dimensions = await action.evaluate((el) => {
    const css = getComputedStyle(el);
    return [css.width, css.height, css.borderRadius];
  });
  expect(dimensions[0]).toBe(dimensions[1]);
  expect(parseFloat(dimensions[0])).toBeGreaterThanOrEqual(44);
  expect(dimensions[2]).toBe('50%');
  const trigger = page.getByRole('button', { name: 'Ver exemplo de resposta' });
  await trigger.click();
  const sample = page.getByRole('dialog', { name: 'Exemplo de resposta' });
  await expect(sample).toContainText('SEM IA');
  await expect
    .poll(() =>
      sample
        .locator('.ink-token')
        .evaluateAll(
          (nodes) =>
            nodes.length > 1 &&
            Number(getComputedStyle(nodes[0]).opacity) >
              Number(getComputedStyle(nodes[nodes.length - 1]).opacity),
        ),
    )
    .toBe(true);
  const skip = sample.getByRole('button', { name: 'Mostrar tudo' });
  await skip.focus();
  await skip.press('Enter');
  await expect(sample.locator('.ink-token')).toHaveCount(0);
  await expect(sample.getByRole('article')).toBeFocused();
  await expect(sample.locator('strong')).toHaveText('vermelho, verde e azul');
  await sample.getByRole('button', { name: 'Rever efeito' }).click();
  await expect(skip).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(skip).toHaveCount(0);
  await expect(sample.locator('.ink-token')).toHaveCount(0);
  await expect(sample.locator('.reply-prose').last()).toContainText(
    'A foto original continua igual.',
  );
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  expect(external).toBe(0);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), key)).toBeNull();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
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

test('a espera acompanha a solicitação; só a resposta aceita ganha tokens e o histórico reabre inteiro e sem repetir a animação', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const m = await provider(page);
  await page.goto('/#/assistente');
  await submitChat(page, 'Como um prisma separa a luz?');
  await expect.poll(m.counts).toEqual([1, 1]);
  await expect(page.locator('.chat-thinking')).toContainText('Aguardando resposta');
  await expect(page.locator('.token-pulse i')).toHaveCount(3);
  expect(
    await page
      .locator('.token-pulse i')
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe('prism-pulse');
  await expect(page.getByRole('button', { name: 'Cancelar espera' })).toHaveClass(/chat-orb/);
  await expect(page.locator('.chat-reply,.ink-token')).toHaveCount(0);
  m.deliver();
  await expect(page.locator('.chat-thinking')).toHaveCount(0);
  const turn = page.locator('.chat-reply');
  await expect(turn.getByRole('button', { name: 'Mostrar tudo' })).toBeVisible();
  await expect(turn.locator('strong')).toHaveText('separar as cores');
  await expect(turn.locator('ol')).toHaveAttribute('start', '3');
  await expect(turn.locator('ul li')).toHaveCount(2);
  expect(
    JSON.parse((await page.evaluate((k) => sessionStorage.getItem(k), key))!)[0].turns[0].reply,
  ).toBe(reply);
  await expect(turn.locator('.ink-token')).toHaveCount(0, { timeout: 4000 });
  await expect(turn.locator('p')).toContainText('sair do vidro. 🌈');
  expect(
    await turn.locator('p').evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(18);
  await page.getByRole('button', { name: 'Nova conversa', exact: true }).click();
  await page.getByRole('button', { name: 'Como um prisma separa a luz?', exact: true }).click();
  await expect(page.locator('.ink-token,.is-arriving')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.chat-reply ol')).toHaveText(
    'Compare dois pontos.Descreva o que mudou.',
  );
  await expect(page.locator('.ink-token,.is-arriving')).toHaveCount(0);
  expect(m.counts()).toEqual([1, 1]);
});

test('cancelar na própria seta preserva o rascunho; uma resposta tardia não deixa cursor nem grava uma troca', async ({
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
  expect(
    await page
      .locator('.token-pulse i')
      .first()
      .evaluate((e) => getComputedStyle(e).animationName),
  ).toBe('none');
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
});

test('resposta extensa mantém largura, duração limitada e o texto exato; palavras, emoji e ênfase não são cortados', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 320, height: 756 });
  const first = 'Observe 👩🏽‍🔬 a luz. '.repeat(180).trim(),
    last = 'a'.repeat(708),
    message = first + '\n\n**' + last + '**';
  const m = await provider(page, message);
  await page.goto('/#/assistente');
  await submitChat(page, 'Investigar por partes.');
  m.deliver();
  await page.getByRole('button', { name: 'Mostrar tudo' }).waitFor();
  const pulses = page.locator('.ink-token');
  const { n, ms, limit, width } = await pulses.evaluateAll((nodes) => ({
    n: nodes.length,
    ms: Math.max(
      ...nodes.map((n) => parseFloat((n as HTMLElement).style.getPropertyValue('--ink-at'))),
    ),
    limit: document.querySelector('.chat-transcript')!.clientWidth,
    width: document.querySelector('.chat-transcript')!.scrollWidth,
  }));
  expect(n).toBeGreaterThan(1);
  expect(n).toBeLessThanOrEqual(96);
  expect(ms).toBeLessThanOrEqual(2600);
  expect(width).toBe(limit);
  await expect(pulses).toHaveCount(0, { timeout: 4000 });
  expect(await page.locator('.chat-reply .reply-prose').allTextContents()).toEqual([first, last]);
  await expect(page.locator('.chat-reply strong')).toHaveText(last);
  expect(m.counts()).toEqual([1, 1]);
});
