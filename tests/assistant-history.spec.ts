import { selectTool } from './fixtures/chat-tools';
import { expect, test, type Page } from '@playwright/test';
import { maxThreads, type Thread } from '../src/assistant/chat';

const key = 'sistema-prisma:assistente:v1:estudo-livre:conversas';
const other = 'sistema-prisma:assistente:v1:outro-perfil:conversas';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const draft = (page: Page) => page.getByLabel('Sua mensagem ao assistente');
const history = (page: Page) =>
  page.getByRole('navigation', { name: 'Conversas com o assistente' });
function thread(...questions: string[]): Thread {
  return {
    id: crypto.randomUUID(),
    turns: questions.map((ask) => ({
      kind: 'livre',
      ask,
      reply: 'Resposta sobre ' + ask,
      aiMode: 'auto',
      device: false,
      schoolStamp: '',
    })),
  };
}
async function restore(page: Page, threads: Thread[]) {
  await page.goto('/#/inicio');
  await page.evaluate(
    ({ key, other, threads }) => {
      // Even a matching thread ID in another profile must be untouched.
      for (const k of [key, other]) sessionStorage.setItem(k, JSON.stringify(threads));
    },
    { key, other, threads },
  );
  await page.goto('/#/assistente');
}

for (const width of [1280, 320]) {
  test(`lixeira no histórico a ${width} px: confirma por conversa sem trocar a aberta, o rascunho ou o contexto`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 780 });
    const title = 'Como comparar duas áreas?',
      open = thread('Como medir o contorno?'),
      target = thread(title, 'E no papel quadriculado?'),
      twin = thread(title),
      threads = [open, target, twin];
    await restore(page, threads);
    await draft(page).fill('Ainda estou escrevendo esta pergunta.');
    await selectTool(page, 'Contexto da mensagem');
    await page.getByLabel(/Incluir meu estudo no aparelho/).check();
    await page.getByLabel('Incluir mensagens recentes desta conversa.').uncheck();
    await button(page, 'Voltar à mensagem').click();
    const mobile = width === 320,
      menu = button(page, 'Abrir histórico de conversas');
    if (mobile) await menu.click();
    const remove = history(page)
      .getByRole('button', { name: 'Excluir conversa: ' + title, exact: true })
      .first();
    await remove.press('Enter');
    const prompt = page.getByRole('dialog', { name: 'Excluir conversa', exact: true });
    await expect(prompt).toContainText(title);
    await expect(prompt).toHaveAccessibleDescription(/2 trocas/);
    await expect(button(page, 'Manter conversa')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(remove).toBeFocused();
    expect(await page.evaluate((k) => JSON.parse(sessionStorage.getItem(k)!), key)).toEqual(
      threads,
    );

    await remove.press('Enter');
    await prompt.getByRole('button', { name: 'Excluir conversa', exact: true }).click();
    await expect(history(page).getByRole('button', { name: title, exact: true })).toBeFocused();
    await expect(
      history(page).getByRole('button', { name: open.turns[0].ask, exact: true }),
    ).toHaveAttribute('aria-current', 'true');
    if (mobile) {
      await expect(page.getByRole('dialog')).toContainText('Conversa excluída desta aba.');
      await page.keyboard.press('Escape');
      await expect(menu).toBeFocused();
    }
    await expect(draft(page)).toHaveValue('Ainda estou escrevendo esta pergunta.');
    await expect(page.locator('.chat-user p')).toHaveText(open.turns[0].ask);
    await selectTool(page, /^Contexto da mensagem 1/);
    await expect(page.getByLabel(/Incluir meu estudo no aparelho/)).toBeChecked();
    await expect(page.getByLabel('Incluir mensagens recentes desta conversa.')).not.toBeChecked();
    await page.reload();
    if (mobile) await menu.click();
    await expect(
      history(page).getByRole('button', { name: 'Excluir conversa: ' + title, exact: true }),
    ).toHaveCount(1);
    expect(await page.evaluate((k) => JSON.parse(sessionStorage.getItem(k)!), key)).toEqual([
      open,
      twin,
    ]);
    expect(await page.evaluate((k) => JSON.parse(sessionStorage.getItem(k)!), other)).toEqual(
      threads,
    );
  });
}

test('excluir pelo histórico libera espaço para a pergunta ainda não enviada', async ({ page }) => {
  const threads = Array.from({ length: maxThreads }, (_, i) => thread(`Pergunta ${i + 1}`));
  await restore(page, threads);
  await button(page, 'Nova conversa').click();
  await draft(page).fill('Minha próxima pergunta.');
  const submit = button(page, 'Enviar mensagem');
  await expect(submit).toBeDisabled();
  await button(page, 'Excluir conversa: Pergunta 1').click();
  await button(page, 'Excluir conversa').click();
  await expect(draft(page)).toHaveValue('Minha próxima pergunta.');
  await expect(submit).toBeEnabled();
  await expect(page.locator('.chat-exchange')).toHaveCount(0);
  await expect(history(page).getByRole('button', { name: 'Pergunta 1', exact: true })).toHaveCount(
    0,
  );
});
