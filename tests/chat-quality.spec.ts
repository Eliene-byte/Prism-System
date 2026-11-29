import { expect, test } from '@playwright/test';
import { chatMessages } from '../src/assistant/chat';
import { topics } from '../src/assistant/study';
import { readTurn } from '../src/assistant/turn';
import { analysisChars, ordinaryChars } from '../src/assistant/output/limits';

const empty = { cadernos: [], montagens: [], atlas: [], escola: null };

test('o Auto adapta a explicação à tarefa, à brevidade e às fontes autorizadas', () => {
  const prompt = (ask: string, excerpts: string[] = []) =>
    chatMessages(ask, null, 'base', empty, false, '', [], false, false, {
      web: false,
      attached: !!excerpts.length,
      excerpts,
    });
  for (const [ask, check] of [
    ['Entre os dois planos de internet, qual compensa? Dê um exemplo.', 'quando ela mudaria'],
    ['Calcule a área depois de dobrar a largura. Explique se ela quadruplica.', 'com unidades'],
    [
      'A função media([4, 8]) deveria retornar 6. Corrija o erro e sugira um teste.',
      'correção mínima',
    ],
    [
      'Monte um cronograma para três encontros com 15 minutos disponíveis em cada um.',
      'prazo e nos recursos',
    ],
    ['Avalie se a alegação sobre as árvores é sustentada.', 'não permitem concluir'],
  ]) {
    const p = prompt(ask);
    expect(p.task, ask).toBe('analysis');
    expect(p.messages[0].content).toContain(check);
    expect(p.messages[0].content).not.toMatch(/100 palavras|Fable/i);
    expect(p.messages.at(-1)?.content).toBe(ask);
  }
  const short = prompt('Calcule o desconto e diga apenas o resultado.', [
    'TypeError: o autor pediu para depurar a função.',
  ]);
  expect(short.task).toBe('brief');
  expect(short.interfaces).toBe(false);
  expect(short.messages[0].content).not.toMatch(/TypeError|correção mínima|conta decisiva/);
  const hint = prompt('Só uma pista para comparar os dois planos.');
  expect(hint.task).toBe('brief');
  expect(hint.plan.approach).toBe('pista');
  expect(hint.interfaces).toBe(false);
  expect(hint.messages[0].content).not.toContain('::grifo');
  expect(prompt('Compare as tarifas, diga apenas o número.').messages[0].content).not.toContain(
    'com um exemplo',
  );
  const source = prompt('Compare os dois relatos somente em texto.');
  expect(source.contentOnly).toBe(true);
  expect(source.messages[0].content).toContain('mesmo critério');
  expect(source.messages[0].content).not.toContain('HTML completo');
  expect(prompt('Crie um arquivo em Python com a função em uma linha.').task).toBe('document');
});

test('Estudo usa só o trecho público do foco; não inclui o banco de questões nem o mistura a um anexo ou busca explícita', () => {
  const topic = topics.find((t) => t.id === 'superficie')!;
  const packet = (ask: string, excerpts: string[] = []) =>
    chatMessages(ask, topic, 'base', empty, false, '', [], false, false, {
      web: true,
      attached: !!excerpts.length,
      excerpts,
    });
  const explain = packet('Como posso medir essa superfície?');
  expect(explain.passage).toBe(topic.skill.teaching);
  const context = JSON.parse(explain.messages[0].content.split('Ficha autorizada: ')[1]);
  expect(context.trecho_do_material_prisma).toBe(topic.skill.teaching);
  expect(explain.messages[0].content).not.toContain(topic.skill.items[0].prompt);
  expect(explain.messages[0].content).not.toContain(topic.skill.items[0].explanation);
  expect(packet('Quero só uma pista.').passage).toBe(topic.skill.hint);
  for (const p of [
    packet('Compare os trechos.', ['Relato escrito pela pessoa.']),
    packet('Pesquise a história da medida.'),
    packet('Avalie usando apenas os dados do enunciado.'),
  ]) {
    expect(p.passage).toBeUndefined();
    expect(p.messages[0].content).not.toMatch(/trecho_do_material_prisma/);
  }
});

// These cases exercise real transport parsing, review and restoration. A
// simulated completion checks the delivery contract, not semantic accuracy.
for (const wire of ['sse', 'json'] as const) {
  test(`análise em ${wire}: preserva a explicação longa inteira; não relaxa o limite comum nem aceita excesso`, async ({
    page,
  }) => {
    const origin = 'https://oai.aihorde.net/v1',
      model = 'ensaio-de-analise';
    const content =
      'Voce pode conferir os dados. ' +
      'Uma aula a mais muda o total cobrado. '.repeat(175) +
      'Fim da análise.';
    expect(content.length).toBeGreaterThan(ordinaryChars);
    expect(content.length).toBeLessThan(analysisChars);
    await page.route(origin + '/models', (r) =>
      r.fulfill({
        json: {
          data: [
            {
              id: model,
              owned_by: 'aihorde',
              context_length: 32768,
              top_provider: { max_completion_tokens: 3072 },
              x_horde: { workers: 2 },
              supported_parameters:
                wire === 'json' ? ['response_format', 'reasoning_effort'] : ['reasoning_effort'],
            },
          ],
        },
      }),
    );
    let posts = 0;
    await page.route(origin + '/chat/completions', (r) => {
      const value = ++posts === 2 ? 'X'.repeat(analysisChars + 1) : content;
      if (wire === 'json') {
        expect(r.request().postDataJSON().response_format).toEqual({ type: 'json_object' });
        return r.fulfill({
          json: {
            model,
            choices: [
              {
                finish_reason: 'stop',
                message: { role: 'assistant', content: JSON.stringify({ texto: value }) },
              },
            ],
          },
        });
      }
      const chunk = (delta: object, finish_reason: string | null = null) =>
        'data: ' +
        JSON.stringify({ model, choices: [{ index: 0, delta, finish_reason }] }) +
        '\n\n';
      return r.fulfill({
        contentType: 'text/event-stream',
        body:
          chunk({ content: value.slice(0, 3500) }) +
          chunk({ content: value.slice(3500) }, 'stop') +
          'data: [DONE]\n\n',
      });
    });
    await page.goto('/#/assistente');
    const box = page.getByLabel('Sua mensagem ao assistente'),
      replies = page.locator('.chat-reply');
    const send = async (s: string) => {
      await box.fill(s);
      await box.press('Enter');
    };
    await send('Avalie os critérios da escola para escolher entre dois planos.');
    const reviewed = content.replace('Voce', 'Você');
    await expect(replies.locator('.reply-prose')).toHaveText(reviewed);
    await page.reload();
    await expect(replies.locator('.reply-prose')).toHaveText(reviewed);
    for (const ask of ['Avalie outra condição.', 'O que é uma tarifa?']) {
      await send(ask);
      await expect(page.locator('.chat-status')).toContainText(
        /interrompida|incompatível|não corresponde/,
      );
      await expect(box).toHaveValue(ask);
      await expect(replies).toHaveCount(1);
    }
    expect(posts).toBe(3);
  });
}

test('histórico não trata uma resposta comum ou ferramenta como análise longa', () => {
  const row = {
    kind: 'livre',
    aiMode: 'auto',
    device: false,
    schoolStamp: '',
    ask: 'Avalie o argumento.',
    reply: 'x'.repeat(analysisChars),
  };
  expect(readTurn(row)).toBeNull();
  expect(readTurn({ ...row, extendedAnalysis: true })?.reply).toHaveLength(analysisChars);
  for (const extra of [
    { reply: row.reply + 'x' },
    { asContent: true },
    { view: {} },
    { folio: {} },
  ])
    expect(readTurn({ ...row, extendedAnalysis: true, ...extra })).toBeNull();
});
