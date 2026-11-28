import { lessons, stages, type StageId } from '../content';
import { findSkill, stageSkills, type Skill } from './curriculum';
import { missions, solves } from './experiments';

export type Round = {
  item: 1 | 2 | 3;
  started: string;
  tries: number[];
  hint: boolean;
  finished: string | null;
};
export type Journey = {
  started: string;
  answers: Record<string, number>;
  rounds: Record<string, Round[]>;
};
export type LabRecord = { day: string; a: number; b: number };
export type BookCheck = { tries: number[]; day: string };
export type Atlas = {
  version: 1;
  bookChecks: Record<string, BookCheck>;
  current: StageId | null;
  journeys: Partial<Record<StageId, Journey>>;
  labRecords: Record<string, LabRecord>;
};
export const emptyAtlas = (): Atlas => ({
  version: 1,
  bookChecks: {},
  current: null,
  journeys: {},
  labRecords: {},
});
export const dayKey = (date = new Date()) =>
  `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export function plusDays(day: string, n: number) {
  const d = new Date(day + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
export const displayDay = (day: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(day + 'T12:00:00'));
const isDay = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && dayKey(new Date(v + 'T12:00:00')) === v;
const isChoice = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 3;
export const answered = (j: Journey | undefined, stage: StageId) =>
  stageSkills(stage).filter((s) => j?.answers[s.id] !== undefined).length;
export const mapped = (j: Journey | undefined, stage: StageId) =>
  !!j && answered(j, stage) === stageSkills(stage).length;
export const independent = (r: Round) => !!r.finished && !r.hint && r.tries.length === 1;
export function reviewDate(rounds: Round[]): string | null {
  let gap = 0,
    last = '';
  for (const round of rounds) {
    if (!round.finished) continue;
    gap = !independent(round) ? 1 : gap < 3 ? 3 : gap < 7 ? 7 : 14;
    last = round.finished;
  }
  return last ? plusDays(last, gap) : null;
}
export type StopStatus = 'revisar' | 'retomar' | 'reforcar' | 'aplicar' | 'agendado';
export type Stop = {
  skill: Skill;
  status: StopStatus;
  rounds: Round[];
  due: string | null;
};
export const statusLabels: Record<StopStatus, string> = {
  revisar: 'Revisão disponível',
  retomar: 'Em andamento',
  reforcar: 'Estudar primeiro',
  aplicar: 'Aplicar em outro contexto',
  agendado: 'Revisão agendada',
};
export function planFor(j: Journey | undefined, stage: StageId, today: string): Stop[] {
  if (!j || !mapped(j, stage)) return [];
  const order: StopStatus[] = ['revisar', 'retomar', 'reforcar', 'aplicar', 'agendado'];
  return stageSkills(stage)
    .map((skill): Stop => {
      const rounds = j.rounds[skill.id] || [],
        last = rounds.at(-1),
        due = reviewDate(rounds);
      const status: StopStatus =
        last && !last.finished
          ? 'retomar'
          : due
            ? due <= today
              ? 'revisar'
              : 'agendado'
            : j.answers[skill.id] === skill.items[0].correct
              ? 'aplicar'
              : 'reforcar';
      return { skill, status, rounds, due };
    })
    .sort(
      (a, b) =>
        order.indexOf(a.status) - order.indexOf(b.status) ||
        (a.due || '').localeCompare(b.due || ''),
    );
}
export type Action =
  | { type: 'start'; stage: StageId; day: string }
  | { type: 'checkpoint'; skillId: string; answer: number; day: string }
  | { type: 'open'; skillId: string; day: string }
  | {
      type: 'hint' | 'answer';
      skillId: string;
      round: number;
      answer?: number;
      day: string;
    }
  | { type: 'book'; lesson: string; answer: number; day: string }
  | { type: 'experiment'; mission: string; a: number; b: number; day: string };

export function evolve(state: Atlas, action: Action): Atlas {
  if (!isDay(action.day)) return state;
  if (action.type === 'book') {
    const lesson = lessons.find((l) => l.id === action.lesson);
    if (!lesson || !isChoice(action.answer)) return state;
    const tries = state.bookChecks[lesson.id]?.tries || [];
    if (tries.includes(lesson.correct) || tries.includes(action.answer)) return state;
    return {
      ...state,
      bookChecks: {
        ...state.bookChecks,
        [lesson.id]: { tries: [...tries, action.answer], day: action.day },
      },
    };
  }
  if (action.type === 'experiment') {
    const m = missions.find((m) => m.id === action.mission);
    if (!m || state.labRecords[m.id] || !solves(m, action.a, action.b)) return state;
    return {
      ...state,
      labRecords: {
        ...state.labRecords,
        [m.id]: { day: action.day, a: action.a, b: action.b },
      },
    };
  }
  if (action.type === 'start') {
    if (!stages.some((s) => s.id === action.stage)) return state;
    if (state.journeys[action.stage])
      return state.current === action.stage ? state : { ...state, current: action.stage };
    return {
      ...state,
      current: action.stage,
      journeys: {
        ...state.journeys,
        [action.stage]: { started: action.day, answers: {}, rounds: {} },
      },
    };
  }
  const skill = findSkill(action.skillId);
  if (!skill) return state;
  const j = state.journeys[skill.stage];
  if (!j) return state;
  const save = (next: Journey): Atlas => ({
    ...state,
    current: skill.stage,
    journeys: { ...state.journeys, [skill.stage]: next },
  });
  if (action.type === 'checkpoint') {
    const next = stageSkills(skill.stage).find((s) => j.answers[s.id] === undefined);
    if (next?.id !== skill.id || (!isChoice(action.answer) && action.answer !== -1)) return state;
    return save({ ...j, answers: { ...j.answers, [skill.id]: action.answer } });
  }
  if (!mapped(j, skill.stage)) return state;
  const rounds = j.rounds[skill.id] || [],
    last = rounds.at(-1);
  const withRounds = (r: Round[]) => save({ ...j, rounds: { ...j.rounds, [skill.id]: r } });
  if (action.type === 'open') {
    if (last && (!last.finished || reviewDate(rounds)! > action.day)) return state;
    const item = !last ? 1 : last.item === 2 ? 3 : 2;
    return withRounds([
      ...rounds,
      { item, started: action.day, hint: false, tries: [], finished: null },
    ]);
  }
  if (!last || last.finished || action.round !== rounds.length - 1) return state;
  if (action.type === 'hint')
    return last.hint ? state : withRounds([...rounds.slice(0, -1), { ...last, hint: true }]);
  if (!isChoice(action.answer) || last.tries.includes(action.answer)) return state;
  return withRounds([
    ...rounds.slice(0, -1),
    {
      ...last,
      tries: [...last.tries, action.answer],
      finished: action.answer === skill.items[last.item].correct ? action.day : null,
    },
  ]);
}

const record = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
// Validate each stage independently. A corrupt draft must not discard another stage's work.
export function restore(raw: unknown): Atlas {
  const data = record(raw),
    state = emptyAtlas();
  if (data.version !== 1) return state;
  state.current = stages.find((s) => s.id === data.current)?.id || null;
  for (const stage of stages) {
    const src = record(record(data.journeys)[stage.id]);
    if (!isDay(src.started)) continue;
    const j: Journey = { started: src.started, answers: {}, rounds: {} };
    state.journeys[stage.id] = j;
    for (const skill of stageSkills(stage.id)) {
      const n = record(src.answers)[skill.id];
      if (!isChoice(n) && n !== -1) break;
      j.answers[skill.id] = n;
    }
    if (!mapped(j, stage.id)) continue;
    for (const skill of stageSkills(stage.id)) {
      const list = record(src.rounds)[skill.id];
      if (!Array.isArray(list)) continue;
      const validated: Round[] = [];
      for (const value of list) {
        const r = record(value),
          prev = validated.at(-1);
        const expected = !prev ? 1 : prev.item === 2 ? 3 : 2;
        if (
          r.item !== expected ||
          !isDay(r.started) ||
          typeof r.hint !== 'boolean' ||
          !Array.isArray(r.tries) ||
          r.tries.length > 3 ||
          !r.tries.every(isChoice) ||
          new Set(r.tries).size !== r.tries.length
        )
          break;
        if (prev && (!prev.finished || r.started < reviewDate(validated)!)) break;
        const correct = skill.items[expected].correct,
          tries = r.tries as number[];
        if (tries.slice(0, -1).includes(correct)) break;
        const finished = r.finished;
        if (tries.at(-1) === correct ? !isDay(finished) || finished < r.started : finished !== null)
          break;
        validated.push({
          item: expected,
          started: r.started,
          tries: [...tries],
          hint: r.hint,
          finished: finished as string | null,
        });
      }
      if (validated.length) j.rounds[skill.id] = validated;
    }
  }
  for (const lesson of lessons) {
    const r = record(record(data.bookChecks)[lesson.id]);
    if (
      isDay(r.day) &&
      Array.isArray(r.tries) &&
      r.tries.length > 0 &&
      r.tries.length <= 3 &&
      r.tries.every(isChoice) &&
      new Set(r.tries).size === r.tries.length &&
      !r.tries.slice(0, -1).includes(lesson.correct)
    )
      state.bookChecks[lesson.id] = { tries: [...r.tries], day: r.day };
  }
  for (const m of missions) {
    const r = record(record(data.labRecords)[m.id]);
    if (isDay(r.day) && typeof r.a === 'number' && typeof r.b === 'number' && solves(m, r.a, r.b))
      state.labRecords[m.id] = { day: r.day, a: r.a, b: r.b };
  }
  return state;
}
