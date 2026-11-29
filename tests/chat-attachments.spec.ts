import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { selectTool, tools } from './fixtures/chat-tools';
import { workbookFixture } from './fixtures/local-workbook';
import type { AIMessage } from '../src/assistant/provider';
const key = 'sistema-prisma:assistente:v1:estudo-livre:conversas',
  model = 'leitura-simulada',
  api = 'https://oai.aihorde.net/v1/';
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true }),
  box = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const editor = (p: Page) => p.getByLabel('Trecho a anexar', { exact: true }),
  apply = (p: Page) => btn(p, 'Anexar à próxima mensagem');
async function open(p: Page) {
  await selectTool(p, 'Analisar um arquivo');
  return p.getByRole('dialog', { name: 'Anexar arquivo', exact: true });
}
const load = (p: Page, name: string, bytes: string | Uint8Array) =>
  p
    .getByRole('dialog')
    .locator('input[type=file]')
    .setInputFiles({
      name,
      mimeType: 'application/octet-stream',
      buffer: typeof bytes === 'string' ? Buffer.from(bytes) : Buffer.from(bytes),
    });
async function net(p: Page, reply?: (n: number) => { content: string; finish?: string }) {
  const posts: { messages: AIMessage[]; tools?: unknown; response_format?: unknown }[] = [],
    destinations: string[] = [],
    other: string[] = [];
  await p.context().route('**/*', (r) => {
    const req = r.request(),
      url = new URL(req.url());
    if (!/^https?:$/.test(url.protocol)) return r.continue();
    if (url.hostname === '127.0.0.1' && req.method() === 'GET') return r.continue();
    destinations.push(url.href);
    if (url.href === api + 'models')
      return r.fulfill({
        json: {
          data: [
            {
              id: model,
              owned_by: 'aihorde',
              context_length: 16384,
              top_provider: { max_completion_tokens: 4096 },
              x_horde: { workers: 1 },
              supported_parameters: [],
            },
          ],
        },
      });
    if (url.href === api + 'chat/completions') {
      posts.push(req.postDataJSON());
      const v = reply?.(posts.length) ?? {
        content: 'O total pode ser conferido somando as parcelas.',
      };
      return r.fulfill({
        json: {
          model,
          choices: [
            {
              finish_reason: v.finish || 'stop',
              message: { role: 'assistant', content: v.content },
            },
          ],
        },
      });
    }
    other.push(url.href);
    return r.abort();
  });
  return { posts, destinations, other };
}
async function attachText(p: Page) {
  await open(p);
  await load(p, 'nome-local.txt', 'Só a parte PINGO-51 está autorizada.');
  await btn(p, 'Usar trecho visível').click();
  await apply(p).click();
}

test('PDF real de duas páginas: abrir, trocar página e revisar não enviam; só o trecho editado chega a uma pergunta', async ({
  page,
}) => {
  const { posts, destinations, other } = await net(page, () => ({
    content: 'O trecho RESP-MEDIDA-42 registra uma medição.',
  }));
  await page.goto('/#/assistente');
  const ask = 'O que foi medido?',
    quote = 'Parcela revisada: 42 mm.',
    filename = 'nome-reservado-do-livro.pdf';
  await box(page).fill(ask);
  const doc = await PDFDocument.create();
  doc.addPage().drawText('NAO-ESCOLHIDA: mesa 15.');
  doc.addPage().drawText('CONFIDENCIAL: 42 mm; amostra 9.');
  await open(page);
  await load(page, filename, await doc.save());
  await expect(page.getByLabel('Trecho do documento').locator('option')).toHaveCount(2);
  await page.getByLabel('Trecho do documento').selectOption('1');
  await expect(apply(page)).toBeDisabled();
  await btn(page, 'Usar trecho visível').click();
  await expect(editor(page)).toHaveValue(/CONFIDENCIAL/);
  await editor(page).fill(quote);
  await apply(page).click();
  await expect(box(page)).toBeFocused();
  await expect((await tools(page)).getByRole('button', { name: /Pesquisa na web/ })).toBeDisabled();
  await selectTool(page, /Contexto da mensagem/);
  await page.getByText('Ver as mensagens de base', { exact: true }).click();
  const preview = await page.getByRole('region', { name: 'Mensagens do envio à IA' }).innerText();
  expect(JSON.parse(JSON.parse(preview).at(-1).content)).toEqual({
    pergunta: ask,
    trecho_anexado: quote,
  });
  expect(preview).not.toMatch(/nome-reservado|NAO-ESCOLHIDA|CONFIDENCIAL/);
  await btn(page, 'Voltar à mensagem').click();
  expect(destinations).toEqual([]);
  await box(page).press('Enter');
  await expect(page.locator('.chat-reply')).toContainText('RESP-MEDIDA-42');
  expect(posts).toHaveLength(1);
  expect(JSON.parse(posts[0].messages.at(-1)!.content)).toEqual({
    pergunta: ask,
    trecho_anexado: quote,
  });
  expect(JSON.stringify(posts)).not.toMatch(/nome-reservado|NAO-ESCOLHIDA|CONFIDENCIAL/);
  expect(posts[0].tools || posts[0].response_format).toBeFalsy();
  const raw = await page.evaluate((k) => sessionStorage.getItem(k)!, key);
  expect(raw).not.toMatch(/nome-reservado|NAO-ESCOLHIDA|CONFIDENCIAL|Parcela revisada/);
  expect(JSON.parse(raw)[0].turns[0].fromFile).toBe(true);
  await page.reload();
  await expect(page.locator('.attachment-draft')).toHaveCount(0);
  await box(page).fill('Como fazer outra medição?');
  await box(page).press('Enter');
  await expect(page.locator('.chat-reply')).toHaveCount(2);
  expect(posts[1].messages).toHaveLength(2);
  expect(JSON.stringify(posts[1])).not.toMatch(/RESP-MEDIDA|revisada|trecho_anexado/);
  expect(other).toEqual([]);
});

test('ativar Estudo mantém a troca aberta, o rascunho e o anexo para um único envio', async ({
  page,
}) => {
  const { posts, destinations, other } = await net(page);
  await page.goto('/#/assistente');
  await box(page).fill('Como posso fazer uma medição?');
  await box(page).press('Enter');
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  const threadId = await page.evaluate((k) => JSON.parse(sessionStorage.getItem(k)!)[0].id, key);
  const ask = 'Como verifico o valor deste trecho?';
  await box(page).fill(ask);
  await attachText(page);
  const before = destinations.length;
  for (const label of ['Estudo', 'Chat', 'Estudo']) {
    await btn(page, label).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(box(page)).toHaveValue(ask);
    await expect(page.locator('.attachment-draft')).toContainText('nome-local.txt');
  }
  expect(destinations).toHaveLength(before);
  expect(posts).toHaveLength(1);
  await box(page).press('Enter');
  await expect(page.locator('.chat-reply')).toHaveCount(2);
  expect(posts).toHaveLength(2);
  expect(JSON.parse(posts[1].messages.at(-1)!.content)).toEqual({
    pergunta: ask,
    trecho_anexado: 'Só a parte PINGO-51 está autorizada.',
  });
  expect(posts[1].messages[0].content).toContain('"apoio":');
  expect(JSON.stringify(posts[1])).not.toMatch(/nome-local|historico_escolar|estudo_no_aparelho/);
  const threads = await page.evaluate((k) => JSON.parse(sessionStorage.getItem(k)!), key);
  expect(threads).toHaveLength(1);
  expect(threads[0]).toMatchObject({
    id: threadId,
    turns: [{ kind: 'livre' }, { kind: 'estudo', ask, fromFile: true }],
  });
  await page.reload();
  await expect(btn(page, 'Estudo')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.chat-reply')).toHaveCount(2);
  await expect(page.locator('.attachment-draft')).toHaveCount(0);
  expect(posts).toHaveLength(2);
  await btn(page, 'Chat').click();
  await box(page).fill('Como funciona um relógio?');
  await box(page).press('Enter');
  await expect(page.locator('.chat-reply')).toHaveCount(3);
  expect(posts).toHaveLength(3);
  expect(JSON.stringify(posts[2].messages)).not.toMatch(/PINGO-51|nome-local/);
  expect(posts[2].messages[0].content).not.toContain('"apoio":');
  expect(other).toEqual([]);
});

test('XLSX no celular: navegar em abas e linhas, mudar decimal, ler a distribuição e anexar apenas estatísticas', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.emulateMedia({ colorScheme: 'dark' });
  const { destinations } = await net(page);
  await page.goto('/#/assistente');
  const panel = await open(page);
  await load(page, 'caderno.xlsx', workbookFixture());
  const tab = page.getByLabel('Aba da planilha');
  await expect(tab.locator('option')).toHaveText(['Chuva', 'Contagem']);
  await expect(page.getByLabel('Separador decimal')).toHaveValue('point');
  await expect(panel.locator('.sheet-metrics dd')).toHaveText(['24,5', '3,5', '3,5', '0,5', '6,5']);
  await panel.getByText('Distribuição dos valores', { exact: true }).click();
  await expect(panel.locator('.sheet-chart li')).toHaveCount(5);
  await btn(page, 'Próximas linhas').click();
  await expect(panel.getByRole('cell', { name: 'Ponto 7' })).toBeVisible();
  await btn(page, 'Usar estas linhas').click();
  await expect(editor(page)).toHaveValue(/Ponto 7;6.5/);
  await page.getByLabel('Separador decimal').selectOption('comma');
  await expect(panel).toContainText('Nenhum número reconhecido');
  await tab.selectOption('1');
  await expect(panel.getByRole('cell', { name: '[Fórmula sem valor salvo]' })).toBeVisible();
  await btn(page, 'Usar resumo da coluna').click();
  const value = await editor(page).inputValue();
  expect(value).toContain('Soma: 5');
  expect(value).not.toMatch(/Ponto 7|Fórmula|caderno|Rascunho oculto/);
  expect(await panel.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  await apply(page).click();
  await expect(page.locator('.attachment-draft')).toContainText('caderno.xlsx');
  await expect(box(page)).toBeFocused();
  await page.getByRole('button', { name: /^Remover arquivo:/ }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(destinations).toEqual([]);
});

test('falhas de arquivo, cancelamento, limite editável e substituição preservam o rascunho; nova conversa descarta o anexo', async ({
  page,
}) => {
  const { destinations } = await net(page);
  await page.goto('/#/assistente');
  await box(page).fill('Uma pergunta em rascunho.');
  let panel = await open(page);
  await load(page, 'antigo.xls', 'dados');
  await expect(panel.getByRole('status')).toContainText('Formato não aceito');
  await load(page, 'arquivo.txt', new Uint8Array(513 * 1024));
  await expect(panel.getByRole('status')).toContainText('ultrapassa');
  await load(page, 'quebrado.csv', 'A;B\n1;2;3');
  await expect(panel.getByRole('status')).toContainText('quantidades diferentes');
  await load(
    page,
    'sem-texto.pdf',
    await (async () => {
      const d = await PDFDocument.create();
      d.addPage();
      return d.save();
    })(),
  );
  await expect(panel.getByRole('status')).toContainText('OCR');
  await load(page, 'nota.md', '# Medição\nCom régua.');
  await btn(page, 'Usar trecho visível').click();
  await editor(page).fill('p'.repeat(3001));
  await expect(apply(page)).toBeDisabled();
  await editor(page).fill('Medição com régua.');
  await apply(page).click();
  await page.getByRole('button', { name: 'Revisar trecho: nota.md' }).click();
  panel = page.getByRole('dialog');
  await expect(editor(page)).toHaveValue('Medição com régua.');
  await load(page, 'outro.txt', 'Material substituto.');
  await btn(page, 'Usar trecho visível').click();
  await btn(page, 'Cancelar').click();
  await expect(page.locator('.attachment-draft')).toContainText('nota.md');
  await expect(box(page)).toHaveValue('Uma pergunta em rascunho.');
  await btn(page, 'Nova conversa').click();
  await expect(page.locator('.attachment-draft')).toHaveCount(0);
  expect(destinations).toEqual([]);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), key)).toBeNull();
});

test('tentar novamente após resposta cortada não repete o arquivo; a operação é explícita', async ({
  page,
}) => {
  const { posts, other } = await net(page, (n) =>
    n === 1
      ? { content: 'Fragmento recusado.', finish: 'length' }
      : { content: 'Resposta curta e completa.' },
  );
  await page.goto('/#/assistente');
  await attachText(page);
  await box(page).fill('Qual é a medida?');
  await box(page).press('Enter');
  await expect(page.locator('.chat-status')).toContainText('anexe-o novamente');
  await expect(box(page)).toHaveValue('Qual é a medida?');
  await expect(page.locator('.attachment-draft')).toHaveCount(0);
  await expect(page.locator('.chat-exchange')).toHaveCount(0);
  expect(posts).toHaveLength(1);
  await btn(page, 'Tentar resposta curta').click();
  await expect(page.locator('.chat-reply')).toContainText('Resposta curta');
  expect(posts).toHaveLength(2);
  expect(JSON.stringify(posts[0])).toContain('PINGO-51');
  expect(JSON.stringify(posts[1])).not.toMatch(/PINGO-51|Fragmento recusado|nome-local/);
  expect(other).toEqual([]);
});

test('fechar durante a leitura não cria anexo tardio nem reaproveita bytes quando outro arquivo é escolhido', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = Blob.prototype.arrayBuffer;
    Blob.prototype.arrayBuffer = async function () {
      if (this instanceof File && this.name === 'lento.txt')
        await new Promise<void>((res) =>
          window.addEventListener('liberar-leitura', () => res(), { once: true }),
        );
      return original.call(this);
    };
  });
  const { destinations } = await net(page);
  await page.goto('/#/assistente');
  await open(page);
  await load(page, 'lento.txt', 'Leitura atrasada.');
  await expect(page.getByRole('dialog').getByRole('status')).toContainText('Lendo');
  await page.keyboard.press('Escape');
  await open(page);
  await load(page, 'rapido.txt', 'Segunda leitura.');
  await page.evaluate(() => window.dispatchEvent(new Event('liberar-leitura')));
  await btn(page, 'Usar trecho visível').click();
  await expect(editor(page)).toHaveValue('Segunda leitura.');
  await btn(page, 'Cancelar').click();
  await expect(page.locator('.attachment-draft')).toHaveCount(0);
  expect(destinations).toEqual([]);
});

test('com o pacote público instalado, reler PDF, analisar a tabela e descartar o trecho também funcionam offline', async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await page.goto('/#/inicio');
  await btn(page, 'Personalizar meu perfil local').click();
  await btn(page, 'Guardar material sem internet').click();
  await btn(page, 'Remover pacote de estudo').waitFor({ timeout: 65000 });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.goto('/#/assistente');
  await page.reload();
  await open(page);
  await btn(page, 'Experimentar com uma tabela de exemplo').click();
  await expect(page.locator('.sheet-metrics dd').first()).toHaveText('60');
  await load(
    page,
    'edicao.pdf',
    await (async () => {
      const d = await PDFDocument.create();
      d.addPage().drawText('Leitura sem rede.');
      return d.save();
    })(),
  );
  await btn(page, 'Usar trecho visível').click();
  await expect(editor(page)).toHaveValue('Leitura sem rede.');
  await apply(page).click();
  await page.getByRole('button', { name: /^Remover arquivo:/ }).click();
  const cached = await page.evaluate(async () => {
    const c = await caches.open(
      (await caches.keys()).find((n) => n.startsWith('prisma-estudo-publico-'))!,
    );
    return (await c.keys()).map((r) => new URL(r.url).pathname);
  });
  expect(cached).toContain('/licencas/pdfjs.txt');
  expect(cached).toContain('/licencas/tabelas.txt');
  expect(cached.some((s) => s.includes('pdf.worker'))).toBe(true);
  expect(cached.some((s) => s.includes('edicao.pdf'))).toBe(false);
  expect(await page.evaluate((k) => sessionStorage.getItem(k), key)).toBeNull();
});

test('trocar de perfil com anexo pronto descarta a seleção sem escrever em nenhum histórico', async ({
  page,
}) => {
  const { destinations } = await net(page);
  let me: { id: string; role: string; name: string } | null = null;
  await page.route('**/api/escola/sessao', (r) => r.fulfill({ json: { me } }));
  await page.goto('/#/assistente');
  await attachText(page);
  await box(page).fill('Pergunta do visitante.');
  me = { id: 'outro-perfil-de-ensaio', name: 'Outro perfil', role: 'familia' };
  await page.evaluate(() => window.dispatchEvent(new Event('prisma:conferir-sessao')));
  await expect(box(page)).toHaveValue('');
  await expect(page.locator('.attachment-draft')).toHaveCount(0);
  await open(page);
  await expect(editor(page)).toHaveCount(0);
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage })),
  ).not.toMatch(/PINGO-51|nome-local|Pergunta do visitante/);
  expect(destinations).toEqual([]);
});

test('pedir busca pública com trecho anexado não transmite nada a provedores de busca nem à IA', async ({
  page,
}) => {
  const { destinations } = await net(page);
  await page.goto('/#/assistente');
  await attachText(page);
  await box(page).fill('Pesquise o total de chuva em Angicos.');
  await box(page).press('Enter');
  await expect(page.locator('.chat-status')).toContainText('envie só o tema público');
  await expect(box(page)).toHaveValue('Pesquise o total de chuva em Angicos.');
  expect(destinations).toEqual([]);
});

test('seletor nativo múltiplo: dois cartões, revisão independente, contexto real e envio explícito só dos textos', async ({
  page,
}) => {
  const { posts, destinations, other } = await net(page);
  await page.goto('/#/assistente');
  const choosing = page.waitForEvent('filechooser');
  await selectTool(page, 'Adicionar arquivos');
  const chooser = await choosing;
  expect(chooser.isMultiple()).toBe(true);
  await chooser.setFiles([
    { name: 'reservado-1.txt', mimeType: 'text/plain', buffer: Buffer.from('PRIMEIRO-193') },
    {
      name: 'reservado-2.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from('Remover esta linha.'),
    },
  ]);
  await expect(page.locator('.attachment-draft')).toContainText('Pronto para enviar');
  await page.getByRole('button', { name: 'Revisar trecho: reservado-2.md' }).click();
  await editor(page).fill('SEGUNDO-844');
  await apply(page).click();
  await btn(page, 'Estudo').click();
  await selectTool(page, /Contexto da mensagem/);
  await page.getByText('Ver as mensagens de base', { exact: true }).click();
  const preview = JSON.parse(
    await page.getByRole('region', { name: 'Mensagens do envio à IA' }).innerText(),
  );
  const expected = {
    pergunta: 'Resuma os trechos anexados.',
    trechos_anexados: ['PRIMEIRO-193', 'SEGUNDO-844'],
  };
  expect(JSON.parse(preview.at(-1).content)).toEqual(expected);
  await btn(page, 'Voltar à mensagem').click();
  expect(destinations).toEqual([]);
  await btn(page, 'Enviar mensagem').click();
  await expect(page.locator('.chat-user p')).toHaveText(expected.pergunta);
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  expect(posts).toHaveLength(1);
  expect(JSON.parse(posts[0].messages.at(-1)!.content)).toEqual(expected);
  expect(JSON.stringify(posts[0])).not.toMatch(/reservado-|Remover esta linha/);
  const raw = await page.evaluate((k) => sessionStorage.getItem(k)!, key);
  expect(raw).not.toMatch(/PRIMEIRO-|SEGUNDO-|reservado-|Remover esta linha/);
  await box(page).fill('Explique o que é luz.');
  await box(page).press('Enter');
  await expect(page.locator('.chat-reply')).toHaveCount(2);
  expect(JSON.stringify(posts[1])).not.toMatch(/PRIMEIRO-|SEGUNDO-|trechos_anexados/);
  expect(other).toEqual([]);
});

test('soltar documento longo e colar tabela: escolher o trecho é obrigatório; limite, erro e remoção não enviam nem perdem texto', async ({
  page,
}) => {
  const { posts, other } = await net(page);
  await page.setViewportSize({ width: 320, height: 660 });
  await page.goto('/#/assistente');
  await box(page).fill('Compare estas medidas.');
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(['não enviar '.repeat(350) + 'FIM'], 'grande.txt'));
    const el = document.querySelector('.chat-main')!;
    el.dispatchEvent(
      new DragEvent('dragover', { dataTransfer: data, bubbles: true, cancelable: true }),
    );
  });
  await expect(page.getByText('Solte os arquivos na conversa')).toBeVisible();
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(['não enviar '.repeat(350) + 'FIM'], 'grande.txt'));
    document
      .querySelector('.chat-main')!
      .dispatchEvent(
        new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }),
      );
    const pasted = new DataTransfer();
    pasted.items.add(new File(['Coluna;Valor\nA;28'], 'medidas.csv'));
    document
      .querySelector('#chat-draft')!
      .dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: pasted, bubbles: true, cancelable: true }),
      );
  });
  await expect(page.locator('.attach-card')).toHaveCount(2);
  await expect(btn(page, 'Enviar mensagem')).toBeDisabled();
  await box(page).press('Enter');
  expect(posts).toHaveLength(0);
  const picker = page.getByLabel('Adicionar arquivos à mensagem');
  const extra = { name: 'extra.txt', mimeType: 'text/plain', buffer: Buffer.from('Não incluído') };
  await picker.setInputFiles([extra, extra]);
  await expect(page.locator('.chat-status')).toContainText('até 3 arquivos');
  await picker.setInputFiles({ ...extra, name: 'nao-aceito.bin' });
  await expect(page.locator('.attach-error')).toContainText('Formato não aceito');
  await btn(page, 'Remover arquivo: nao-aceito.bin').click();
  await btn(page, 'Remover arquivo: grande.txt').click();
  await page.getByRole('button', { name: 'Revisar trecho: medidas.csv' }).click();
  await btn(page, 'Usar estas linhas').click();
  await apply(page).click();
  await expect(box(page)).toHaveValue('Compare estas medidas.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await box(page).press('Enter');
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  expect(JSON.stringify(posts)).not.toMatch(/não enviar|grande.txt|medidas.csv|Não incluído/);
  expect(posts[0].messages.at(-1)!.content).toContain('A;28');
  expect(other).toEqual([]);
});

test('nova conversa aborta leitura direta pendente e não reaproveita nem cartão nem arquivo', async ({
  page,
}) => {
  const { posts } = await net(page);
  await page.addInitScript(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = async function () {
      if (this.name === 'demorado.txt')
        await new Promise((res) => window.addEventListener('abrir-arquivo', res, { once: true }));
      return original.call(this);
    };
  });
  await page.goto('/#/assistente');
  await page.getByLabel('Adicionar arquivos à mensagem').setInputFiles({
    name: 'demorado.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('APAGADO'),
  });
  await expect(page.locator('.attach-card')).toContainText('Lendo');
  await btn(page, 'Iniciar conversa').click();
  await page.evaluate(() => window.dispatchEvent(new Event('abrir-arquivo')));
  await expect(page.locator('.attach-card')).toHaveCount(0);
  await box(page).fill('Olá!');
  await box(page).press('Enter');
  await expect(page.locator('.chat-reply')).toHaveCount(1);
  expect(JSON.stringify(posts)).not.toMatch(/demorado|APAGADO/);
});
