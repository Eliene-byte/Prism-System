import { selectTool } from './fixtures/chat-tools';
import { test, expect, type Page } from '@playwright/test';
const origin = 'https://oai.aihorde.net/v1',
  headers = { 'X-Prisma-Escola': '1' },
  src = '/api/escola';
async function role(p: Page, entry: 'demo' | 'papel', value: string) {
  expect((await p.request.post(src + '/' + entry, { headers, data: { role: value } })).ok()).toBe(
    true,
  );
}
for (const width of [320, 1280])
  test(`Prisma Online a ${width}px: fotos CC0 locais, medição real e revisão sem IA`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 830 });
    const outside: string[] = [];
    page.on('request', (r) => {
      if (!r.url().startsWith('http://127.0.0.1:')) outside.push(r.url());
    });
    await page.goto('/#/inicio');
    await page.getByRole('link', { name: 'Prisma Online · O que cabe em um pixel?' }).click();
    await expect(page.getByRole('heading', { name: 'O que cabe em um pixel?' })).toBeVisible();
    await expect(page.locator('.pixel-signal')).toHaveText('Na lupa: RGB (186, 48, 18).');
    await page.getByRole('button', { name: 'Isolar verde' }).click();
    await expect(page.locator('.pixel-signal')).toHaveText('Na lupa: RGB (0, 48, 0).');
    await page.getByRole('button', { name: 'Borda clara' }).click();
    await expect(page.locator('.pixel-bars b')).toHaveText(['247', '235', '223']);
    await page.getByText('Mover a lupa com precisão').click();
    const slider = page.getByLabel('Posição vertical');
    await slider.focus();
    await slider.press('ArrowDown');
    await expect(slider).toHaveValue('196');
    await page.getByRole('button', { name: 'A gata' }).click();
    await expect(page.locator('.pixel-signal')).toHaveText('Na lupa: RGB (5, 7, 4).');
    await expect(page.locator('.pixel-frame img')).toHaveAttribute('alt', /Chelsea/);
    await expect(page.getByRole('link', { name: 'Declaração CC0 desta foto' })).toHaveCount(2);
    for (const a of await page.getByRole('link', { name: 'Arquivo original' }).all())
      expect(await a.getAttribute('href')).toMatch(
        /github\.com\/scikit-image\/scikit-image\/blob\/[0-9a-f]{40}\/skimage\/data\/(coffee|chelsea)\.png$/,
      );
    const photo = page.getByRole('link', { name: 'Baixar foto (WebP)' });
    await expect(photo).toHaveCount(2);
    const [download] = await Promise.all([page.waitForEvent('download'), photo.first().click()]);
    expect(download.suggestedFilename()).toBe('prisma-foto-coffee.webp');
    const q = page.locator('.pixel-question');
    await q.getByRole('radio', { name: '(186, 0, 18)' }).check();
    await q.getByRole('button', { name: 'Conferir resposta' }).click();
    await expect(q).toContainText('Escolha outra resposta');
    await q.getByRole('radio', { name: '(0, 48, 0)' }).check();
    await q.getByRole('button', { name: 'Conferir resposta' }).click();
    await q.getByRole('button', { name: 'Próxima questão' }).click();
    await q.getByRole('radio', { name: 'O segundo é um cinza mais claro.' }).check();
    await q.getByRole('button', { name: 'Conferir resposta' }).click();
    await q.getByRole('button', { name: 'Concluir prática' }).click();
    await expect(q).toContainText('Prática concluída');
    await q.getByRole('button', { name: 'Refazer prática' }).click();
    await expect(q).toContainText('QUESTÃO 01');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(outside).toEqual([]);
  });
const ask = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const art = {
  tipo: 'slides',
  cor: 'menta',
  titulo: 'A cor do café',
  chamada: 'Duas paradas na mesma xícara.',
  blocos: [
    { titulo: 'Pires', texto: 'Um ponto tem mais vermelho.' },
    { titulo: 'Borda', texto: 'Os três canais têm intensidade alta.' },
  ],
};

test('visitante, estudante, família e coordenação não geram nem por link direto, biblioteca antiga ou papel declarado', async ({
  page,
}) => {
  let remote = 0;
  await page.route(origin + '/**', (r) => {
    remote++;
    return r.abort();
  });
  for (const [i, r] of ['visitante', 'estudante', 'familia', 'coordenacao'].entries()) {
    if (i) await role(page, i === 1 ? 'demo' : 'papel', r);
    await page.goto('/#/assistente/criar');
    await expect(
      page.getByRole('heading', { name: 'Criar por mim é exclusivo de professores.' }),
    ).toBeVisible();
    await expect(ask(page)).toHaveCount(0);
    await page.getByRole('link', { name: 'Abrir o material Prisma Online' }).click();
    await expect(page.getByRole('heading', { name: 'O que cabe em um pixel?' })).toBeVisible();
    await page.goto('/#/assistente');
    await expect(ask(page)).toBeEditable();
    await expect(page.getByRole('button', { name: 'Criar por mim', exact: true })).toHaveCount(0);
    if (r === 'estudante') {
      const { me } = await (await page.request.get(src + '/sessao')).json();
      await page.evaluate(
        ({ id, art }) =>
          sessionStorage.setItem(
            `sistema-prisma:assistente:v1:${id}:conversas`,
            JSON.stringify([
              {
                id: crypto.randomUUID(),
                turns: [
                  {
                    kind: 'artefato',
                    ask: 'Arquivo meu anterior',
                    reply: art.chamada,
                    model: 'anterior',
                    artifact: art,
                    device: false,
                    schoolStamp: '',
                  },
                ],
              },
            ]),
          ),
        { id: me.id, art },
      );
      await page.reload();
      await page.getByRole('button', { name: /Minhas criações/ }).click();
      await page.locator('dialog .artifact-tile').click();
      await expect(page.locator('.piece-paper')).toContainText(art.titulo);
      await expect(page.getByRole('button', { name: 'Pedir nova versão' })).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(page.getByLabel('Formato da criação')).toHaveCount(0);
    }
  }
  expect(remote).toBe(0);
});
async function setupTeacher(page: Page) {
  await role(page, 'demo', 'docente');
  await page.route(origin + '/models', (r) =>
    r.fulfill({
      json: {
        data: [
          {
            id: 'autor',
            owned_by: 'aihorde',
            context_length: 8192,
            top_provider: { max_completion_tokens: 2048 },
            supported_parameters: ['response_format', 'reasoning_effort'],
            x_horde: { workers: 1 },
          },
        ],
      },
    }),
  );
  await page.goto('/#/escola');
  await page.getByRole('link', { name: 'Criar por mim' }).click();
}
async function openReview(p: Page, strategy = 'adaptive') {
  await ask(p).fill('Crie uma apresentação sobre cores.');
  const go = p.getByRole('button', { name: 'Criar artefato: conferir pedido antes de enviar' });
  await expect(go).toBeEnabled();
  await go.click();
  await p.getByLabel('Como concluir a peça').selectOption(strategy);
}
const submit = (p: Page) =>
  p.getByRole('button', { name: /^Autorizar (até 2 envios|este envio)$/ }).click();
const reply = (finish_reason: string, content: unknown, model = 'autor') => ({
  model,
  choices: [{ finish_reason, message: { content } }],
});

test('docente: limite de saída respeita o catálogo; peça realmente cortada é refeita uma vez em formato compacto autorizado', async ({
  page,
}) => {
  await setupTeacher(page);
  const bodies: {
    max_tokens: number;
    reasoning_effort?: string;
    messages: { role: string; content: string }[];
  }[] = [];
  await page.route(origin + '/chat/completions', async (r) => {
    bodies.push(r.request().postDataJSON());
    await r.fulfill({
      json:
        bodies.length === 1
          ? reply('length', '{"titulo":"rascunho interrompido')
          : reply('length', JSON.stringify(art)),
    });
  });
  await openReview(page);
  await page.getByText('Ver o possível envio compacto').click();
  await expect(page.locator('dialog details[open] pre')).toContainText('50 palavras');
  await submit(page);
  await expect(page.locator('.piece-paper')).toContainText(art.titulo);
  expect(bodies.map((x) => x.max_tokens)).toEqual([1024, 512]);
  expect(bodies[1].messages[1]).toEqual(bodies[0].messages[1]);
  expect(bodies[1].messages[0].content).toContain('50 palavras');
  for (const b of bodies) {
    expect(b.reasoning_effort).toBe('none');
    expect(JSON.stringify(b)).not.toContain('rascunho interrompido');
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('.chat-reply .artifact-tile')).toHaveCount(1);
});
test('recusa explícita de cota admite compacto; queda, filtro, modelo errado, curto inválido e envio único não entram em loop', async ({
  page,
}) => {
  await setupTeacher(page);
  let n = 0,
    mode = 'cota';
  await page.route(origin + '/chat/completions', async (r) => {
    n++;
    if (mode === 'cota' && n === 1)
      return r.fulfill({ status: 403, json: { error: { code: 'KudosUpfront' } } });
    if (mode === 'rede') return r.abort();
    if (mode === 'aguardar')
      return r.fulfill({ status: 503, json: { error: { message: 'occupied' } } });
    if (mode === 'nao-repetir')
      return r.fulfill({
        status: 403,
        headers: { 'x-should-retry': 'false', 'access-control-expose-headers': 'x-should-retry' },
        json: { error: { code: 'KudosUpfront' } },
      });
    const answer =
      mode === 'cota'
        ? reply('stop', JSON.stringify(art))
        : mode === 'filtro'
          ? reply('content_filter', JSON.stringify(art))
          : mode === 'modelo'
            ? reply('stop', JSON.stringify(art), 'outro')
            : reply('length', '{"blocos":[]');
    return r.fulfill({ json: answer });
  });
  await openReview(page);
  await submit(page);
  await expect(page.locator('.piece-paper')).toContainText(art.titulo);
  expect(n).toBe(2);
  await page.keyboard.press('Escape');
  for (const [strategy, caseName, delta, err] of [
    ['adaptive', 'rede', 1, 'Sem conexão'],
    ['adaptive', 'aguardar', 1, 'fila gratuita'],
    ['adaptive', 'nao-repetir', 1, 'não aceitou'],
    ['adaptive', 'filtro', 1, 'não liberou'],
    ['adaptive', 'modelo', 1, 'não corresponde'],
    ['standard', 'corte', 1, 'limite de saída'],
    ['compact', 'corte', 1, 'limite de saída'],
    ['adaptive', 'corte', 2, 'limite de saída'],
  ] as const) {
    mode = caseName;
    const before = n;
    await openReview(page, strategy);
    await submit(page);
    await expect(page.locator('.chat-status')).toContainText(err);
    expect(n - before).toBe(delta);
    await expect(ask(page)).toHaveValue('Crie uma apresentação sobre cores.');
    await expect(page.locator('.chat-reply .artifact-tile')).toHaveCount(1);
  }
});
test('acesso revogado no catálogo, antes da resposta ou entre tentativas não deixa enviar nem guardar uma obra indevida', async ({
  page,
}) => {
  await setupTeacher(page);
  let phase = '',
    posts = 0,
    catalogues = 0;
  await page.route(origin + '/models', async (r) => {
    catalogues++;
    if (phase === 'catálogo') await role(page, 'papel', 'estudante');
    return r.fallback();
  });
  await page.route(origin + '/chat/completions', async (r) => {
    posts++;
    await role(page, 'papel', 'estudante');
    return r.fulfill({
      json: phase === 'corte' ? reply('length', null) : reply('stop', JSON.stringify(art)),
    });
  });
  for (const point of ['catálogo', 'resposta pronta', 'corte', 'mesmo identificador']) {
    if (phase) {
      await role(page, 'papel', 'docente');
      await page.reload();
    }
    phase = point;
    const before = posts,
      cataloguesBefore = catalogues;
    await openReview(page);
    if (point === 'mesmo identificador') {
      // Simulate a change of role in the directory, independent of a new login.
      const { me } = await (await page.request.get(src + '/sessao')).json();
      await page.route('**' + src + '/sessao', (r) =>
        r.fulfill({ json: { me: { ...me, role: 'estudante' } } }),
      );
      await page.route('**' + src + '/assistente/criacao', (r) =>
        r.fulfill({ status: 403, json: { error: 'Acesso docente revogado.' } }),
      );
    }
    await submit(page);
    await expect(
      page.getByRole('heading', { name: 'Criar por mim é exclusivo de professores.' }),
    ).toBeVisible();
    expect(catalogues - cataloguesBefore).toBe(point === 'mesmo identificador' ? 0 : 1);
    expect(posts - before).toBe(['corte', 'resposta pronta'].includes(point) ? 1 : 0);
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(
      'Crie uma apresentação sobre cores.',
    );
  }
});

test('conversa do aluno: corte não vira resposta; tentativa curta só ocorre por clique, sem confirmar nem reaproveitar dados do primeiro pedido', async ({
  page,
}) => {
  await role(page, 'demo', 'estudante');
  const sent: { max_tokens: number; messages: { content: string }[] }[] = [];
  await page.route(origin + '/models', (r) =>
    r.fulfill({
      json: {
        data: [
          {
            id: 'autor',
            owned_by: 'aihorde',
            context_length: 16000,
            top_provider: { max_completion_tokens: 2048 },
            x_horde: { workers: 1 },
            supported_parameters: ['reasoning_effort'],
          },
        ],
      },
    }),
  );
  await page.route(origin + '/chat/completions', (r) => {
    sent.push(r.request().postDataJSON());
    return r.fulfill({
      json: [
        reply('stop', 'Que cores você vê no prisma?'),
        reply('length', 'Trecho inacabado do histórico.'),
        reply('stop', 'Observe a borda clara e compare os três valores.'),
      ][sent.length - 1],
    });
  });
  await page.goto('/#/assistente');
  await ask(page).fill('Quero investigar a luz.');
  await ask(page).press('Enter');
  await expect(page.locator('.chat-reply')).toContainText('Que cores você vê no prisma?');
  await ask(page).fill('Como comparar as cores?');
  const context = () => selectTool(page, 'Contexto da mensagem');
  await context();
  const school = page.getByLabel(/Incluir meu histórico escolar/);
  await school.check();
  await page.keyboard.press('Escape');
  await ask(page).press('Enter');
  const retry = page.getByRole('button', { name: 'Tentar resposta curta' });
  await expect(retry).toBeVisible();
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  await expect(ask(page)).toHaveValue('Como comparar as cores?');
  expect(sent[1].messages[0].content).toContain('historico_escolar');
  expect(sent[1].messages).toHaveLength(4);
  await context();
  await expect(school).not.toBeChecked();
  await expect(page.getByLabel(/Incluir mensagens recentes/)).not.toBeChecked();
  await page.getByText('Ver a base da tentativa curta').click();
  const compact = JSON.parse((await page.locator('dialog details[open] pre').textContent())!);
  await page.keyboard.press('Escape');
  expect(sent).toHaveLength(2);
  await retry.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.chat-reply').last()).toContainText('Observe a borda clara');
  expect(sent[2].messages).toEqual(compact);
  expect(sent[2].messages).toHaveLength(2);
  expect(sent.map((b) => b.max_tokens)).toEqual([512, 2048, 256]);
  expect(sent[2].messages[0].content).toContain('45 palavras');
  expect(JSON.stringify(sent[2])).not.toMatch(
    /historico_escolar|Trecho inacabado|Que cores você vê/,
  );
});
