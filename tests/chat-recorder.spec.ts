import { expect, test, type Page } from '@playwright/test';

const mic = (p: Page) => p.getByRole('button', { name: 'Gravar áudio', exact: true }),
  draft = (p: Page) => p.getByLabel('Sua mensagem ao assistente'),
  group = (p: Page) => p.getByRole('group', { name: 'Gravação da mensagem' });
type Audit = { count: number; track?: MediaStreamTrack; played: boolean; revoked: string[] };
const audit = (page: Page) =>
  page.evaluate(() => {
    const a = (window as unknown as { micAudit: Audit }).micAudit;
    return { count: a.count, state: a.track?.readyState, played: a.played, revoked: a.revoked };
  });
async function microphone(page: Page, mode: 'speech' | 'late' | 'denied' | 'silent') {
  // Replace only the device: the recorder, codec, audio decoder, Portuguese
  // model, WASM, worker and UI are real. The sample is public Prisma audio.
  await page.addInitScript((mode) => {
    const audit: Audit = { count: 0, played: false, revoked: [] };
    Object.assign(window, { micAudit: audit });
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL = (url) => {
      audit.revoked.push(url);
      revoke(url);
    };
    navigator.mediaDevices.getUserMedia = async () => {
      audit.count++;
      if (mode === 'denied') throw new DOMException('Negado', 'NotAllowedError');
      const ctx = new AudioContext(),
        dest = ctx.createMediaStreamDestination();
      const track = dest.stream.getAudioTracks()[0];
      const stop = track.stop.bind(track);
      track.stop = () => {
        stop();
        void ctx.close();
      };
      audit.track = track;
      if (mode === 'late')
        await new Promise((done) =>
          window.addEventListener('release-permission', done, { once: true }),
        );
      if (mode === 'speech') {
        const src = ctx.createBufferSource();
        src.buffer = await ctx.decodeAudioData(
          await (await fetch('/vozes/conseguiu.mp3')).arrayBuffer(),
        );
        src.connect(dest);
        await ctx.resume();
        src.onended = () => {
          audit.played = true;
        };
        src.start(ctx.currentTime + 0.25);
      }
      return dest.stream;
    };
  }, mode);
}

test('grava áudio, permite ouvir o clipe e transcreve fala portuguesa real sem enviar o som para fora do aparelho', async ({
  page,
}) => {
  test.setTimeout(90000);
  await microphone(page, 'speech');
  const remote: string[] = [],
    posts: string[] = [],
    model: string[] = [];
  page.context().on('request', (r) => {
    if (r.method() !== 'GET') posts.push(r.url());
    if (r.url().includes('/fala/')) model.push(r.url());
  });
  await page.context().route(/^https:\/\//, (r) => {
    remote.push(r.request().url());
    return r.abort();
  });
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto('/#/assistente');
  await draft(page).fill('Minha pergunta:');
  expect((await audit(page)).count).toBe(0);
  await mic(page).click();
  await expect(group(page).getByRole('status')).toHaveText('Gravando no aparelho.');
  await expect.poll(() => audit(page).then((a) => a.played), { timeout: 20000 }).toBe(true);
  await page.getByRole('button', { name: 'Concluir gravação' }).click();
  const player = group(page).locator('audio');
  await expect(player).toBeVisible();
  const url = await player.getAttribute('src');
  expect(url).toMatch(/^blob:/);
  expect((await audit(page)).state).toBe('ended');
  expect(model).toHaveLength(0);
  await player.evaluate((el) => (el as HTMLAudioElement).play());
  await player.evaluate((el) => (el as HTMLAudioElement).pause());
  await page.getByRole('button', { name: 'Transcrever áudio' }).click();
  await expect(group(page).getByRole('status')).toContainText('Confira as palavras', {
    timeout: 60000,
  });
  const words = page.getByRole('textbox', { name: 'Transcrição' });
  await expect(words).toHaveValue(/você|encontrou|pensou|quiser|descobrir|rodada/i);
  expect(model.length).toBeGreaterThan(0);
  await words.fill('x'.repeat(1400));
  await expect(page.getByRole('button', { name: 'Usar texto' })).toBeDisabled();
  await words.fill('como faço a próxima rodada?');
  await page.getByRole('button', { name: 'Usar texto' }).click();
  await expect(draft(page)).toHaveValue('Minha pergunta: como faço a próxima rodada?');
  await expect(draft(page)).toBeFocused();
  await expect(page.locator('.chat-exchange')).toHaveCount(0);
  expect((await audit(page)).revoked).toContain(url);
  expect(remote).toEqual([]);
  expect(posts).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const tag = 'ensaio-transcricao',
    endpoint = 'https://oai.aihorde.net/v1/';
  let packet: { messages: { role: string; content: string }[] } | undefined;
  await page.context().route(endpoint + 'models', (r) =>
    r.fulfill({
      json: {
        data: [
          {
            id: tag,
            owned_by: 'aihorde',
            context_length: 16384,
            top_provider: { max_completion_tokens: 4096 },
            x_horde: { workers: 1 },
            supported_parameters: [],
          },
        ],
      },
    }),
  );
  await page.context().route(endpoint + 'chat/completions', (r) => {
    packet = r.request().postDataJSON();
    return r.fulfill({
      json: {
        model: tag,
        choices: [
          {
            finish_reason: 'stop',
            message: { role: 'assistant', content: 'Você pode tentar outra rodada.' },
          },
        ],
      },
    });
  });
  await draft(page).press('Enter');
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  expect(packet?.messages.at(-1)).toEqual({
    role: 'user',
    content: 'Minha pergunta: como faço a próxima rodada?',
  });
  expect(JSON.stringify(packet)).not.toMatch(/blob:|data:audio|base64|conseguiu\.mp3/);
  expect(posts).toEqual([endpoint + 'chat/completions']);
});

for (const action of ['Esc', 'nova conversa', 'sair do chat'] as const)
  test(`permissão tardia após ${action}: o Prisma libera a faixa e não grava`, async ({ page }) => {
    await microphone(page, 'late');
    await page.goto('/#/assistente');
    await draft(page).fill('Rascunho local.');
    await mic(page).click();
    await expect(group(page).getByRole('status')).toContainText('Permita');
    await expect.poll(() => audit(page).then((a) => a.state)).toBe('live');
    if (action === 'Esc') await page.keyboard.press('Escape');
    else if (action === 'nova conversa')
      await page.getByRole('button', { name: 'Iniciar conversa', exact: true }).click();
    else
      await page.evaluate(() => {
        location.hash = '/inicio';
      });
    await expect(group(page)).toHaveCount(0);
    await page.evaluate(() => window.dispatchEvent(new Event('release-permission')));
    await expect.poll(() => audit(page).then((a) => a.state)).toBe('ended');
    if (action === 'Esc') await expect(draft(page)).toHaveValue('Rascunho local.');
    await expect(page.locator('audio[src^="blob:"]')).toHaveCount(0);
  });

test('microfone negado não apaga texto ou anexo e não inicia reconhecimento remoto', async ({
  page,
}) => {
  await microphone(page, 'denied');
  await page.goto('/#/assistente');
  await draft(page).fill('Rascunho sem som.');
  await page.getByLabel('Adicionar arquivos à mensagem').setInputFiles({
    name: 'notas.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('Um teste.'),
  });
  await mic(page).click();
  await expect(group(page).getByRole('status')).toContainText('microfone foi bloqueado');
  await page.keyboard.press('Escape');
  await expect(draft(page)).toHaveValue('Rascunho sem som.');
  await expect(page.locator('.attachment-draft')).toContainText('notas.md');
  await expect(page.locator('.chat-exchange')).toHaveCount(0);
});

test('ocultar a aba interrompe o microfone ativo e descarta a gravação', async ({ page }) => {
  await microphone(page, 'silent');
  await page.goto('/#/assistente');
  await mic(page).click();
  await expect(group(page).getByRole('status')).toHaveText('Gravando no aparelho.');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(group(page)).toHaveCount(0);
  expect((await audit(page)).state).toBe('ended');
  await expect(draft(page)).toHaveValue('');
});

test('limite de 90 segundos encerra o microfone; falha no pacote preserva o clipe e o texto para revisão manual', async ({
  page,
}) => {
  await microphone(page, 'speech');
  await page.clock.install();
  await page.context().route('**/fala/*.tar.gz', (r) => r.abort());
  await page.goto('/#/assistente');
  await mic(page).click();
  // Let the actual codec deliver sound; advance only the recorder's time cap.
  await expect(page.locator('.clip-clock')).toHaveText('0:01');
  await page.clock.fastForward(90000);
  const player = group(page).locator('audio');
  await expect(player).toBeVisible();
  expect((await audit(page)).state).toBe('ended');
  await page.getByRole('textbox', { name: 'Transcrição' }).fill('Anotação manual.');
  await page.getByRole('button', { name: 'Transcrever áudio' }).click();
  await expect(group(page).getByRole('status')).toContainText('não pôde ser usado');
  await expect(player).toBeVisible();
  await page.getByRole('button', { name: 'Usar texto' }).click();
  await expect(draft(page)).toHaveValue('Anotação manual.');
  await expect(page.locator('.chat-exchange')).toHaveCount(0);
});

test('cancelar durante o preparo do modelo termina o worker e não acrescenta texto atrasado', async ({
  page,
}) => {
  await microphone(page, 'speech');
  await page.goto('/#/assistente');
  await draft(page).fill('Antes da gravação.');
  await mic(page).click();
  await expect(page.locator('.clip-clock')).toHaveText('0:01');
  await page.getByRole('button', { name: 'Concluir gravação' }).click();
  await page.context().route('**/fala/*.tar.gz', () => {});
  const starting = page.waitForEvent('worker', (w) => w.url().includes('vosk.worker'));
  await page.getByRole('button', { name: 'Transcrever áudio' }).click();
  const worker = await starting,
    stopped = worker.waitForEvent('close');
  await page.getByRole('button', { name: 'Descartar gravação' }).click();
  await stopped;
  await expect(draft(page)).toHaveValue('Antes da gravação.');
  await expect(page.locator('.chat-exchange, .clip-controls')).toHaveCount(0);
});
