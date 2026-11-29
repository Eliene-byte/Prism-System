import { expect, test, type Page } from '@playwright/test';
import { selectTool } from './fixtures/chat-tools';
import type { Thread } from '../src/assistant/memory/archive';
const key = 'sistema-prisma:assistente:v1:estudo-livre:conversas',
  other = key.replace('estudo-livre', 'outro-perfil');
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const make = (ask: string): Thread => ({
  id: crypto.randomUUID(),
  turns: [
    {
      ask,
      reply: 'Observação sobre a medida.',
      kind: 'livre',
      aiMode: 'auto',
      schoolStamp: '',
      device: false,
    },
  ],
});
for (const width of [320, 1280])
  test(`organizar, fixar, filtrar e reabrir sem afetar outro perfil (${width}px)`, async ({
    page,
  }) => {
    const calls: string[] = [];
    await page.route(/^https:\/\//, (r) => {
      calls.push(r.request().url());
      return r.abort();
    });
    await page.setViewportSize({ width, height: 780 });
    const a = make('Primeira observação.'),
      b = make('Segunda observação.');
    await page.goto('/#/inicio');
    await page.evaluate(
      ({ data, key, other }) => {
        for (const k of [key, other]) sessionStorage.setItem(k, data);
      },
      { key, other, data: JSON.stringify([a, b]) },
    );
    await page.goto('/#/assistente');
    const box = page.getByLabel('Sua mensagem ao assistente'),
      drawer = btn(page, 'Abrir histórico de conversas');
    await box.fill('Pergunta em preparo.');
    if (width === 320) await drawer.click();
    await btn(page, 'Organizar conversas').click();
    await page.getByLabel('Conversa a organizar').selectOption(b.id);
    await page.getByLabel('Título no histórico').fill(' Caderno   de chuva ');
    await page.getByLabel('Projeto (opcional)').fill('Expedição  local');
    await page.getByLabel('Fixar no topo').check();
    await btn(page, 'Salvar organização').click();
    await expect(btn(page, 'Organizar conversas')).toBeFocused();
    await expect(page.locator('.chat-thread-open:visible').first()).toContainText(
      'Caderno de chuva',
    );
    await expect(page.locator('.thread-group:visible').first()).toHaveText('Fixadas');
    if (width === 320) await page.keyboard.press('Escape');
    await expect(box).toHaveValue('Pergunta em preparo.');
    expect(await page.evaluate((k) => sessionStorage.getItem(k), other)).toEqual(
      JSON.stringify([a, b]),
    );
    await page.reload();
    await box.press('Control+k');
    await page.getByLabel('Filtrar por projeto').selectOption('Expedição local');
    await expect(page.locator('.chat-search-list button')).toHaveCount(1);
    await page.getByRole('searchbox').fill('expedicao');
    await page.getByRole('searchbox').press('Enter');
    await expect(page.locator('.chat-user').last()).toContainText('Segunda observação.');
    await selectTool(page, /Contexto da mensagem/);
    await page.getByText('Ver as mensagens de base', { exact: true }).click();
    await expect(page.getByRole('region', { name: 'Mensagens do envio à IA' })).not.toContainText(
      /Expedição local|Caderno de chuva/,
    );
    await btn(page, 'Voltar à mensagem').click();
    if (width === 320) await drawer.click();
    await btn(page, 'Organizar conversas').click();
    await page.getByLabel('Título no histórico').fill('');
    await page.getByLabel('Projeto (opcional)').fill('');
    await page.getByLabel('Fixar no topo').uncheck();
    await btn(page, 'Salvar organização').click();
    const value = await page.evaluate((k) => JSON.parse(sessionStorage.getItem(k)!), key);
    expect(value).toEqual([a, b]);
    expect(calls).toEqual([]);
  });
