import { selectTool } from './fixtures/chat-tools';
import { expect, test, type Page } from '@playwright/test';
import { appIds, catalog, groups, type AppId } from '../src/assistant/generative/apps/catalog';
import { initialValues } from '../src/assistant/generative/apps/fields';
import { domainIssue } from '../src/assistant/generative/apps/input';
import { prompts } from '../src/assistant/generative/apps/prompts';
import { readView } from '../src/assistant/generative/schema';
import { readTurn } from '../src/assistant/turn';
import { interfaceTools } from '../src/assistant/generative/tools';
import { baseJsonGuide, jsonGuide } from '../src/assistant/generative/kinds';
import { button, cases } from './fixtures/miniapp-cases';

const origin = 'https://oai.aihorde.net/v1',
  model = 'miniapps-teste',
  storage = 'sistema-prisma:assistente:v1:estudo-livre:conversas';
const box = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const send = async (p: Page, q: string) => {
  await box(p).fill(q);
  await box(p).press('Enter');
};
const props = (id: AppId) => ({ titulo: catalog[id].title, resumo: catalog[id].hint, app: id });
const wire = (format: 'tools' | 'json', payload: unknown) => ({
  model,
  choices: [
    format === 'json'
      ? {
          finish_reason: 'stop',
          message: {
            role: 'assistant',
            content: JSON.stringify({ tool: 'aplicativo', props: payload }),
          },
        }
      : {
          finish_reason: 'tool_calls',
          message: {
            role: 'assistant',
            content: null,
            tool_calls: [
              {
                id: 'escolha',
                type: 'function',
                function: { name: 'aplicativo', arguments: JSON.stringify(payload) },
              },
            ],
          },
        },
  ],
});
type Body = {
  messages: { role: string; content: string }[];
  tools?: { function: { name: string; description: string; parameters: unknown } }[];
  response_format?: unknown;
};
async function horde(
  p: Page,
  format: 'tools' | 'json',
  reply: (n: number) => unknown,
  context = 16384,
) {
  const requests: Body[] = [],
    external: string[] = [],
    errors: string[] = [];
  let catalogs = 0;
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) => {
    const url = new URL(r.request().url());
    if (url.href === origin + '/models') {
      catalogs++;
      return r.fulfill({
        json: {
          data: [
            {
              owned_by: 'aihorde',
              id: model,
              context_length: context,
              top_provider: { max_completion_tokens: 1536 },
              x_horde: { workers: 1 },
              supported_parameters: [format === 'tools' ? 'tools' : 'response_format'],
            },
          ],
        },
      });
    }
    if (url.href === origin + '/chat/completions') {
      requests.push(r.request().postDataJSON());
      return r.fulfill({ json: reply(requests.length) });
    }
    if (url.protocol.startsWith('http') && url.hostname !== '127.0.0.1') {
      external.push(url.href);
      return r.abort();
    }
    return r.continue();
  });
  return { requests, external, errors, catalogs: () => catalogs };
}

test('70 programas distintos, sete famílias e apenas um novo descritor de dados com enum fechado', async () => {
  expect(Object.values(groups).map((g) => Object.keys(g).length)).toEqual(Array(7).fill(10));
  expect(appIds).toHaveLength(70);
  expect(new Set(appIds).size).toBe(70);
  expect(new Set(appIds.map((id) => catalog[id].title)).size).toBe(70);
  expect(new Set(Object.values(prompts)).size).toBe(70);
  expect(Object.keys(cases).sort()).toEqual([...appIds].sort());
  for (const id of appIds) {
    const values = initialValues(catalog[id])!;
    expect(domainIssue(id, values), id).toBeUndefined();
    expect(readView('aplicativo', props(id))).toEqual({ tool: 'aplicativo', props: props(id) });
  }
  const { definitions, base, chars } = await interfaceTools(),
    def = definitions.find((d) => d.function.name === 'aplicativo')!;
  expect(base).toHaveLength(9);
  expect(definitions).toHaveLength(10);
  expect(def.function.parameters).toMatchObject({
    additionalProperties: false,
    properties: { app: { enum: appIds }, valores: { type: 'array', maxItems: 5 } },
  });
  expect(chars).toBe(JSON.stringify(definitions).length);
  expect(chars).toBeLessThan(14000);
  expect(jsonGuide.length).toBeLessThan(5000);
  expect(def.function.description).not.toContain(catalog.cartoes.fields[0].initial);
  expect(baseJsonGuide).not.toContain('cartoes(');
});

test('configuração não confiável: limites de entrada, formatos compostos e restauração sem executar', () => {
  const head = { titulo: 'Amostra', resumo: 'Resumo que permanece legível.' };
  for (const delta of [
    { app: 'toString' },
    { app: '__proto__' },
    { app: 'nao_existe' },
    { app: 'cafe', valores: [NaN] },
    { app: 'desconto', valores: [Infinity] },
    { app: 'desconto', valores: [39.999] },
    { app: 'agenda_blocos', valores: [null, null, 'Ler | 1860,00'] },
    { app: 'juros_compostos', valores: [0, 0, 0, 0.5] },
    { app: 'cafe', valores: [false] },
    { app: 'cafe', valores: ['1e323'] },
    { app: 'cafe', valores: [0] },
    { app: 'jogo_velha', valores: [null] },
    { app: 'piso', valores: [1, 1, 1, 1, 1, 1] },
    { app: 'kanban', valores: [{ tarefas: 'x' }] },
    { app: 'contraste', valores: ['url(/inexistente)'] },
    { app: 'fusos', valores: ['25:00'] },
    { app: 'revisoes', valores: ['2026-02-30'] },
    { app: 'bases', valores: ['2', '2'] },
    { app: 'mdc_mmc', valores: [-1] },
    { app: 'agenda_blocos', valores: [null, null, 'Estudar | 3.5'] },
    { app: 'porcoes', valores: [null, null, 'farinha | copo'] },
    { app: 'lacunas', valores: ['Sem lacuna'] },
    { app: 'rodizio', valores: ['Sol\nsol'] },
    { app: 'diferenca_textos', valores: ['\n'.repeat(80) + 'um'] },
    { app: 'contador_texto', valores: ['x'.repeat(1201)] },
    { app: 'pixel_art', js: 'String(42)' },
    { app: 'plano_leitura', valores: [5, 6] },
    { app: 'tinta', valores: [2, 3] },
  ]) {
    const view = { tool: 'aplicativo', props: { ...head, ...delta } };
    expect(() => readView(view.tool, view.props), JSON.stringify(delta)).toThrow();
    const t = readTurn({
      kind: 'livre',
      ask: 'Testar',
      reply: head.resumo,
      device: false,
      schoolStamp: '',
      aiMode: 'auto',
      view,
    });
    expect(t?.reply).toBe(head.resumo);
    expect(t).not.toHaveProperty('view');
  }
  expect(readView('aplicativo', { ...head, app: 'cafe', valores: [null, 12] }).props).toMatchObject(
    { valores: [null, 12] },
  );
});

for (const [index, id] of appIds.entries()) {
  const format = index % 2 ? 'json' : 'tools';
  test(`${catalog[id].group} · ${id}: resposta ${format}, interação local e restauração`, async ({
    page,
  }) => {
    // A worker is simulated, not the renderer, router, storage or app logic.
    const mock = await horde(page, format, () => wire(format, props(id)));
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto('/#/assistente');
    await send(page, prompts[id]);
    const a = page.locator(`.chat-reply [data-app-id="${id}"]`),
      out = a.locator('.pa-metric output'),
      c = cases[id];
    await expect(out).toHaveText(c.before);
    await c.act(a);
    await expect(out).toHaveText(c.after);
    expect(
      await a.evaluate((el) =>
        [el, ...el.querySelectorAll<HTMLElement>('.pa-body,.pa-fields,table,svg.pa-figure')].every(
          (e) => e.scrollWidth <= e.clientWidth + 1,
        ),
      ),
    ).toBe(true);
    if (await a.locator('.pa-figure').count())
      expect((await a.locator('.pa-figure').first().boundingBox())!.width).toBeGreaterThan(150);
    await button(a, 'Restaurar início').click();
    await expect(out).toHaveText(c.before);
    expect(mock.requests).toHaveLength(1);
    const b = mock.requests[0];
    expect(b.messages.at(-1)?.content).toBe(prompts[id]);
    if (format === 'tools') {
      expect(b.response_format).toBeUndefined();
      expect(
        b.tools?.find((t) => t.function.name === 'aplicativo')?.function.description,
      ).toContain(id + '(');
    } else {
      expect(b.tools).toBeUndefined();
      expect(b.messages[0].content.startsWith(jsonGuide)).toBeTruthy();
    }
    expect(mock.errors).toEqual([]);
    expect(mock.external).toEqual([]);
    expect(mock.catalogs()).toBe(1);
  });
}

test('sugestões são pesquisáveis e só escrevem texto; teclado pode editar, enviar ou receber prosa', async ({
  page,
}) => {
  const mock = await horde(page, 'tools', () => ({
    model,
    choices: [
      {
        message: {
          role: 'assistant',
          content: 'Sim. Posso explicar a proporção antes de preparar a receita.',
        },
        finish_reason: 'stop',
      },
    ],
  }));
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto('/#/assistente');
  await selectTool(page, 'Ideias com miniapps');
  const ideas = page.getByRole('dialog', { name: 'Ideias com miniapps' });
  await expect(ideas.getByRole('status')).toHaveText('70 ideias encontradas');
  await expect(ideas.locator('details')).toHaveCount(7);
  await expect(ideas.locator('li button')).toHaveCount(70);
  const term = ideas.getByRole('searchbox');
  await term.fill('termo sem resultado');
  await expect(ideas.getByRole('status')).toHaveText('0 ideias encontradas');
  await term.fill('porcoes');
  const suggestion = ideas.getByRole('button', { name: /Escala de uma receita/ });
  await suggestion.press('Enter');
  await expect(ideas).toHaveCount(0);
  await expect(box(page)).toHaveValue(prompts.porcoes);
  await expect(box(page)).toBeFocused();
  expect(mock.catalogs()).toBe(0);
  expect(mock.requests).toHaveLength(0);
  await box(page).fill('Prefiro apenas uma explicação da proporção da receita.');
  await box(page).press('Enter');
  await expect(page.locator('.reply-prose')).toContainText('explicar a proporção');
  await expect(page.locator('[data-app-id]')).toHaveCount(0);
  expect(mock.requests[0]).not.toHaveProperty('tool_choice');
  expect(mock.requests[0].messages.at(-1)?.content).toBe(
    'Prefiro apenas uma explicação da proporção da receita.',
  );
});

test('valores da resposta entram no cartão certo; edições e estados das duas instâncias não vazam e não são gravados', async ({
  page,
}) => {
  const original = {
    ...props('cartoes'),
    titulo: 'Prática do céu',
    valores: ['Estrela? | Sol\nSatélite? | Lua'],
  };
  const mock = await horde(page, 'json', () => wire('json', original));
  await page.goto('/#/assistente');
  await send(page, 'Quero praticar com dois cartões sobre o céu.');
  const apps = page.locator('[data-app-id="cartoes"]'),
    first = apps.first(),
    output = first.locator('output');
  await expect(output).toHaveText('Estrela?');
  await expect(first.getByLabel('Pergunta | resposta')).toBeHidden();
  await first.getByText('Editar material da atividade').click();
  await first
    .getByLabel('Pergunta | resposta')
    .fill('Marca apenas no aparelho? | SEGREDO_LOCAL_593');
  await button(first, 'Virar cartão').click();
  await expect(output).toHaveText('SEGREDO_LOCAL_593');
  await send(page, 'Agora quero outra rodada.');
  await expect(apps).toHaveCount(2);
  await expect(output).toHaveText('SEGREDO_LOCAL_593');
  const second = apps.nth(1);
  await expect(second.locator('output')).toHaveText('Estrela?');
  await second.getByText('Editar material da atividade').click();
  await second.getByLabel('Pergunta | resposta').fill('linha sem duas colunas');
  await expect(second.getByRole('status')).toContainText('separados por |');
  await expect(second.locator('output')).toHaveCount(0);
  expect(JSON.stringify(mock.requests[1].messages)).not.toMatch(
    /SEGREDO_LOCAL|Estrela\? \| Sol|Prática do céu/,
  );
  expect(await page.evaluate((k) => sessionStorage.getItem(k), storage)).not.toContain(
    'SEGREDO_LOCAL',
  );
  await page.reload();
  await expect(first.locator('output')).toHaveText('Estrela?');
  await expect(second.locator('output')).toHaveText('Estrela?');
  expect(mock.requests).toHaveLength(2);
  expect(mock.external).toEqual([]);
});

for (const format of ['json', 'tools'] as const)
  test(`janela curta em ${format}: mantém os nove anteriores e não aceita aplicativo fora da oferta`, async ({
    page,
  }) => {
    const mock = await horde(
      page,
      format,
      () => wire(format, props('desconto')),
      format === 'tools' ? 6000 : 2700,
    );
    await page.goto('/#/assistente');
    const q = 'Quero experimentar outro valor.';
    await send(page, q);
    await expect(page.getByText(/não corresponde ao (?:pedido|formato solicitado)/)).toBeVisible();
    await expect(box(page)).toHaveValue(q);
    await expect(page.locator('.gen-view')).toHaveCount(0);
    expect(mock.requests).toHaveLength(1);
    const b = mock.requests[0];
    if (format === 'tools') {
      expect(b.tools).toHaveLength(9);
      expect(b.tools?.map((t) => t.function.name)).not.toContain('aplicativo');
    } else {
      expect(b.messages[0].content.startsWith(baseJsonGuide)).toBeTruthy();
      expect(b.messages[0].content).not.toContain('desconto(');
    }
  });

test('amostra de cor no exemplo existente funciona sem catálogo, envio ou histórico', async ({
  page,
}) => {
  const mock = await horde(page, 'tools', () => null);
  await page.goto('/#/assistente/exemplo');
  const a = page.getByRole('dialog').locator('[data-app-id="mistura_rgb"]');
  await expect(a.locator('output')).toHaveText('#BA3012');
  await a.getByLabel('Verde', { exact: true }).press('Home');
  await expect(a.locator('output')).toHaveText('#BA0012');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(mock.catalogs()).toBe(0);
  expect(mock.requests).toHaveLength(0);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), storage)).toBeNull();
});
