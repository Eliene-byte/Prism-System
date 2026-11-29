import { expect, test, type Page } from '@playwright/test';
import { addTools, selectTool, tools } from './fixtures/chat-tools';
import type { Thread } from '../src/assistant/memory/archive';

const box = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const local = 'sistema-prisma:assistente:v1:estudo-livre:conversas';
const remote = (p: Page) => {
  const urls: string[] = [];
  return p
    .route(/^https:\/\//, (r) => {
      urls.push(r.request().url());
      return r.abort();
    })
    .then(() => urls);
};
const make = (...questions: string[]): Thread => ({
  id: crypto.randomUUID(),
  turns: questions.map((ask) => ({
    kind: 'livre',
    ask,
    reply: 'Resposta de estudo sobre o tema.',
    aiMode: 'auto',
    device: false,
    schoolStamp: '',
  })),
});
async function seed(
  p: Page,
  threads = [
    make('Primeiro percurso.'),
    make('Um segundo projeto.', 'Qual é a idade de uma árvore?'),
  ],
) {
  await p.goto('/#/inicio');
  await p.evaluate(
    ({ threads, other, local }) => {
      sessionStorage.setItem(local, JSON.stringify(threads));
      sessionStorage.setItem(
        'sistema-prisma:assistente:v1:outro:conversas',
        JSON.stringify([other]),
      );
    },
    { threads, other: make('Turma privada de outro perfil'), local },
  );
  await p.goto('/#/assistente');
}

for (const [width, scheme] of [
  [1360, 'light'],
  [960, 'light'],
  [320, 'dark'],
] as const) {
  test(`sala responsiva a ${width}px: ícones locais, compositor e ferramentas com o tema ${scheme}`, async ({
    page,
  }) => {
    const calls = await remote(page);
    const height = width === 960 ? 600 : 780;
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/#/assistente');
    await expect(page.getByRole('heading', { name: 'Como posso ajudar?' })).toBeVisible();
    const form = page.locator('.chat-composer'),
      mode = page.getByLabel('Modo de IA');
    await expect(mode).toHaveCount(1);
    await expect(
      (width < 560 ? page.locator('.chat-bar') : form).getByLabel('Modo de IA'),
    ).toHaveValue('auto');
    await expect(page.locator('.chat-main')).toHaveCSS(
      'background-color',
      scheme === 'dark' ? 'rgb(33, 33, 33)' : 'rgb(252, 252, 252)',
    );
    const voice = button(page, 'Voz e leitura');
    const sprite = await voice.locator('use').getAttribute('href');
    expect(sprite).toMatch(/^\/assets\/glyphs-[\w-]+\.svg#voice$/);
    await expect
      .poll(() => voice.locator('use').evaluate((u) => (u as SVGGraphicsElement).getBBox().width))
      .toBeGreaterThan(0);
    const capsule = await form.boundingBox();
    expect(capsule!.height).toBeLessThan(60);
    expect(capsule!.y / height).toBeGreaterThan(0.33);
    expect(capsule!.y / height).toBeLessThan(0.55);
    await box(page).fill('Primeira linha.\nSegunda linha.');
    await expect(button(page, 'Enviar mensagem')).toBeEnabled();
    await expect(form).toHaveAttribute('data-expanded', 'true');
    await addTools(page).press('Enter');
    const menu = page.getByRole('dialog', { name: 'Ferramentas da mensagem' });
    await expect(menu).toBeInViewport();
    await expect(menu.getByRole('button', { name: /Pesquisa na web/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.keyboard.press('Escape');
    await expect(addTools(page)).toBeFocused();
    await selectTool(page, 'Saída da mensagem');
    await button(page, 'Fechar janela').click();
    await expect(box(page)).toHaveValue('Primeira linha.\nSegunda linha.');
    await mode.selectOption('pro');
    await page.setViewportSize({ width: width === 320 ? 1360 : 320, height: 720 });
    await expect(mode).toHaveCount(1);
    await expect(mode).toHaveValue('pro');
    await expect(box(page)).toHaveValue('Primeira linha.\nSegunda linha.');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
      width === 320 ? 1360 : 320,
    );
    expect(calls).toEqual([]);
  });
}
test('conversa longa rola por dentro, sem esconder o cabeçalho nem expor uma faixa após o rodapé', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 1366, height: 641 });
  await seed(page, [make(...Array.from({ length: 10 }, (_, i) => `Pergunta de estudo ${i + 1}`))]);
  const log = page.getByRole('region', { name: 'Mensagens da conversa' });
  await expect(log.getByRole('article')).toHaveCount(10);
  for (const [width, height] of [
    [1366, 641],
    [390, 740],
    [760, 360],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('.chat-main')).toHaveCSS('height', `${height}px`);
    // In short landscape windows the transcript and prompt scroll together inside the body.
    const scroller = height <= 500 ? page.locator('.chat-body') : log;
    expect(await scroller.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    for (const end of [false, true]) {
      await scroller.evaluate((el, end) => {
        el.scrollTop = end ? el.scrollHeight : 0;
      }, end);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const geometry = await page.evaluate(() => ({
        outerScroll: window.scrollY,
        extraHeight: document.documentElement.scrollHeight - document.documentElement.clientHeight,
        atBottom: !!document
          .elementFromPoint(document.documentElement.clientWidth / 2, innerHeight - 1)
          ?.closest('.chat-main'),
      }));
      expect(geometry, `${width}×${height}`).toEqual({
        outerScroll: 0,
        extraHeight: 0,
        atBottom: true,
      });
      await expect(button(page, 'Estudo')).toBeInViewport();
      await expect(page.locator('.conversation-note')).toBeInViewport();
      if (end) {
        await expect(log.getByRole('article').last()).toBeInViewport();
        await expect(box(page)).toBeInViewport();
      } else await expect(log.getByText('Pergunta de estudo 1', { exact: true })).toBeInViewport();
    }
  }
});

test('o fundo da janela acompanha o aparelho no chat e se mantém ao voltar ao portal', async ({
  page,
}) => {
  const canvas = page.locator('html');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/#/inicio');
  await expect(page.locator('.app-shell')).toBeVisible();
  const portal = 'rgb(33, 33, 33)';
  await expect(page.locator('.workspace')).toHaveCSS('background-color', portal);
  await page.goto('/#/assistente');
  await expect(box(page)).toBeEditable();
  for (const scheme of ['dark', 'light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const color = scheme === 'dark' ? 'rgb(33, 33, 33)' : 'rgb(252, 252, 252)';
    await expect(canvas).toHaveCSS('color-scheme', scheme);
    await expect(canvas).toHaveCSS('background-color', color);
    await expect(page.locator('.chat-main')).toHaveCSS('background-color', color);
  }
  await page.goBack();
  await expect(page.locator('.app-shell')).toBeVisible();
  await expect(canvas).toHaveCSS('color-scheme', 'dark');
  await expect(canvas).toHaveCSS('background-color', portal);
  await expect(page.locator('.workspace')).toHaveCSS('background-color', portal);
  expect(
    await page.evaluate(() => {
      window.scrollTo(0, 240);
      return window.scrollY;
    }),
  ).toBeGreaterThan(0);
});

for (const width of [320, 1280]) {
  test(`busca local a ${width}px: título e pergunta recente desta aba, restauração de foco e nenhum envio`, async ({
    page,
  }) => {
    const calls = await remote(page);
    await page.setViewportSize({ width, height: 780 });
    await seed(page);
    await box(page).fill('Rascunho preservado');
    const mobile = width === 320;
    if (mobile) await button(page, 'Abrir histórico de conversas').click();
    else await button(page, 'Recolher barra lateral').click();
    await button(page, 'Buscar conversas').click();
    const search = page.getByRole('searchbox', { name: 'Buscar por título ou pergunta recente' });
    await expect(search).toBeFocused();
    await search.fill('Turma privada');
    await expect(page.getByText('Nenhuma conversa encontrada. Tente outra palavra.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(button(page, 'Buscar conversas')).toBeFocused();
    if (mobile) await page.keyboard.press('Escape');
    await box(page).focus();
    await box(page).press('Control+k');
    await search.fill('arvore');
    await expect(
      page.getByRole('dialog').getByRole('button', { name: 'Um segundo projeto.' }),
    ).toBeVisible();
    await search.press('Enter');
    await expect(page.locator('.chat-user').last()).toContainText('árvore');
    await expect(box(page)).toBeFocused();
    await page.keyboard.press('Control+k');
    await search.fill('primeiro');
    await search.press('Enter');
    await expect(box(page)).toHaveValue('Rascunho preservado');
    expect(calls).toEqual([]);
  });
}

for (const width of [1280, 320]) {
  test(`Estudo é a mesma conversa a ${width}px, inclusive ao ajustar o apoio pelo +`, async ({
    page,
  }) => {
    const calls = await remote(page);
    await page.setViewportSize({ width, height: 720 });
    await page.emulateMedia({ colorScheme: width === 320 ? 'dark' : 'light' });
    await seed(page);
    const study = button(page, 'Estudo'),
      chat = button(page, 'Chat'),
      draft = box(page);
    const url = page.url(),
      saved = await page.evaluate((k) => sessionStorage.getItem(k), local);
    await selectTool(page, /Pesquisa na web/); // A study adjustment must not re-enable it.
    await draft.fill('Minha pergunta sobre a medida.');
    const original = await draft.elementHandle();
    await draft.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(6, 14));
    const composerHeight = (await page.locator('.chat-composer').boundingBox())!.height;
    await study.press('Enter');
    await expect(study).toHaveAttribute('aria-pressed', 'true');
    await expect(chat).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(draft).toBeFocused();
    expect(
      await original!.evaluate((el: HTMLTextAreaElement) => [
        el === document.activeElement,
        el.selectionStart,
        el.selectionEnd,
      ]),
    ).toEqual([true, 6, 14]);
    expect((await page.locator('.chat-composer').boundingBox())!.height).toBe(composerHeight);
    await expect(page.locator('.chat-user')).toContainText('Primeiro percurso.');
    await study.click(); // Reselecting never opens preferences either.
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await selectTool(page, 'Ajustar estudo');
    await expect(page.getByRole('dialog', { name: 'Ajustar estudo' })).toBeVisible();
    await page.getByLabel('Capítulo de estudo').selectOption('medidas');
    await page.getByLabel('Foco que quero trabalhar').selectOption('superficie');
    await page.getByLabel('Ajuda que quero receber').selectOption('desafio');
    await page.keyboard.press('Escape');
    await expect(draft).toBeFocused();
    await expect(page.locator('#chat-send-hint')).toContainText('Comparar superfícies');
    await chat.click();
    await expect(chat).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(draft).toHaveValue('Minha pergunta sobre a medida.');
    await expect(page.locator('#chat-send-hint')).not.toContainText('Comparar superfícies');
    const menu = await tools(page);
    await expect(menu.getByRole('button', { name: 'Ajustar estudo' })).toHaveCount(0);
    await expect(menu.getByRole('button', { name: /Pesquisa na web/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await page.keyboard.press('Escape');
    expect(page.url()).toBe(url);
    expect(await page.evaluate((k) => sessionStorage.getItem(k), local)).toBe(saved);
    expect(calls).toEqual([]);
  });
}

// Stub only the local browser speech adapter. Do not open a real microphone.
async function speech(p: Page, status: 'available' | 'unavailable' | 'late') {
  await p.addInitScript((status) => {
    const audit = { starts: 0, aborts: 0, queries: [] as unknown[], config: null as unknown };
    class Local {
      processLocally = false;
      lang = '';
      onresult?: (ev: { results: { isFinal: boolean; 0: { transcript: string } }[] }) => void;
      onend?: () => void;
      static available(options: unknown) {
        audit.queries.push(options);
        return status === 'late'
          ? new Promise<string>((r) =>
              window.addEventListener('release-test-voice', () => r('available'), { once: true }),
            )
          : Promise.resolve(status);
      }
      start() {
        audit.starts++;
        audit.config = [this.processLocally, this.lang];
        const done = this.onresult;
        window.addEventListener(
          'test-voice-result',
          () => {
            done?.({ results: [{ isFinal: true, 0: { transcript: 'Régua e compasso.' } }] });
            this.onend?.();
          },
          { once: true },
        );
      }
      abort() {
        audit.aborts++;
      }
      stop() {
        this.onend?.();
      }
    }
    Object.assign(window, { SpeechRecognition: Local, __dictAudit: audit });
  }, status);
}
const audit = (p: Page) =>
  p.evaluate(
    () =>
      (
        window as unknown as {
          __dictAudit: { starts: number; aborts: number; queries: unknown[]; config: unknown };
        }
      ).__dictAudit,
  );
test('ditado explicitamente local, editável e só inserido por confirmação; fechar descarta resultados tardios', async ({
  page,
}) => {
  await speech(page, 'available');
  const calls = await remote(page);
  await page.goto('/#/assistente');
  await selectTool(page, 'Ditar pelo aparelho');
  expect((await audit(page)).queries).toEqual([]);
  await button(page, 'Iniciar ditado local').click();
  await expect(button(page, 'Parar de ouvir')).toBeVisible();
  expect(await audit(page)).toMatchObject({
    starts: 1,
    queries: [{ langs: ['pt-BR'], processLocally: true }],
    config: [true, 'pt-BR'],
  });
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.dispatchEvent(new Event('test-voice-result')));
  await expect(box(page)).toHaveValue('');
  expect((await audit(page)).aborts).toBe(1);
  await box(page).fill('Para medir:');
  await selectTool(page, 'Ditar pelo aparelho');
  await button(page, 'Iniciar ditado local').click();
  await page.evaluate(() => window.dispatchEvent(new Event('test-voice-result')));
  await expect(page.getByLabel('Texto ditado')).toHaveValue('Régua e compasso.');
  await page.getByLabel('Texto ditado').fill('régua.');
  await button(page, 'Inserir na mensagem').click();
  await expect(box(page)).toHaveValue('Para medir: régua.');
  await expect(box(page)).toBeFocused();
  await expect(page.locator('.chat-exchange')).toHaveCount(0);
  expect(calls).toEqual([]);
});
for (const status of ['unavailable', 'late'] as const)
  test(`ditado ${status}: sem fallback remoto, início tardio ou gravação`, async ({ page }) => {
    await speech(page, status);
    const calls = await remote(page);
    await page.goto('/#/assistente');
    await selectTool(page, 'Ditar pelo aparelho');
    await button(page, 'Iniciar ditado local').click();
    if (status === 'unavailable')
      await expect(page.getByRole('dialog')).toContainText('não está disponível');
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.dispatchEvent(new Event('release-test-voice')));
    await expect(box(page)).toBeEmpty();
    expect((await audit(page)).starts).toBe(0);
    expect(calls).toEqual([]);
  });
