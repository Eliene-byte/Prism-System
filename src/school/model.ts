import { getStage, type StageId } from '../content';
import type { Rhythm } from './community';
import { lessonHref, labHref } from '../navigation';
export type Role = 'coordenacao' | 'docente' | 'estudante' | 'familia';
export type User = { id: string; name: string; role: Role; year?: string; noClass?: true };
export type Person = User & { classIds: string[] };
export type Classroom = { id: string; name: string; stage: StageId; year?: string | null };
export type Kind = 'aula' | 'tarefa' | 'prova' | 'simulado';
export type Phase = 'rascunho' | 'agendada' | 'aberta' | 'encerrada';
export type Question = {
  id: string;
  reference?: string;
  kind: 'objetiva' | 'aberta';
  subject: string;
  skill: string;
  prompt: string;
  choices: string[];
  correct?: number | null;
  guide?: string;
  explanation?: string;
};
export type BankItem = Question & { stage: StageId; source: string };
export type Work = {
  id: string;
  classId: string;
  kind: Kind;
  phase: Phase;
  title: string;
  plan: string;
  resource: string;
  sequence?: string[];
  chapter: string;
  place: string;
  opens: string;
  due: string;
  count: number;
  total: number;
  items: (Question & { points: number })[];
};
export type Answer = number | string | null;
export type Attempt = {
  workId: string;
  studentId: string;
  submitted: string | null;
  updated: string;
  released: string | null;
  answers: Answer[];
  earned: (number | null)[];
  note: string;
  itemNotes?: string[];
};
export type Campus = {
  me: User;
  school: { code: string; name: string; demo: boolean };
  today: string;
  classes: Classroom[];
  people: Person[];
  works: Work[];
  attempts: Attempt[];
  bank: BankItem[];
  rhythm?: Rhythm;
  unread?: number;
  invites?: { id: string; target: string; role: Role; expires: number }[];
  links: { parent: string; child: string }[];
};
export const roles: Record<Role, string> = {
  coordenacao: 'Coordenação',
  docente: 'Docente',
  estudante: 'Estudante',
  familia: 'Família',
};
export const kinds: Record<Kind, string> = {
  aula: 'Plano de aula',
  tarefa: 'Tarefa',
  prova: 'Prova',
  simulado: 'Simulado',
};
export const phases: Record<Phase, string> = {
  rascunho: 'Rascunho',
  agendada: 'Agendada',
  aberta: 'Aberta',
  encerrada: 'Encerrada',
};
export const staff = (u: User) => u.role === 'docente' || u.role === 'coordenacao';
export const schoolHref = (path = '') => `#/escola${path ? '/' + path : ''}`;
export const materials: Record<string, { title: string; href: string }> = {
  folhas: {
    title: 'Caderno · O mundo das folhas',
    href: lessonHref('mundo-das-folhas'),
  },
  medidas: {
    title: 'Caderno · Formas e medidas',
    href: lessonHref('formas-e-medidas'),
  },
  terra: {
    title: 'Caderno · Uma Terra em movimento',
    href: lessonHref('terra-em-movimento'),
  },
  coluna: {
    title: 'Caderno · O que uma coluna conta?',
    href: lessonHref('memoria-da-coluna'),
  },
  luz: {
    title: 'Caderno · O caminho da luz',
    href: lessonHref('caminho-da-luz'),
  },
  asas: {
    title: 'Caderno · O desenho das asas',
    href: lessonHref('desenho-das-asas'),
  },
  horta: { title: 'Laboratório · A horta em malha', href: labHref('horta') },
  rotacao: {
    title: 'Laboratório · Um planeta em rotação',
    href: labHref('rotacao'),
  },
};
export const addDay = (d: string, n: number) => {
  const t = new Date(d + 'T12:00:00Z');
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};
export const monday = (d: string) => addDay(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7));
export const shortDate = (d: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'short',
    timeZone: d.length === 10 ? 'UTC' : 'America/Sao_Paulo',
  }).format(new Date(d.length === 10 ? d + 'T12:00:00Z' : d));
export const fmt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
export const grade = (a: Attempt) => a.earned.reduce<number>((sum, x) => sum + (x ?? 0), 0);
export const className = (s: Campus, id: string) =>
  s.classes.find((c) => c.id === id)?.name || 'Turma';
export const personName = (s: Campus, id: string) =>
  s.people.find((p) => p.id === id)?.name || 'Estudante';
export const roster = (s: Campus, cid: string) =>
  s.people.filter((p) => p.role === 'estudante' && p.classIds.includes(cid));
export function statusFor(s: Campus, w: Work, person = s.me.id) {
  const a = s.attempts.find((x) => x.workId === w.id && x.studentId === person);
  return a?.released
    ? 'Devolvida'
    : a?.submitted
      ? 'Entregue'
      : a
        ? 'Em andamento'
        : phases[w.phase];
}
export const classCaption = (c: Classroom) => `${c.name} · ${getStage(c.stage).name}`;
export type Result = {
  id?: string;
  invite?: string;
  expires?: number;
  me?: User;
};
export type Act = (
  path: string,
  data: Record<string, unknown>,
  done?: (result: Result) => void,
) => Promise<boolean>;
export async function api<T>(
  path = '',
  data?: Record<string, unknown>,
  signal?: AbortSignal,
  viewer?: string,
): Promise<T> {
  const res = await fetch(`/api/escola${path}`, {
    method: data ? 'POST' : 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      ...(data ? { 'Content-Type': 'application/json', 'X-Prisma-Escola': '1' } : {}),
      ...(viewer ? { 'X-Prisma-Pessoa': viewer } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
    signal,
  }).catch((error: unknown) => {
    if (signal?.aborted) throw error;
    throw new Error(
      'Não foi possível confirmar a resposta da escola. Confira a conexão e consulte os dados novamente.',
    );
  });
  const body = await res.json().catch(() => ({
    error: 'A escola não respondeu como esperado. Atualize a página e tente novamente.',
  }));
  // A role may be revoked without changing the account id. Refresh the session
  // for both identity mismatches and lost permission; /sessao itself has no viewer.
  if (viewer && (res.status === 401 || res.status === 403) && !signal?.aborted)
    window.dispatchEvent(new Event('prisma:conferir-sessao'));
  if (!res.ok || body.error)
    throw Object.assign(new Error(body.error || 'Não foi possível acessar a escola.'), {
      status: res.status,
    });
  return body;
}
export function csvFile(name: string, rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    const str = String(v);
    return '"' + (/^[\s]*[=+@\-]/.test(str) ? "'" : '') + str.replaceAll('"', '""') + '"';
  };
  const url = URL.createObjectURL(
    new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(';')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
