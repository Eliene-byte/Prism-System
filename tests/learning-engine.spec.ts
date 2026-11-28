import { expect, test } from '@playwright/test';
import { getLesson, stages } from '../src/content';
import { skills, stageSkills } from '../src/learning/curriculum';
import {
  emptyAtlas,
  evolve,
  independent,
  mapped,
  planFor,
  plusDays,
  restore,
  reviewDate,
  type Action,
  type Atlas,
} from '../src/learning/engine';
import { missions, solves } from '../src/learning/experiments';
import { reportData } from '../src/learning/report';

const day = '2026-11-27';
function baseline() {
  let a = evolve(emptyAtlas(), { type: 'start', stage: 'iniciais', day });
  for (const s of stageSkills('iniciais'))
    a = evolve(a, {
      type: 'checkpoint',
      skillId: s.id,
      answer: s.id === 'medir-contorno' ? -1 : s.items[0].correct,
      day,
    });
  return a;
}
const skillId = 'medir-contorno';
test('as quatro etapas têm problemas, alternativas e vínculos de caderno válidos', () => {
  expect(new Set(skills.map((s) => s.id)).size).toBe(skills.length);
  for (const stage of stages) {
    expect(stageSkills(stage.id)).toHaveLength(3);
    for (const s of stageSkills(stage.id)) {
      expect(getLesson(s.lesson).stage).toBe(stage.id);
      expect(s.items).toHaveLength(4);
      expect(new Set(s.items.map((i) => i.prompt)).size).toBe(4);
      for (const item of s.items) {
        expect(new Set(item.choices).size).toBe(3);
        expect(item.choices[item.correct]?.length).toBeGreaterThan(1);
      }
      expect(s.example.length).toBeGreaterThan(20);
    }
  }
});
test('a sondagem aceita desconhecimento, só registra em ordem e prioriza a habilidade a retomar', () => {
  const partial = evolve(emptyAtlas(), { type: 'start', stage: 'iniciais', day });
  const later: Action = { type: 'checkpoint', skillId, answer: 0, day };
  expect(evolve(partial, later)).toBe(partial);
  expect(evolve(partial, { type: 'open', skillId, day })).toBe(partial);
  expect(planFor(partial.journeys.iniciais, 'iniciais', day)).toEqual([]);
  const atlas = baseline(),
    p = planFor(atlas.journeys.iniciais, 'iniciais', day);
  expect(p.map((s) => s.status)).toEqual(['reforcar', 'aplicar', 'aplicar']);
  expect(p[0].skill.id).toBe(skillId);
  expect(evolve(atlas, later)).toBe(atlas);
  expect(reportData(atlas, {}, 'all', day).unaided).toBe(0);
});
test('revisões respeitam dias locais, usam problemas distintos e aumentam o intervalo só após acerto sem pista', () => {
  let a = baseline();
  let now = '2026-12-30';
  const act = (action: Action) => (a = evolve(a, action));
  for (const [i, gap] of [1, 3, 7, 14, 14].entries()) {
    act({ type: 'open', skillId, day: now });
    const prior = a;
    act({ type: 'open', skillId, day: now });
    expect(a).toBe(prior);
    const r = a.journeys.iniciais!.rounds[skillId][i];
    expect(r.item).toBe([1, 2, 3, 2, 3][i]);
    const correct = skills.find((s) => s.id === skillId)!.items[r.item].correct;
    if (i === 0) {
      act({ type: 'hint', skillId, round: i, day: now });
      a = restore(JSON.parse(JSON.stringify(a)));
    }
    act({ type: 'answer', skillId, round: i, day: now, answer: correct });
    const rounds = a.journeys.iniciais!.rounds[skillId];
    expect(independent(rounds[i])).toBe(i !== 0);
    const next = plusDays(now, gap);
    expect(reviewDate(rounds)).toBe(next);
    expect(evolve(a, { type: 'open', skillId, day: plusDays(next, -1) })).toBe(a);
    expect(planFor(a.journeys.iniciais, 'iniciais', next)[0].status).toBe('revisar');
    expect(restore(a)).toEqual(a);
    now = next;
  }
  expect(plusDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(plusDays('2026-12-31', 1)).toBe('2027-01-01');
  const report = reportData(a, {}, 'iniciais', now);
  expect(report.unaided).toBe(4);
  expect(report.supported).toBe(1);
  expect(report.reviews).toBe(1);
});
test('um erro retomado em outra sessão não se converte em acerto independente; segunda checagem não duplica evidência', () => {
  let a = evolve(baseline(), { type: 'open', skillId, day });
  const wrong: Action = { type: 'answer', skillId, day, round: 0, answer: 0 };
  a = evolve(a, wrong);
  a = restore(a);
  expect(evolve(a, wrong)).toBe(a);
  a = evolve(a, { ...wrong, answer: 1 });
  expect(a.journeys.iniciais!.rounds[skillId][0].tries).toEqual([0, 1]);
  expect(evolve(a, { ...wrong, answer: 1 })).toBe(a);
  expect(reviewDate(a.journeys.iniciais!.rounds[skillId])).toBe('2026-11-28');
  expect(reportData(a, {}, 'iniciais', day).supported).toBe(1);
});
test('montagens exigem as duas condições; abrir material e concluir leitura antiga não inventam respostas', () => {
  let a = emptyAtlas();
  const m = missions[0];
  expect(solves(m, 6, 2)).toBe(false);
  expect(solves(m, 4, 3)).toBe(true);
  const act: Action = { type: 'experiment', mission: m.id, a: 4, b: 3, day };
  a = evolve(a, act);
  expect(evolve(a, { ...act, a: 3, b: 4 })).toBe(a);
  expect(Object.keys(a.labRecords)).toEqual([m.id]);
  expect(solves(missions[3], 180, 0)).toBe(true);
  expect(solves(missions[3], 181, 0)).toBe(false);
  const r = reportData(a, { 'mundo-das-folhas': { page: 2, done: true } }, 'iniciais', day);
  expect(r.completed).toBe(1);
  expect(r.unaided + r.supported).toBe(0);
  expect(r.books[0].outcome).toBe('Conclusão sem tentativas registradas');
  expect(r.experiments).toHaveLength(1);
  expect(reportData(a, {}, 'medio', day).experiments).toHaveLength(0);
});
test('recuperação descarta rascunhos inválidos isoladamente, sem perder outras etapas ou evidências válidas', () => {
  let a: Atlas = baseline();
  a = evolve(a, { type: 'start', stage: 'medio', day });
  a = evolve(a, { type: 'checkpoint', skillId: 'interpretar-refracao', answer: 0, day });
  const dirty = JSON.parse(JSON.stringify(a));
  dirty.journeys.iniciais.rounds[skillId] = [
    { item: 1, started: day, finished: day, tries: [0], hint: false },
  ];
  dirty.journeys.finais = { started: '2026-02-30', answers: {} };
  dirty.labRecords['meia-volta'] = { day, a: 270, b: 0 };
  dirty.bookChecks['terra-em-movimento'] = { day, tries: [0, 2] };
  const clean = restore(dirty);
  expect(mapped(clean.journeys.iniciais, 'iniciais')).toBe(true);
  expect(clean.journeys.iniciais!.rounds[skillId]).toBeUndefined();
  expect(clean.journeys.finais).toBeUndefined();
  expect(clean.journeys.medio).toEqual(a.journeys.medio);
  expect(clean.labRecords).toEqual({});
  expect(clean.bookChecks).toEqual({});
  expect(restore(null)).toEqual(emptyAtlas());
});
