// Manual before/after probe against a RUNNING local build. No public inference.
import { chromium } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';
const baseURL = `http://127.0.0.1:${Number(process.env.PORT || 5173)}`;
const browser = await chromium.launch({ executablePath: process.env.PRISMA_TEST_CHROMIUM });
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1280, height: 850 },
    reducedMotion: 'no-preference',
    serviceWorkers: 'block',
  });
  const text =
    'A luz branca combina várias cores. Em um prisma de vidro, a luz muda de direção ao passar do ar para o vidro e ao sair dele. Como o desvio varia conforme a cor, o feixe se abre em faixas. Observe a direção da luz antes e depois do prisma para comparar o caminho de duas cores.';
  let catalogos = 0,
    geracoes = 0;
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (url.href === 'https://oai.aihorde.net/v1/models') {
      catalogos++;
      await delay(350);
      return route.fulfill({
        json: {
          data: [
            {
              id: 'simulado',
              owned_by: 'aihorde',
              context_length: 16384,
              top_provider: { max_completion_tokens: 2048 },
              supported_parameters: [],
              x_horde: { workers: 2, queued: 0 },
            },
          ],
        },
      });
    }
    if (url.href === 'https://oai.aihorde.net/v1/chat/completions') {
      geracoes++;
      await delay(450);
      return route.fulfill({
        json: {
          model: 'simulado',
          choices: [{ finish_reason: 'stop', message: { content: text } }],
        },
      });
    }
    return route.abort();
  });
  await page.goto('/#/assistente');
  const input = page.getByLabel('Sua mensagem ao assistente');
  await input.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const disponivelEmMs = [],
    legivelEmMs = [];
  for (let i = 0; i < 5; i++) {
    await input.fill('Como a luz atravessa o vidro?');
    // Start at Enter, not at the end of the keyboard action. Separate delivery of
    // the whole usable answer from the last word reaching 95% opacity.
    await page.evaluate(() => {
      document
        .querySelector('#chat-draft')
        .addEventListener('keydown', () => performance.mark('medir-envio'), { once: true });
    });
    await input.press('Enter');
    const result = await page.waitForFunction(
      ({ i, text }) => {
        const row = document.querySelectorAll('.chat-reply')[i];
        if (row?.querySelector('.reply-prose')?.textContent !== text) return false;
        const start = performance.getEntriesByName('medir-envio').at(-1).startTime;
        const key = `medir-pronta-${i}`;
        const ready = performance.getEntriesByName(key)[0] ?? performance.mark(key);
        const last = Array.from(row.querySelectorAll('.ink-token')).at(-1);
        if (last && +getComputedStyle(last).opacity < 0.95) return false;
        return {
          ready: Math.round(ready.startTime - start),
          ink: Math.round(performance.now() - start),
        };
      },
      { i, text },
      { polling: 'raf', timeout: 12000 },
    );
    const { ready, ink } = await result.jsonValue();
    disponivelEmMs.push(ready);
    legivelEmMs.push(ink);
    await result.dispose();
  }
  console.log(
    JSON.stringify(
      {
        cenario: 'Transporte simulado: catálogo 350 ms; geração JSON 450 ms.',
        disponivelEmMs,
        medianaDisponivelEmMs: [...disponivelEmMs].sort((a, b) => a - b)[2],
        legivelEmMs,
        medianaEmMs: [...legivelEmMs].sort((a, b) => a - b)[2],
        catalogos,
        geracoes,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
