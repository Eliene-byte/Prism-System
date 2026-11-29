import { selectTool } from './fixtures/chat-tools';
import { test, expect, type Page } from '@playwright/test';
import { chatMessages, restoreThreads, type Turn } from '../src/assistant/chat';
import { reviewVariant } from '../src/assistant/adapt';
import { topics } from '../src/assistant/study';
import { chapters } from '../server/study-content.mjs';
import { summarize } from '../src/trail/evidence';
import { emptyAtlas } from '../src/learning/engine';
import type { BankItem } from '../src/school/model';
const origin = 'https://oai.aihorde.net/v1',
  card = {
    id: 'ensaio-de-chat',
    owned_by: 'aihorde',
    x_horde: { workers: 1 },
    context_length: 8192,
    top_provider: { max_completion_tokens: 512 },
    supported_parameters: ['response_format', 'tools'],
  };
const reply = (content: string) => ({
  model: card.id,
  choices: [{ finish_reason: 'stop', message: { role: 'assistant', content } }],
});
const question = (p: Page) => p.getByLabel('Sua mensagem ao assistente');
const send = (p: Page) => p.getByRole('button', { name: 'Enviar mensagem', exact: true }).click();
const contextOptions = (p: Page) => selectTool(p, /^Contexto\b/);
const backToDraft = (p: Page) => p.getByRole('button', { name: 'Voltar à mensagem' }).click();
const authorizeAdaptation = (p: Page) =>
  p.getByRole('button', { name: 'Autorizar este envio' }).click();
async function role(p: Page, path: string, value: string) {
  const res = await p.request.post('/api/escola/' + path, {
    data: { role: value },
    headers: { 'X-Prisma-Escola': '1' },
  });
  expect(res.ok()).toBeTruthy();
  return (await res.json()).me;
}
async function mock(p: Page, answers: string[]) {
  const requests: {
    messages: { role: string; content: string }[];
    response_format?: unknown;
    model: string;
  }[] = [];
  let calls = 0;
  await p.route(origin + '/models', async (r) => {
    calls++;
    await r.fulfill({ json: { data: [card] } });
  });
  await p.route(origin + '/chat/completions', async (r) => {
    const body = r.request().postDataJSON(),
      headers = await r.request().allHeaders();
    for (const h of ['authorization', 'cookie', 'referer']) expect(headers[h]).toBeUndefined();
    requests.push(body);
    await r.fulfill({ json: reply(answers[requests.length - 1] || 'Resposta de ensaio.') });
  });
  return { requests, calls: () => calls };
}

test('histórico local e respostas estruturadas têm limites, consentimento retroativo e validação', () => {
  // The public focus names must still open the matching private practice, not its first question by accident.
  const labels = Object.entries(chapters).flatMap(([c, ch]) =>
    Object.entries(ch.focuses).map(([f, v]) => [c, f, v.label]),
  );
  expect(
    topics
      .filter((t) => t.focus)
      .map((t) => [t.chapter, t.focus, t.label])
      .sort(),
  ).toEqual(labels.sort());
  const e = summarize({}, emptyAtlas(), '2026-11-27', null),
    topic = topics[0],
    key = 'a'.repeat(64),
    turn: Turn = {
      ask: 'Dúvida',
      reply: 'Resposta particular',
      aiMode: 'auto',
      topic: topic.id,
      level: 'base',
      schoolStamp: key,
      device: true,
    };
  for (const [allowed, device, stamp, pairs] of [
    [true, true, key, 1],
    [false, true, key, 0],
    [true, false, key, 0],
    [true, true, 'b'.repeat(64), 0],
    [true, true, '', 0],
  ] as const) {
    const m = chatMessages('Continuar', topic, 'consolidar', e, device, stamp, [turn], allowed);
    expect(m.pairs).toBe(pairs);
    expect(m.messages.some((m) => m.content === turn.reply)).toBe(!!pairs);
  }
  expect(chatMessages('Outra', topic, 'base', e, true, key, Array(6).fill(turn), true).pairs).toBe(
    3,
  );
  expect(
    chatMessages('Outra', topic, 'base', e, true, key, [{ ...turn, reply: 'a'.repeat(4100) }], true)
      .pairs,
  ).toBe(0);
  const id = '01234567-1234-1234-1234-123456789abc';
  expect(
    restoreThreads([
      { id, turns: [turn] },
      { id, turns: [turn] },
    ]),
  ).toHaveLength(1);
  expect(restoreThreads([{ id, turns: [{ ...turn, schoolStamp: 'stale' }] }])).toEqual([]);
  const q = { kind: 'aberta', prompt: 'Questão de partida', guide: 'Critério' } as BankItem;
  const d = {
    enunciado: 'Uma questão aberta nova.',
    explicacao: 'Uma explicação clara.',
    alternativas: [],
    correta: null,
  };
  expect(reviewVariant(JSON.stringify(d), q, 'base', 'auto').explanation).toBe(d.explicacao);
  for (const bad of [
    { enunciado: q.prompt },
    { explicacao: '' },
    { correta: 0 },
    { alternativas: ['A', 'B'] },
  ])
    expect(() => reviewVariant(JSON.stringify({ ...d, ...bad }), q, 'desafio', 'pro')).toThrow();
  for (const bad of [
    { correta: -1 },
    { alternativas: ['A', ' A'] },
    { correta: 2 },
    { alternativas: [1, 'B'] },
  ])
    expect(() =>
      reviewVariant(
        JSON.stringify({ ...d, alternativas: ['A', 'B'], correta: 0, ...bad }),
        { ...q, kind: 'objetiva' },
        'base',
        'rapido',
      ),
    ).toThrow();
});

test('área própria, teclado, conversa com contexto, nova conversa, voltar e excluir na aba', async ({
  page,
}) => {
  const m = await mock(page, [
    'Uma volta completa mede o contorno.',
    'Tente somar as quatro bordas.',
    'Uma resposta independente.',
    'Outra investigação.',
  ]);
  await page.goto('/#/inicio');
  await page
    .getByRole('navigation', { name: 'Menu do estudante' })
    .getByRole('link', { name: 'Chat Prisma', exact: true })
    .click();
  await selectTool(page, 'Sugestões de perguntas');
  await page.getByRole('button', { name: 'Entender uma ideia' }).click();
  await expect(question(page)).toBeFocused();
  await question(page).fill('O que é o contorno?');
  await question(page).press('Shift+Enter');
  await question(page).pressSequentially('Quero um exemplo.');
  const first = await question(page).inputValue();
  expect(first).toContain('\n');
  await contextOptions(page);
  await page.getByText('Ver as mensagens de base').click();
  await expect(page.locator('dialog pre')).toContainText('O que é o contorno?');
  await page.keyboard.press('Escape');
  expect(m.calls()).toBe(0);
  await expect(question(page)).toHaveValue(first);
  await question(page).press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.chat-reply>p')).toHaveText('Uma volta completa mede o contorno.');
  expect(m.requests[0].response_format).toBeUndefined();
  expect(m.requests[0].messages.map((x) => x.role)).toEqual(['system', 'user']);
  await question(page).fill('E em um retângulo?');
  await contextOptions(page);
  await expect(page.locator('dialog')).toContainText('Uma troca anterior');
  await backToDraft(page);
  await send(page);
  await expect(page.locator('.chat-reply')).toHaveCount(2);
  expect(m.requests[1].messages.slice(1)).toEqual([
    { role: 'user', content: first },
    { role: 'assistant', content: 'Uma volta completa mede o contorno.' },
    { role: 'user', content: 'E em um retângulo?' },
  ]);
  await question(page).fill('Comece sem as mensagens anteriores.');
  await contextOptions(page);
  await page.getByLabel('Incluir mensagens recentes desta conversa.').uncheck();
  await expect(page.locator('dialog')).toContainText('Nenhuma troca anterior');
  await backToDraft(page);
  await question(page).press('Enter');
  await expect(page.locator('.chat-reply')).toHaveCount(3);
  expect(m.requests[2].messages).toHaveLength(2);
  await page.getByRole('button', { name: 'Nova conversa' }).click();
  await question(page).fill('Quero estudar luz.');
  await send(page);
  await expect(page.locator('.chat-thread-open')).toHaveCount(2);
  expect(m.requests[3].messages).toHaveLength(2);
  expect(m.calls()).toBe(1);
  expect(m.requests).toHaveLength(4);
  await page.reload();
  await expect(page.locator('.chat-user')).toContainText('Quero estudar luz.');
  await page.locator('.chat-thread-open').filter({ hasText: 'O que é o contorno?' }).click();
  await expect(page.locator('.chat-reply')).toHaveCount(3);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    'Quero um exemplo.',
  );
  await question(page).fill('Rascunho da conversa aberta.');
  const erase = page.getByRole('button', { name: 'Excluir esta conversa' });
  await erase.click();
  await page.getByRole('button', { name: 'Manter conversa' }).click();
  await expect(erase).toBeFocused();
  await expect(question(page)).toHaveValue('Rascunho da conversa aberta.');
  await expect(page.locator('.chat-reply')).toHaveCount(3);
  await page.getByRole('button', { name: 'Excluir esta conversa' }).click();
  await page.getByRole('button', { name: 'Excluir conversa', exact: true }).click();
  await expect(page.locator('.chat-thread-open')).toHaveCount(1);
  await expect(page.locator('.chat-exchange')).toHaveCount(0);
  await expect(question(page)).toHaveValue('');
  await expect(question(page)).toBeFocused();
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(
    'Quero um exemplo.',
  );
});

test('escolha individual a partir da dificuldade real muda o apoio, o envio autorizado e o treino aberto', async ({
  page,
}) => {
  await role(page, 'demo', 'estudante');
  const me = await role(page, 'papel', 'colega');
  await page.addInitScript((id) => {
    localStorage.setItem(
      'sistema-prisma:leituras:v1:' + id,
      JSON.stringify({
        progress: { 'formas-e-medidas': { page: 1, done: true } },
        notes: [{ id: 'x', title: 'Meu segredo', body: 'Anotação particular', updated: 3 }],
      }),
    );
  }, me.id);
  const m = await mock(page, ['Vamos rever a superfície.', 'Nova pista.']);
  await page.goto('/#/assistente');
  await expect(page.getByRole('button', { name: 'Chat', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Estudo', exact: true }).click();
  await selectTool(page, 'Ajustar estudo');
  await expect(page.getByLabel('Foco que quero trabalhar').locator('option:checked')).toHaveText(
    'Medir o contorno',
  );
  await expect(page.getByLabel('Ajuda que quero receber')).toHaveValue('base');
  await page.getByText('De onde vêm os indícios?').click();
  await expect(page.getByText(/0 de 2 pontos devolvidos/)).toBeVisible();
  await page.getByLabel('Foco que quero trabalhar').selectOption('superficie');
  await page.getByLabel('Ajuda que quero receber').selectOption('desafio');
  await page.getByRole('button', { name: 'Voltar à conversa' }).click();
  await question(page).fill('Como posso comparar áreas?');
  await contextOptions(page);
  const school = page.getByLabel(/Incluir meu histórico escolar/);
  await expect(school).not.toBeChecked();
  await school.check();
  await page.getByLabel(/Incluir meu estudo no aparelho/).check();
  await page.getByText('Ver as mensagens de base').click();
  await expect(page.locator('dialog pre')).toContainText('pontos_devolvidos');
  await page.getByText('Trecho do material Prisma neste envio', { exact: true }).click();
  await expect(
    page.getByText(topics.find((t) => t.id === 'superficie')!.skill.teaching, { exact: true }),
  ).toBeVisible();
  const inspected = JSON.parse((await page.locator('dialog pre').textContent())!);
  expect(m.calls()).toBe(0);
  await backToDraft(page);
  await send(page);
  await expect(page.locator('.chat-reply>p')).toHaveText('Vamos rever a superfície.');
  expect(m.requests[0].messages).toEqual(inspected);
  const raw = m.requests[0].messages[0].content,
    ctx = JSON.parse(raw.split('Ficha autorizada: ')[1]);
  expect(ctx.foco).toBe('Comparar superfícies');
  expect(ctx.apoio).toContain('contexto novo');
  expect(ctx.estudo_no_aparelho.cadernos[0].concluido).toBe(true);
  expect(ctx.historico_escolar.participacao).toEqual({ propostas: 4, entregas: 3, devolutivas: 2 });
  for (const hidden of [
    me.id,
    'Caio',
    'Lia',
    'Ipê',
    'Anotação particular',
    'answers',
    'correct',
    'guide',
  ])
    expect(raw).not.toContain(hidden);
  await question(page).fill('Só uma pista agora.');
  await contextOptions(page);
  await expect(school).not.toBeChecked();
  await expect(page.getByLabel(/Incluir meu estudo no aparelho/)).not.toBeChecked();
  await expect(page.locator('dialog')).toContainText('Nenhuma troca anterior');
  await backToDraft(page);
  await send(page);
  await expect(page.locator('.chat-reply')).toHaveCount(2);
  expect(m.requests[1].messages).toHaveLength(2);
  expect(JSON.stringify(m.requests[1])).not.toMatch(
    /pontos_devolvidos|estudo_no_aparelho|Vamos rever a superfície/,
  );
  await page.getByRole('link', { name: 'Abrir treino do capítulo' }).click();
  await expect(page.getByLabel('Habilidade que quero praticar')).toHaveValue('superficie');
  await expect(page.getByLabel('Modalidade do treino')).toHaveValue('desafio');
  await page.getByRole('button', { name: 'Abrir meu treino' }).click();
  await expect(page.locator('#question-prompt')).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await page.getByRole('radio', { name: 'Ainda não sei resolver' }).check();
    await page.getByRole('button', { name: 'Conferir resposta' }).click();
    await page.getByRole('button', { name: 'Próxima questão' }).click();
  }
  await page.getByLabel('Minha explicação').fill('Reflexão privada que fica no treino');
  await page.getByRole('button', { name: 'Guardar e comparar' }).click();
  await page.getByRole('radio', { name: 'Quero retomar esta ideia' }).check();
  await page.getByRole('button', { name: 'Concluir treino' }).click();
  await page.getByRole('link', { name: 'Revisar este foco no assistente' }).click();
  await expect(page.getByRole('button', { name: 'Estudo', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('#chat-send-hint')).toContainText('Comparar superfícies');
  await expect(question(page)).toHaveValue(/Como posso revisar/);
  await contextOptions(page);
  await page.getByLabel(/Incluir meu histórico escolar/).check();
  await page.getByText('Ver as mensagens de base').click();
  await expect(page.locator('dialog pre')).toContainText('retomar');
  await expect(page.locator('dialog pre')).not.toContainText('Reflexão privada');
  await page.keyboard.press('Escape');
  expect(m.requests).toHaveLength(2);
  await role(page, 'papel', 'familia');
  await page.reload();
  await page.getByRole('button', { name: 'Mostrar barra lateral' }).click();
  await expect(page.locator('.chat-no-threads')).toBeVisible();
  await page.getByRole('button', { name: 'Estudo', exact: true }).click();
  await selectTool(page, 'Ajustar estudo');
  await page.getByText('De onde vêm os indícios?').click();
  await expect(page.locator('dialog')).toContainText(
    'só está disponível no acesso individual de estudante',
  );
});

test('o envio direto não troca silenciosamente uma fonte já escolhida por dados novos', async ({
  page,
}) => {
  await role(page, 'demo', 'estudante');
  const path = '/api/escola/trilha/indicios';
  let snapshot = await (await page.request.get(path)).json();
  await page.route('**' + path, (r) => r.fulfill({ json: snapshot }));
  const m = await mock(page, ['Sem dados da escola.']);
  await page.goto('/#/assistente');
  await question(page).fill('Que ideia vale revisar?');
  await contextOptions(page);
  await page.getByLabel(/Incluir meu histórico escolar/).check();
  await backToDraft(page);
  snapshot = {
    ...snapshot,
    practice: [
      ...snapshot.practice,
      { chapter: 'luz', focus: 'espectro', started: 1, finished: 0, review: 0 },
    ],
  };
  await Promise.all([
    page.waitForResponse((r) => r.url().endsWith(path)),
    page.evaluate(() => window.dispatchEvent(new Event('prisma:sync-escola'))),
  ]);
  await contextOptions(page);
  await expect(page.locator('dialog')).toContainText('O histórico escolar mudou');
  await backToDraft(page);
  await send(page);
  await expect(page.locator('.chat-status')).toContainText('O histórico escolar mudou');
  await expect(question(page)).toHaveValue('Que ideia vale revisar?');
  expect(m.calls()).toBe(0);
  expect(m.requests).toHaveLength(0);
  await question(page).press('Enter');
  await expect(page.locator('.chat-reply')).toContainText('Sem dados da escola.');
  expect(JSON.stringify(m.requests[0])).not.toContain('historico_escolar');
});

test('revogação entre catálogo e envio impede transmitir texto e histórico; indisponibilidade, resposta incompleta e cancelamento preservam a mensagem', async ({
  page,
}) => {
  await role(page, 'demo', 'estudante');
  let revoked = false,
    post = 0,
    mode = 'revogar';
  await page.route('**/api/escola/trilha/indicios', (r) =>
    revoked
      ? r.fulfill({
          json: {
            stages: [],
            participation: { propostas: 0, entregas: 0, devolutivas: 0 },
            scores: [],
            practice: [],
            organizer: { blocks: 0, done: 0, review: 0 },
          },
        })
      : r.continue(),
  );
  await page.route(origin + '/models', async (r) => {
    if (mode === 'revogar') revoked = true;
    if (mode === 'esperar') return;
    await r.fulfill({ json: { data: [card] } });
  });
  await page.route(origin + '/chat/completions', async (r) => {
    post++;
    return mode === 'fila'
      ? r.fulfill({ status: 503, json: { error: 'unavailable' } })
      : r.fulfill({
          json: {
            model: card.id,
            choices: [{ finish_reason: 'length', message: { content: 'cortada' } }],
          },
        });
  });
  await page.goto('/#/assistente');
  await expect(page.getByRole('button', { name: 'Chat', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await question(page).fill('Pergunta preservada');
  await contextOptions(page);
  await page.getByLabel(/Incluir meu histórico escolar/).check();
  await backToDraft(page);
  await send(page);
  await expect(page.locator('.chat-status')).toContainText('histórico escolar mudou');
  expect(post).toBe(0);
  await expect(question(page)).toHaveValue('Pergunta preservada');
  for (const [action, expected] of [
    ['fila', 'fila gratuita'],
    ['invalida', 'resposta completa'],
    ['esperar', 'Espera cancelada'],
  ]) {
    mode = action;
    await question(page).press('Enter');
    if (action === 'esperar') await page.getByRole('button', { name: 'Cancelar espera' }).click();
    await expect(page.locator('.chat-status')).toContainText(expected);
    await expect(page.locator('.chat-reply')).toHaveCount(0);
    await expect(question(page)).toHaveValue('Pergunta preservada');
  }
  expect(post).toBe(2);
  await selectTool(page, 'Estudar sem IA');
  await expect(page.locator('dialog')).toContainText('MATERIAL PRISMA · SEM IA');
  await expect(page.getByRole('link', { name: 'Ler o capítulo' })).toBeVisible();
});

test('docente seleciona material e aluno, IA recebe só a ficha; rascunho validado, revisado e salvo sem sobrescrever o original', async ({
  page,
}) => {
  await role(page, 'demo', 'docente');
  const campus = await (await page.request.get('/api/escola')).json(),
    q = campus.bank.find((x: BankItem) => x.id === 'p1'),
    cid = campus.classes.find((c: { stage: string }) => c.stage === 'iniciais').id;
  const suggestion = {
    enunciado: 'Um retângulo tem lados de 2 e 4 metros. Quanto mede a volta inteira?',
    explicacao: 'A volta tem dois lados de 2 e dois de 4. Somando os quatro, são 12 metros.',
    alternativas: ['6 metros', '12 metros', '8 metros'],
    correta: 1,
  };
  const m = await mock(page, [
    JSON.stringify(suggestion),
    JSON.stringify({ ...suggestion, explicacao: '', correta: 8 }),
  ]);
  await page.goto('/#/escola/banco');
  await page.getByLabel('Buscar no banco').fill(q.prompt);
  await page.locator('.bank-detail summary').click();
  await page.getByRole('link', { name: 'Adaptar questão e explicação' }).click();
  await page.getByLabel('Referência para o nível').selectOption(cid);
  await page.getByLabel('Considerar devolutivas de').selectOption({ label: 'Lia' });
  await expect(page.getByLabel('Nível da adaptação')).toHaveValue('desafio');
  await page.getByLabel('Considerar devolutivas de').selectOption({ label: 'Caio' });
  await expect(page.getByLabel('Nível da adaptação')).toHaveValue('base');
  await page.getByLabel('Explicação de partida (opcional)').fill('Contorne a figura com o dedo.');
  await page.getByLabel('Modo de IA').selectOption('rapido');
  await page.getByRole('button', { name: 'Preparar sugestão com IA' }).click();
  await page.getByText('Ver as mensagens exatas do envio').click();
  await expect(page.locator('dialog pre')).toContainText('Contorne a figura');
  expect(m.calls()).toBe(0);
  await authorizeAdaptation(page);
  await expect(page.getByLabel('Explicação adaptada para o estudante')).toHaveValue(
    suggestion.explicacao,
  );
  await expect(page.getByLabel('Enunciado adaptado')).toHaveValue(suggestion.enunciado);
  await expect(page.getByText('Rascunho com IA · Rápido')).toBeVisible();
  await expect(page.locator('body')).not.toContainText(card.id);
  expect(m.requests[0].response_format).toEqual({ type: 'json_object' });
  const payload = JSON.parse(m.requests[0].messages[1].content);
  expect(payload.material.enunciado).toBe(q.prompt);
  expect(payload.apoio).toContain('simples');
  for (const hidden of [
    'Caio',
    'Lia',
    cid,
    campus.me.id,
    'escola do ipê',
    'earned',
    q.guide,
    '"correct"',
    'score',
  ])
    expect(JSON.stringify(payload)).not.toContain(hidden);
  await page
    .getByLabel('Explicação adaptada para o estudante')
    .fill('Revisão docente: conte duas larguras e dois comprimentos.');
  await page.getByRole('button', { name: 'Preparar sugestão com IA' }).click();
  await authorizeAdaptation(page);
  await expect(page.locator('.adapt-feedback')).toContainText('rascunho anterior não mudou');
  await expect(page.getByLabel('Explicação adaptada para o estudante')).toHaveValue(
    /^Revisão docente:/,
  );
  await expect(page.getByRole('button', { name: 'Guardar como nova questão' })).toBeDisabled();
  await page.getByLabel('Revisei o enunciado, a resposta e a explicação.').check();
  await page.getByRole('button', { name: 'Guardar como nova questão' }).click();
  await expect(page.getByRole('heading', { name: 'Banco de questões.' })).toBeVisible();
  await expect(page.locator('.bank-detail[open]')).toContainText('Revisão docente:');
  const after = await (await page.request.get('/api/escola')).json();
  expect(after.bank).toHaveLength(campus.bank.length + 1);
  expect(after.bank.find((v: BankItem) => v.id === q.id)).toEqual(q);
  expect(after.works).toEqual(campus.works);
  await role(page, 'papel', 'estudante');
  await page.goto('/#/escola/adaptar/p1');
  await expect(page.getByRole('heading', { name: 'Minha sala de aula.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Preparar sugestão com IA' })).toHaveCount(0);
});

test('retirada de vínculo docente impede gerar com ficha antiga; a edição aberta manual continua sendo uma nova questão', async ({
  page,
}) => {
  await role(page, 'demo', 'docente');
  const s = await (await page.request.get('/api/escola')).json(),
    cid = s.classes.find((c: { stage: string }) => c.stage === 'iniciais').id;
  let revoked = false,
    external = 0;
  await page.route('**/api/escola/adaptacao?**', (r) =>
    revoked && r.request().url().includes('turma=')
      ? r.fulfill({ status: 403, json: { error: 'Turma indisponível para este acesso.' } })
      : r.continue(),
  );
  await page.route(origin + '/**', (r) => {
    external++;
    return r.abort();
  });
  await page.goto('/#/escola/adaptar/p2');
  await page.getByLabel('Referência para o nível').selectOption(cid);
  await page.getByLabel('Considerar devolutivas de').selectOption({ label: 'Lia' });
  await expect(page.getByLabel('Nível da adaptação')).toHaveValue('desafio');
  await page.getByRole('button', { name: 'Preparar sugestão com IA' }).click();
  revoked = true;
  await authorizeAdaptation(page);
  await expect(page.locator('.adapt-feedback')).toContainText('Turma indisponível');
  expect(external).toBe(0);
  await page.getByLabel('Referência para o nível').selectOption('');
  await page.getByRole('button', { name: 'Editar sem IA' }).click();
  await expect(page.getByLabel('Alternativa correta da versão')).toHaveCount(0);
  await page
    .getByLabel('Enunciado adaptado')
    .fill('Desenhe um retângulo em uma malha e explique como contar sua área.');
  await page
    .getByLabel('Explicação adaptada para o estudante')
    .fill('Conte uma vez cada quadradinho que cobre a superfície.');
  await page.getByLabel('Revisei o enunciado, a resposta e a explicação.').check();
  await page.getByRole('button', { name: 'Guardar como nova questão' }).click();
  await expect(page.locator('.bank-detail[open]')).toContainText('Conte uma vez cada quadradinho');
  expect(external).toBe(0);
});

test('320 px, histórico por teclado e armazenamento bloqueado: diálogo sobrevive à visita ao caderno, sem vazar para outro perfil', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('armazenamento bloqueado');
    };
  });
  await mock(page, ['Lembre o que se move no modelo.', 'Uma resposta temporária.']);
  await page.goto('/#/assistente');
  await question(page).fill('Dúvida de uma sessão.');
  await send(page);
  await expect(page.locator('.chat-reply')).toContainText('Lembre o que se move');
  await expect(page.locator('main')).toContainText('bloqueou o armazenamento');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const menu = page.getByRole('button', { name: 'Abrir histórico de conversas' });
  await menu.click();
  await expect(page.getByRole('dialog')).toContainText('Dúvida de uma sessão.');
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await menu.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Nova conversa' }).click();
  await question(page).fill('Outra dúvida temporária.');
  await send(page);
  await expect(page.locator('.chat-reply')).toContainText('Uma resposta temporária.');
  await menu.click();
  await page.getByRole('button', { name: 'Excluir conversa: Outra dúvida temporária.' }).click();
  await page.getByRole('button', { name: 'Excluir conversa', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.chat-exchange')).toHaveCount(0);
  await expect(question(page)).toBeFocused();
  await expect(page.locator('.chat-status')).toContainText('uma cópia anterior pode reaparecer');
  await selectTool(page, 'Estudar sem IA');
  await page.getByRole('link', { name: 'Ler o capítulo' }).click();
  await expect(page.locator('.reader h1')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.chat-reply')).toContainText('Lembre o que se move');
  await menu.click();
  await expect(page.getByRole('dialog')).not.toContainText('Outra dúvida temporária.');
  await page.getByRole('button', { name: 'Excluir conversa: Dúvida de uma sessão.' }).click();
  await role(page, 'demo', 'estudante');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.chat-reply')).toHaveCount(0);
  await menu.click();
  await expect(page.locator('dialog .chat-rail-bottom')).toContainText('Lia');
  await expect(page.locator('dialog')).not.toContainText('Dúvida de uma sessão.');
});

for (const width of [320, 1280]) {
  test(`aluno encontra a IA sem abrir o menu a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 });
    let external = 0;
    await page.route(origin + '/**', (route) => {
      external++;
      return route.abort();
    });
    const shortcut = page
      .getByRole('main')
      .getByRole('link', { name: 'Perguntar à IA', exact: true });
    await page.goto('/#/inicio');
    await expect(shortcut).toBeInViewport({ ratio: 1 });
    await shortcut.click();
    await expect(question(page)).toBeEditable();

    await role(page, 'demo', 'estudante');
    for (const section of ['escola', 'escola/ritmo', 'escola/estudo']) {
      await page.goto('/#/' + section);
      await expect(shortcut).toBeInViewport({ ratio: 1 });
      await shortcut.click();
      await expect(page).toHaveURL(/#\/assistente$/);
      await expect(question(page)).toBeEditable();
    }
    expect(external).toBe(0);
  });
}
