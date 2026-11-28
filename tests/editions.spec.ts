import { test, expect, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { plan } from '../shared/colecao/anuais/plano.mjs';
import catalog from '../shared/colecao/catalogo.json' with { type: 'json' };
import volumes from '../shared/colecao/volumes.json' with { type: 'json' };
const goto = async (p: Page, id: string) => {
  await p.goto('/#/livros/' + id);
};
async function choose(p: Page, id: string) {
  await p.goto('/#/livros');
  await p.getByLabel('Qual é o seu ano?').selectOption(id);
  await p.getByRole('button', { name: 'Estudar neste ano' }).click();
  await expect(p.locator('.volume-room h1')).toHaveText(catalog.find((b) => b.id === id)!.title);
}
async function post(p: Page, to: string, data = {}) {
  const r = await p.request.post('/api/escola' + to, { data, headers: { 'X-Prisma-Escola': '1' } });
  expect(r.status()).toBe(200);
  return r.json();
}

test('da mesa ao catálogo: 17 livros com sumários, PDF real, projetos distintos e filtro de etapa com retorno', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Escolha o livro do seu ano/ }).click();
  await expect(page.locator('.edition-card')).toHaveCount(17);
  const bundle = await request.get(
    (await page.getByRole('link', { name: 'Baixar os 17 livros (ZIP)' }).getAttribute('href'))!,
  );
  expect(bundle.headers()['content-type']).toBe('application/zip');
  const zipped = unzipSync(await bundle.body());
  expect(Object.keys(zipped).filter((f) => f.endsWith('.pdf'))).toHaveLength(17);
  await page
    .getByRole('navigation', { name: 'Etapas dos livros' })
    .getByRole('link', { name: 'Ensino Médio' })
    .click();
  await expect(page.locator('.edition-card')).toHaveCount(3);
  await page.locator('.edition-card').last().click();
  await expect(page.locator('.volume-copy h1')).toHaveText('Um céu de dados');
  await page.goBack();
  await expect(page.locator('.edition-card')).toHaveCount(3);
  for (const e of catalog) {
    await goto(page, e.id);
    await expect(page.locator('.annual-index li a')).toHaveCount(plan(e.id).count);
    await expect(page.locator('.annual-spec')).toContainText(`${plan(e.id).total} páginas`);
    await expect(page.locator('.legacy-sections li a')).toHaveCount(4);
    await expect(page.locator('.index-project')).toContainText(
      volumes[e.id as keyof typeof volumes].project.title,
    );
    const r = await request.get(
      (await page.getByRole('link', { name: 'Baixar livro em PDF' }).getAttribute('href'))!,
    );
    expect(r.headers()['content-type']).toBe('application/pdf');
    expect((await r.body()).subarray(0, 4).toString()).toBe('%PDF');
  }
  await page.getByRole('button', { name: 'Examinar imagem inteira' }).click();
  const dialog = page.getByRole('dialog', { name: 'Prancha da coleção' });
  await expect(dialog.getByRole('img')).toHaveAttribute('alt', /pontos luminosos/);
  await expect(dialog.getByRole('link', { name: 'CC BY 4.0' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await goto(page, 'ano-9/brincar');
  await expect(page.getByRole('heading', { name: /Página não encontrada/ })).toBeVisible();
});

test('ano muda a mesa, não limita consultas; capítulos, registro e projeto voltam após recarregar e não passam para outra identidade', async ({
  page,
}) => {
  await choose(page, 'serie-3');
  await page.getByRole('link', { name: 'Investigar o caso' }).click();
  await expect(page.locator('.folio-counter')).toHaveText('Página 1 de 600');
  await page.getByLabel('Ir à página').fill('589');
  await page.getByRole('button', { name: 'Ir', exact: true }).click();
  await expect(page.locator('.folio-counter')).toHaveText('Página 589 de 600');
  await page.getByText('Meu caderno desta página', { exact: true }).click();
  await page.getByLabel('Minha justificativa').fill('Hipótese local do visitante.');
  await page.getByRole('button', { name: 'Guardar registro' }).click();
  await page.getByRole('button', { name: 'Marcar capítulo como concluído' }).click();
  await page.goto('/#/inicio');
  await expect(page.locator('.ed-home h1')).toHaveText('Um céu de dados');
  await expect(page.getByRole('link', { name: 'Continuar leitura' })).toHaveAttribute(
    'href',
    '#/livros/serie-3/pagina/589',
  );
  await expect(page.getByRole('link', { name: 'Brincar agora' })).toHaveCount(0);
  await goto(page, 'serie-3/projeto');
  await page.getByLabel('Meu registro de projeto').fill('Piloto com campos comparáveis.');
  await page.getByRole('button', { name: 'Guardar registro' }).click();
  await page.getByRole('button', { name: 'Registrar projeto realizado' }).click();
  await page.reload();
  await expect(page.getByLabel('Meu registro de projeto')).toHaveValue(
    'Piloto com campos comparáveis.',
  );
  await expect(
    page.getByRole('button', { name: 'Projeto registrado · desmarcar' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await goto(page, 'nivel-1');
  await page.goto('/#/inicio');
  await expect(page.locator('.ed-home h1')).toHaveText('Um céu de dados');
  await post(page, '/demo', { role: 'estudante' });
  await page.reload();
  await expect(page.locator('.ed-home h1')).toHaveText('A cidade de toda a água');
  await goto(page, 'serie-3/pagina/589');
  await page.getByText('Meu caderno desta página', { exact: true }).click();
  await expect(page.getByLabel('Minha justificativa')).toHaveValue('');
  await expect(page.locator('.annual-progress')).toContainText('0 de 25');
  await post(page, '/sair');
  await page.reload();
  await page.getByText('Meu caderno desta página', { exact: true }).click();
  await expect(page.getByLabel('Minha justificativa')).toHaveValue('Hipótese local do visitante.');
  await expect(page.locator('.annual-progress')).toContainText('1 de 25');
});

test('nível 1: boas-vindas reais, pareamento sem leitura, tentativa sem penalidade, três rodadas e retorno ao portal completo', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 790 });
  await choose(page, 'nivel-1');
  await page.goto('/#/inicio');
  await expect(page.locator('.ed-home h1')).toHaveText('Cadê o pato?');
  await expect(page.locator('audio')).toHaveJSProperty('paused', true);
  await page.getByRole('button', { name: 'Ouvir boas-vindas' }).click();
  await expect
    .poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => a.currentTime))
    .toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Pausar voz' }).click();
  await page.getByRole('link', { name: 'Brincar agora' }).click();
  await expect(page.locator('audio').first()).toHaveAttribute('src', '/vozes/parear.mp3');
  for (const [i, target] of ['flor', 'folha', 'lua'].entries()) {
    if (!i) {
      await page.getByRole('button', { name: 'Escolher folha' }).click();
      await expect(page.locator('.game-feedback')).toContainText('outra vez');
      await expect(page.getByRole('button', { name: 'Próxima pista' })).toHaveCount(0);
    }
    await page.getByRole('button', { name: 'Escolher ' + target }).press('Enter');
    await expect(page.locator('.game-feedback')).toContainText('encontrou');
    await page
      .getByRole('button', { name: i === 2 ? 'Encerrar a brincadeira' : 'Próxima pista' })
      .click();
  }
  await expect(page.getByRole('heading', { name: 'Fim desta brincadeira!' })).toBeVisible();
  await page.getByRole('button', { name: 'Jogar de novo' }).click();
  await expect(page.locator('.game-title')).toContainText('1 DE 3');
  await page.goto('/#/inicio');
  await page.locator('.ed-topline').getByRole('link', { name: 'Portal completo' }).click();
  await expect(page.locator('.desk-heading h1')).toHaveText('Mesa de estudos.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('contagem marca cada objeto, padrões exigem o próximo símbolo e eco permite repetir a ordem sem tempo limite', async ({
  page,
}) => {
  await goto(page, 'nivel-5/brincar');
  const group = page.getByRole('group', { name: 'Figuras para marcar' }),
    buttons = group.getByRole('button');
  await expect(buttons).toHaveCount(2);
  for (const btn of await buttons.all()) await btn.click();
  await expect(group).toContainText('2 marcada(s)');
  await buttons.first().click();
  await expect(group).toContainText('1 marcada(s)');
  await buttons.first().click();
  await page.getByRole('button', { name: 'Escolher número 2' }).click();
  await expect(page.locator('.game-feedback')).toContainText('encontrou');
  await page.getByRole('button', { name: 'Trilha de formas' }).click();
  await expect(page.getByRole('img', { name: /Sequência:/ })).toHaveAttribute(
    'aria-label',
    /flor, folha, lua, flor, folha, lua/,
  );
  await page.getByRole('button', { name: 'Escolher flor' }).click();
  await expect(page.locator('.game-feedback')).toContainText('encontrou');
  await goto(page, 'nivel-2/brincar');
  await page.getByRole('button', { name: 'Ouvir a sequência' }).click();
  await expect(page.locator('.is-lit')).toHaveCount(1);
  await page.getByRole('button', { name: 'Escolher folha' }).click();
  await page.getByRole('button', { name: 'Escolher lua' }).click();
  await expect(page.locator('.game-feedback')).toContainText('encontrou');
});

test('doze bancadas calculam a previsão no ano correto e distinguem leitura de resultado de nota escolar', async ({
  page,
}) => {
  const expected = ['3', '3', '7', '100', '50', '8', '20', '0,20', '2', '0', '150', '75'];
  for (const [i, e] of catalog.slice(5).entries()) {
    await goto(page, e.id + '/bancada');
    await page.getByRole('textbox', { name: /Minha previsão/ }).fill(expected[i]);
    await page.getByRole('button', { name: 'Conferir previsão' }).click();
    await expect(page.locator('.bench-reason [role=status]')).toContainText('previsão confere');
    await expect(page.locator('.bench-result h3')).toContainText('conclusão');
  }
  await page.getByRole('slider').press('ArrowRight');
  await expect(page.locator('.bench-result')).toHaveCount(0);
  await page.getByRole('textbox').fill('errado');
  await page.getByRole('button', { name: 'Conferir previsão' }).click();
  await expect(page.locator('.bench-reason [role=status]')).toContainText('Digite um número');
  await page.getByRole('button', { name: 'Explorar o modelo sem responder' }).click();
  await expect(page.locator('.bench-result h2')).toContainText('66,7');
});

test('pacote optativo: capítulos, PDF, imagem e voz funcionam sem rede, com faixa de bytes e sem dados escolares', async ({
  page,
  context,
}) => {
  await page.goto('/#/livros');
  await page.getByRole('button', { name: 'Personalizar meu perfil local' }).click();
  await page.getByRole('button', { name: 'Guardar material sem internet' }).click();
  await expect(page.getByRole('button', { name: 'Remover pacote de estudo' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await goto(page, 'nivel-2/brincar');
  await page.reload();
  await page.getByRole('button', { name: 'Ouvir como brincar' }).click();
  await expect
    .poll(() =>
      page
        .locator('audio')
        .first()
        .evaluate((a: HTMLAudioElement) => a.currentTime),
    )
    .toBeGreaterThan(0);
  const proof = await page.evaluate(async () => {
    const r = await fetch('/vozes/ritmo.mp3', { headers: { Range: 'bytes=2-5' } });
    const pdf = await fetch('/livros/nivel-2.pdf', { headers: { Range: 'bytes=0-3' } });
    const cache = await caches.open(
      (await caches.keys()).find((k) => k.startsWith('prisma-estudo-publico-'))!,
    );
    const paths = (await cache.keys()).map((x) => new URL(x.url).pathname);
    return [
      r.status,
      r.headers.get('content-type'),
      (await r.arrayBuffer()).byteLength,
      pdf.status,
      await pdf.text(),
      paths.filter((p) => p.startsWith('/leitura/')).length,
      paths.filter((p) => p.startsWith('/livros/')).length,
      paths.some((p) => p.startsWith('/api/')),
    ];
  });
  expect(proof).toEqual([206, 'audio/mpeg', 4, 206, '%PDF', 17, 17, false]);
  await goto(page, 'ano-7/pagina/500');
  await page.reload();
  await expect(page.locator('.folio-counter')).toHaveText('Página 500 de 500');
  await expect(page.locator('.folio-project h2')).toHaveText(volumes['ano-7'].project.title);
  await goto(page, 'ano-6/2');
  await expect(page.locator('.plate-lab img')).toBeVisible();
  await expect
    .poll(() => page.locator('.plate-lab img').evaluate((im: HTMLImageElement) => im.naturalWidth))
    .toBeGreaterThanOrEqual(960);
});

test('armazenamento bloqueado: o ano e o progresso sobrevivem à navegação só na sessão; registros corrompidos não travam o leitor', async ({
  page,
}) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem(
        'prisma:expedicoes:v1:visitante',
        '{"year":"xxx","marks":{"ano-1":{"done":[-1,999],"notes":null}}}',
      );
    } catch {}
    Storage.prototype.setItem = () => {
      throw new Error('indisponível');
    };
  });
  await choose(page, 'ano-1');
  await expect(page.locator('.edition-colophon')).toContainText('só nesta sessão');
  await goto(page, 'ano-1/pagina/88');
  await page.getByRole('button', { name: 'Marcar capítulo como concluído' }).click();
  await page.goto('/#/inicio');
  await expect(page.locator('.ed-home h1')).toHaveText('A rua dos nomes');
  await expect(page.locator('.annual-progress')).toContainText('1 de 25');
});

test('secretaria altera ano de turma existente; aluno abre a mesa correspondente e pode sobrepor ou voltar a seguir a matrícula', async ({
  page,
}) => {
  await post(page, '/demo');
  await post(page, '/papel', { role: 'coordenacao' });
  await page.goto('/#/escola/secretaria');
  await page.getByText('5º ano · Ipê', { exact: true }).first().click();
  await page.getByLabel('Ano da coleção · 5º ano · Ipê').selectOption('ano-3');
  await expect
    .poll(
      async () =>
        (await (await page.request.get('/api/escola')).json()).classes.find(
          (c: { name: string }) => c.name === '5º ano · Ipê',
        ).year,
    )
    .toBe('ano-3');
  await post(page, '/papel', { role: 'estudante' });
  await page.goto('/#/inicio');
  await page.reload();
  await expect(page.locator('.ed-home h1')).toHaveText('O museu das sombras');
  await choose(page, 'nivel-1');
  await page.goto('/#/inicio');
  await expect(page.locator('.ed-home h1')).toHaveText('Cadê o pato?');
  await page.getByRole('link', { name: 'Trocar de ano' }).click();
  await page.getByRole('button', { name: /Seguir o ano da turma/ }).click();
  await expect(page.locator('.ed-home h1')).toHaveText('O museu das sombras');
});

test('índice disciplinar, travessia de 100 a 101, salto validado e última página em tela estreita', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await goto(page, 'ano-6');
  const maths = page
    .locator('.subject-index')
    .filter({ has: page.locator('summary', { hasText: 'Matemática' }) });
  await maths.locator('summary').click();
  await expect(maths.locator('li')).toHaveCount(5);
  await maths.getByRole('link').first().click();
  await expect(page.locator('.folio-paper h1')).toHaveText('Duas fileiras que fecham');
  await expect(page.locator('.folio-counter')).toHaveText('Página 101 de 500');
  await page.getByRole('link', { name: 'Página anterior' }).click();
  await expect(page.locator('.folio-head')).toContainText('Português / CAPÍTULO 05');
  await expect(page.locator('.folio-counter')).toContainText('100 de 500');
  await expect(page.locator('.folio-paper h1')).toHaveText('Recomendar com uma razão');
  await expect(page.locator('.folio-kind')).toHaveText('Desafio de síntese');
  await page.getByRole('link', { name: 'Próxima página' }).click();
  await expect(page.locator('.folio-head')).toContainText('Matemática / CAPÍTULO 01');
  for (const v of ['0', '501', '1.5', 'abc']) {
    await page.getByLabel('Ir à página').fill(v);
    await page.getByRole('button', { name: 'Ir', exact: true }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Escolha uma página de 1 a 500' }),
    ).toBeVisible();
    await expect(page).toHaveURL(/pagina\/101$/);
  }
  await page.getByLabel('Ir à página').fill('500');
  await page.getByRole('button', { name: 'Ir', exact: true }).click();
  await expect(page.locator('.folio-head')).toContainText('Geografia / CAPÍTULO 05');
  await expect(page.getByRole('link', { name: 'Próxima página' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Ver esta página no PDF' })).toHaveAttribute(
    'href',
    '/livros/ano-6.pdf#page=500',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await goto(page, 'ano-6');
  await expect(page.getByRole('link', { name: 'Continuar leitura' })).toHaveAttribute(
    'href',
    '#/livros/ano-6/pagina/500',
  );
  await goto(page, 'ano-6/pagina/123');
  await expect(page.locator('.folio-diagram img')).toHaveAttribute(
    'alt',
    /Faixa de .+ partes iguais/,
  );
  await expect
    .poll(() =>
      page.locator('.folio-diagram img').evaluate((im: HTMLImageElement) => im.naturalWidth),
    )
    .toBeGreaterThan(0);
  for (const dest of [
    'ano-6/pagina/501',
    'ano-6/pagina/0',
    'ano-6/pagina/1/excesso',
    'nivel-1/pagina/17',
  ]) {
    await goto(page, dest);
    await expect(page.getByRole('heading', { name: /Página não encontrada/ })).toBeVisible();
  }
});
test('migração aditiva: notas e conclusão das oficinas não viram páginas da edição nova', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(() =>
    localStorage.setItem(
      'prisma:expedicoes:v1:visitante',
      JSON.stringify({
        year: 'ano-8',
        marks: {
          'ano-8': {
            last: 2,
            done: [1, 2],
            project: true,
            notes: { '2': 'Nota da primeira edição' },
          },
        },
      }),
    ),
  );
  await page.reload();
  await goto(page, 'ano-8');
  await expect(page.locator('.annual-progress')).toContainText('0 de 25');
  await expect(page.getByRole('link', { name: 'Abrir investigação' })).toHaveAttribute(
    'href',
    '#/livros/ano-8/pagina/1',
  );
  await page.locator('.legacy-sections summary').click();
  await expect(page.locator('.legacy-sections .ed-progress')).toContainText('2 de 4');
  await expect(page.getByRole('link', { name: 'Retomar caderno complementar' })).toHaveAttribute(
    'href',
    '#/livros/ano-8/3',
  );
  await goto(page, 'ano-8/2');
  await expect(page.getByLabel('Meu registro')).toHaveValue('Nota da primeira edição');
});
test('leitura ilustrada com um adulto e recuperação de erro ao carregar outro volume', async ({
  page,
}) => {
  await goto(page, 'nivel-1/pagina/1');
  await expect(page.locator('.folio-signs img')).toHaveAttribute('alt', /pato/);
  await expect(page.locator('.folio-paper')).toContainText('Brinquem juntos');
  await expect(page.locator('.folio-paper textarea')).toHaveCount(0);
  await page.route('**/leitura/ano-6.json', (r) => r.abort());
  await goto(page, 'ano-6/pagina/201');
  await expect(
    page.getByRole('heading', { name: 'Não foi possível abrir esta página.' }),
  ).toBeVisible();
  await page.unroute('**/leitura/ano-6.json');
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.locator('.folio-head')).toContainText('Ciências / CAPÍTULO 01');
  await expect(page.locator('.folio-paper h1')).toHaveText('Mistura com endereço');
});
