import type { Page } from '@playwright/test';
export const addTools = (p: Page) => p.getByRole('button', { name: /^Adicionar e ferramentas\b/ });
export async function tools(p: Page) {
  const menu = p.getByRole('dialog', { name: 'Ferramentas da mensagem', exact: true });
  if (!(await menu.isVisible())) await addTools(p).click();
  return menu;
}
export async function selectTool(p: Page, name: string | RegExp) {
  await (await tools(p)).getByRole('button', { name }).click();
}
