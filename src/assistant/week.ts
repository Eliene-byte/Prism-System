import { formats, goals, weekdays, type Prefs } from '../school/community';
import { record, words } from './artifacts';
import type { AIMessage } from './provider';
export const weekPath = '/assistente/semana';
export type Brief = {
  expected: string;
  data: {
    today: string;
    exists: boolean;
    prefs: Prefs;
    subjects: string[];
    days: { date: string; weekday: number; locked: number }[];
  };
};
export type Proposal = {
  prefs: Prefs;
  blocks: { date: string; title: string; instruction: string; minutes: number }[];
};
export function weekMessages(ask: string, data: Brief['data']): AIMessage[] {
  return [
    {
      role: 'system',
      content:
        'Você prepara uma proposta para a semana do próprio estudante. Apenas JSON completo, sem Markdown. Formato: {"prefs":{"minutes":[20,20,20,20,20,0,0],"goal":"equilibrar","format":"variar","subjects":[]},"blocks":[]}. minutes: disponibilidade de segunda (índice 0) a domingo (6); cada dia aceita 0,10,15,20,30,45,60 min, ao menos um dia ativo. goal=equilibrar|retomar|aplicar; format=variar|ler|praticar. subjects: somente prioridades escolares da lista subjects. Mantenha todas as preferências não afetadas pelo pedido. Não copie os valores do exemplo. Para um assunto livre ou atividade específica, acrescente até 3 reservas pessoais em blocks: {"date":"AAAA-MM-DD","minutes":15,"title":"título curto","instruction":"uma atividade concreta, já escrita"}. Use só datas em days a partir de today e durações permitidas >0. Em cada data a soma de locked (tempo protegido) e novas reservas não pode superar minutes[weekday]. Não duplique a mesma reserva. Para mudanças só de ritmo, use blocks: []. Não invente entregas, notas ou vínculos. Não diga que já alterou nada.',
    },
    { role: 'user', content: JSON.stringify({ pedido: ask, semana: data }) },
  ];
}
const allowed = [0, 10, 15, 20, 30, 45, 60];
export function readProposal(v: unknown, d: Brief['data']): Proposal {
  const bad = () =>
    new Error(
      'A IA devolveu uma proposta inválida. Seu plano não mudou. Tente um pedido mais específico.',
    );
  if (!record(v) || !record(v.prefs) || !Array.isArray(v.blocks) || v.blocks.length > 3)
    throw bad();
  const p = v.prefs;
  if (
    !Array.isArray(p.minutes) ||
    p.minutes.length !== 7 ||
    !p.minutes.some(Boolean) ||
    !p.minutes.every((m) => allowed.includes(m)) ||
    typeof p.goal !== 'string' ||
    !Object.hasOwn(goals, p.goal) ||
    typeof p.format !== 'string' ||
    !Object.hasOwn(formats, p.format) ||
    !Array.isArray(p.subjects) ||
    !p.subjects.every((x) => d.subjects.includes(x)) ||
    new Set(p.subjects).size !== p.subjects.length
  )
    throw bad();
  const prefs: Prefs = {
    minutes: p.minutes,
    goal: p.goal as Prefs['goal'],
    format: p.format as Prefs['format'],
    subjects: p.subjects,
  };
  const blocks = v.blocks.map((b) => {
    if (
      !record(b) ||
      typeof b.date !== 'string' ||
      !d.days.some((x) => x.date === b.date && x.date >= d.today) ||
      typeof b.minutes !== 'number' ||
      !allowed.includes(b.minutes) ||
      !b.minutes ||
      !words(b.title, 100, 2) ||
      !words(b.instruction, 360, 4)
    )
      throw bad();
    return {
      date: b.date,
      minutes: b.minutes,
      title: b.title.trim(),
      instruction: b.instruction.trim(),
    };
  });
  for (const day of d.days) {
    if (
      day.date >= d.today &&
      day.locked + blocks.filter((b) => b.date === day.date).reduce((n, b) => n + b.minutes, 0) >
        prefs.minutes[day.weekday]
    )
      throw new Error(
        `A proposta não cabe em ${weekdays[day.weekday].toLowerCase()}. O tempo reservado e os registros foram preservados. Peça outra distribuição.`,
      );
  }
  if (
    !blocks.length &&
    d.exists &&
    prefs.goal === d.prefs.goal &&
    prefs.format === d.prefs.format &&
    prefs.minutes.every((m, i) => m === d.prefs.minutes[i]) &&
    prefs.subjects.length === d.prefs.subjects.length &&
    prefs.subjects.every((s) => d.prefs.subjects.includes(s))
  )
    throw new Error(
      'A proposta repetiu seu plano atual. Nada foi alterado. Diga o que deseja mudar.',
    );
  return { prefs, blocks };
}
