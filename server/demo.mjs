import { datePlus } from './store.mjs';
import { mondayOf } from './study-report.mjs';
import { post } from './conversations.mjs';
import { saveRhythm } from './rhythm.mjs';
// Deliberately private to one demonstration school. No shared demo login, roster or grades.
export function seedDemo(store, day) {
  return store.tx(() => {
    const sid = store.school('Escola do Ipê', true),
      make = (name, role, handle) => store.user(sid, name, role, handle, '');
    make('Rosa', 'coordenacao', 'rosa');
    const teacher = make('Marina', 'docente', 'marina'),
      lia = make('Lia', 'estudante', 'lia'),
      caio = make('Caio', 'estudante', 'caio'),
      noa = make('Noa', 'estudante', 'noa'),
      parent = make('Alex', 'familia', 'alex');
    const first = store.classroom(sid, '5º ano · Ipê', 'iniciais', 'ano-5'),
      second = store.classroom(sid, '8º ano · Jatobá', 'finais', 'ano-8');
    for (const [cid, users] of [
      [first, [teacher, lia, caio]],
      [second, [teacher, noa]],
    ])
      for (const u of users) store.attach(u.role, cid, u.id);
    store.attach('familia', lia.id, parent.id);
    const work = (classId, kind, title, plan, resource, opens, due, items, publish = true) =>
      store.saveWork(
        teacher,
        {
          classId,
          kind,
          title,
          plan,
          resource,
          ...(resource === 'horta' ? { sequence: ['filme-medidas', 'medidas', 'horta'] } : {}),
          opens,
          due,
          items: items.map(([id, points]) => ({ id, points })),
          publish,
        },
        opens,
      );
    const garden = work(
      first,
      'tarefa',
      'Qual cerca cabe na horta?',
      'Faça um esboço, teste duas medidas na bancada e explique sua escolha.',
      'horta',
      datePlus(day, -1),
      datePlus(day, 2),
      [
        ['p1', 2],
        ['p2', 3],
      ],
    );
    const past = work(
      first,
      'tarefa',
      'O que uma folha revela?',
      'Separe o que você vê daquilo que imagina.',
      'folhas',
      datePlus(day, -5),
      datePlus(day, -2),
      [
        ['p3', 2],
        ['p7', 3],
      ],
    );
    work(
      first,
      'aula',
      'Aula de campo: o pátio em escala',
      'Objetivo: ler uma representação do espaço. Em duplas, façam um croqui do pátio; comparem um trecho medido e o trecho desenhado. Guardem uma pergunta para a conversa final.',
      'medidas',
      day,
      day,
      [],
    );
    work(
      second,
      'simulado',
      'Luz, tempo e modelos',
      'Resolva as questões e justifique o uso do modelo. Simulado autoral da escola, sem escala TRI.',
      'terra',
      datePlus(day, 1),
      datePlus(day, 4),
      [
        ['f1', 2],
        ['f2', 4],
        ['f7', 2],
      ],
    );
    work(
      second,
      'prova',
      'Como testar uma hipótese?',
      'Compare variáveis e construa uma explicação.',
      'rotacao',
      day,
      datePlus(day, 5),
      [
        ['f2', 4],
        ['f4', 2],
      ],
      false,
    );
    const stamp = (d) => d + 'T15:00:00.000Z';
    store.saveAnswers(
      caio,
      {
        workId: garden,
        submit: true,
        answers: [1, 'Calculei 12 m² nos dois, mas a volta mede 16 m em um e 14 m no outro.'],
      },
      day,
      stamp(day),
    );
    const back = datePlus(day, -3);
    store.saveAnswers(
      lia,
      {
        workId: past,
        submit: true,
        answers: [2, 'A borda é lisa e vejo uma nervura no centro.'],
      },
      back,
      stamp(back),
    );
    store.grade(
      teacher,
      {
        workId: past,
        studentId: lia.id,
        earned: [2, 3],
        note: 'Você separou a descrição da opinião. Na próxima observação, inclua uma medida.',
      },
      stamp(datePlus(day, -2)),
    );
    seedStudyExamples(store, sid, day);
    saveRhythm(
      store,
      lia,
      {
        revision: 0,
        prefs: {
          minutes: [30, 20, 30, 20, 30, 15, 15],
          goal: 'equilibrar',
          format: 'variar',
          subjects: ['Matemática'],
        },
      },
      day,
    );
    const note = (u, key, body, n, time) =>
      post(
        store,
        u,
        { key, body, nonce: 'exemplo-' + n },
        datePlus(day, -1) + 'T' + time + ':00.000Z',
      );
    note(
      teacher,
      'turma:' + first,
      'Amanhã vamos desenhar o pátio em escala. Que objeto podemos usar como referência de tamanho?',
      1,
      '16:10',
    );
    note(
      caio,
      'turma:' + first,
      'Pensei no banco que fica debaixo do cajueiro. Posso levar minha fita métrica!',
      2,
      '16:24',
    );
    note(
      teacher,
      'turma:' + second,
      'Que previsão você faria para um ponto que dá meia volta com a Terra?',
      3,
      '17:05',
    );
    note(
      caio,
      'pessoa:' + lia.id,
      'Lia, quer comparar nossos desenhos da horta depois da aula?',
      4,
      '17:40',
    );
    note(
      teacher,
      'pessoa:' + lia.id,
      'Oi, Lia! Se alguma medida do pátio deixar dúvida, pode me escrever por aqui.',
      5,
      '18:00',
    );
    return teacher;
  });
}

// One additive upgrade for existing *fictional* demos only. Never restore a removed membership or overwrite a student's work.
export function seedStudyExamples(store, sid, day) {
  if (!store.get('SELECT id FROM schools WHERE id=? AND demo=1', sid)) return;
  if (!store.run('INSERT OR IGNORE INTO study_demo_seeds(sid) VALUES(?)', sid).changes) return;
  const first = store.get("SELECT id FROM classes WHERE sid=? AND name='5º ano · Ipê'", sid)?.id;
  if (!first) return;
  const member = (handle) =>
    store.get(
      'SELECT u.* FROM users u JOIN members m ON m.uid=u.id WHERE u.sid=? AND m.cid=? AND u.handle=?',
      sid,
      first,
      handle,
    );
  const teacher = member('marina'),
    lia = member('lia'),
    caio = member('caio');
  if (!teacher || !lia || !caio) return;
  if (
    store.get(
      "SELECT id FROM works WHERE cid=? AND title IN ('Contornos no papel quadriculado','Caderno de campo: descrever e medir')",
      first,
    )
  )
    return;
  const previous = datePlus(mondayOf(day), -7),
    stamp = (d) => d + 'T15:00:00.000Z';
  const list = (title, plan, resource, place, ids) =>
    store.saveWork(
      teacher,
      {
        classId: first,
        kind: 'tarefa',
        title,
        plan,
        resource,
        place,
        opens: previous,
        due: previous,
        publish: true,
        items: ids.map((id, i) => ({ id, points: i + 2 })),
      },
      previous,
    );
  const fence = list(
    'Contornos no papel quadriculado',
    'Desenhe o contorno do jardim e compare as superfícies.',
    'medidas',
    'sala',
    ['p1', 'p2'],
  );
  const leaf = list(
    'Caderno de campo: descrever e medir',
    'Descreva a folha e ensine alguém a medi-la.',
    'folhas',
    'casa',
    ['p3', 'p5'],
  );
  for (const [u, w, answers, earned] of [
    [
      lia,
      fence,
      [1, 'As áreas são iguais, mas os lados medem 2 e 6 m ou 3 e 4 m. As voltas somam 16 e 14 m.'],
      [2, 3],
    ],
    [
      caio,
      fence,
      [2, 'As duas hortas cobrem doze quadrados. Ainda não comparei os lados.'],
      [0, 1],
    ],
    [
      caio,
      leaf,
      [
        2,
        'Alinho a base da folha ao zero, leio o valor na ponta e repito com a outra folha usando centímetros.',
      ],
      [2, 3],
    ],
  ]) {
    store.saveAnswers(u, { workId: w, submit: true, answers }, previous, stamp(previous));
    store.grade(
      teacher,
      {
        workId: w,
        studentId: u.id,
        earned,
        note:
          w === leaf
            ? 'Boa descrição dos pontos de referência.'
            : u.id === lia.id
              ? 'Você distinguiu a superfície da volta inteira.'
              : 'Desenhe a borda e marque cada lado antes de somar.',
      },
      stamp(previous),
    );
  }
}
