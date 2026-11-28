import { getStage, orderedLessons, type Lesson } from '../content';
import type { StageFilter } from '../navigation';
import type { ReadingState } from '../useReading';
import { skills } from './curriculum';
import {
  displayDay,
  independent,
  reviewDate,
  type Atlas,
  type BookCheck,
  type Round,
} from './engine';
import { labs, missions, modelTime } from './experiments';

export function bookOutcome(check: BookCheck | undefined, lesson: Lesson, done: boolean) {
  if (!check) return done ? 'Conclusão sem tentativas registradas' : 'Sem resposta registrada';
  if (check.tries.at(-1) !== lesson.correct) return 'Em tentativa';
  return check.tries.length === 1 ? 'Primeira tentativa, sem pista' : 'Resolvida com apoio';
}
export function roundOutcome(r: Round) {
  return !r.finished
    ? 'Em andamento'
    : independent(r)
      ? 'Primeira tentativa, sem pista'
      : 'Resolvida com apoio';
}
export function reportData(
  state: Atlas,
  progress: ReadingState['shelf']['progress'],
  stage: StageFilter,
  today: string,
) {
  const inStage = (s: StageFilter) => stage === 'all' || s === stage;
  const books = orderedLessons
    .filter((l) => inStage(l.stage))
    .map((lesson) => {
      const check = state.bookChecks[lesson.id],
        p = progress[lesson.id];
      return {
        lesson,
        check,
        done: !!p?.done,
        reading: p?.done ? 'Concluído' : p ? `Página ${p.page + 1} de 3` : 'Não iniciado',
        outcome: bookOutcome(check, lesson, !!p?.done),
      };
    });
  const entries = skills
    .filter((s) => inStage(s.stage) && state.journeys[s.stage]?.answers[s.id] !== undefined)
    .map((skill) => {
      const j = state.journeys[skill.stage]!,
        answer = j.answers[skill.id],
        rounds = j.rounds[skill.id] || [],
        due = reviewDate(rounds);
      return {
        skill,
        answer,
        rounds,
        due,
        initial:
          answer === -1
            ? 'Ainda não sei'
            : answer === skill.items[0].correct
              ? 'Acertou'
              : 'A retomar',
      };
    });
  const experiments = missions
    .filter((m) => inStage(labs[m.lab].stage) && state.labRecords[m.id])
    .map((m) => {
      const r = state.labRecords[m.id];
      return {
        mission: m,
        day: r.day,
        model: m.kind === 'bed' ? `${r.a} m × ${r.b} m` : `${r.a}° · ${modelTime(r.a)}`,
      };
    });
  const finishedBooks = books.filter((b) => b.check?.tries.at(-1) === b.lesson.correct);
  const finishedRounds = entries.flatMap((e) => e.rounds.filter((r) => r.finished));
  const unaided =
    finishedBooks.filter((b) => b.check!.tries.length === 1).length +
    finishedRounds.filter(independent).length;
  return {
    books,
    entries,
    experiments,
    completed: books.filter((b) => b.done).length,
    unaided,
    supported: finishedBooks.length + finishedRounds.length - unaided,
    reviews: entries.filter((e) => e.due && e.due <= today).length,
  };
}
export type Report = ReturnType<typeof reportData>;
export function exportReport(report: Report, today: string) {
  const rows: string[][] = [
    [
      'Tipo',
      'Etapa',
      'Material ou habilidade',
      'Registro',
      'Data',
      'Tentativas distintas',
      'Pista ou nova tentativa',
      'Próxima revisão',
      'Detalhe',
    ],
  ];
  for (const b of report.books) {
    const prefix = [getStage(b.lesson.stage).name, b.lesson.title];
    rows.push(['Caderno', ...prefix, b.reading, '', '', '', '', '']);
    if (b.check)
      rows.push([
        'Questão do caderno',
        ...prefix,
        b.outcome,
        b.check.day,
        String(b.check.tries.length),
        b.check.tries[0] === b.lesson.correct ? 'Não' : 'Sim',
        '',
        '',
      ]);
  }
  for (const e of report.entries) {
    const prefix = [getStage(e.skill.stage).name, e.skill.title];
    rows.push([
      'Sondagem',
      ...prefix,
      e.initial,
      '',
      '',
      '',
      '',
      e.answer === -1 ? 'Ainda não sei' : e.skill.items[0].choices[e.answer],
    ]);
    e.rounds.forEach((r, i) =>
      rows.push([
        r.item === 1 ? 'Aplicação' : 'Revisão',
        ...prefix,
        roundOutcome(r),
        r.finished || r.started,
        String(r.tries.length),
        r.hint || r.tries.some((n) => n !== e.skill.items[r.item].correct) ? 'Sim' : 'Não',
        i === e.rounds.length - 1 ? e.due || '' : '',
        e.skill.items[r.item].prompt,
      ]),
    );
  }
  for (const e of report.experiments)
    rows.push([
      'Laboratório',
      getStage(labs[e.mission.lab].stage).name,
      e.mission.title,
      'Montagem conferida',
      e.day,
      '',
      '',
      '',
      e.model,
    ]);
  // Only authored strings, validated numbers and calendar dates. No names, notes or free text.
  const csv =
    '\ufeff' +
    rows.map((row) => row.map((v) => '"' + v.replaceAll('"', '""') + '"').join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })),
    a = document.createElement('a');
  a.href = url;
  a.download = `sistema-prisma-ficha-${today}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const dueLabel = (due: string | null, today: string) =>
  due === null ? 'Ainda não agendada' : due <= today ? 'Disponível agora' : displayDay(due);
