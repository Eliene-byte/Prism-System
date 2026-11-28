import type { Role } from './model';
export const goals = {
  equilibrar: 'Equilibrar a semana',
  retomar: 'Reforçar as bases',
  aplicar: 'Aplicar o que aprendi',
};
export const formats = {
  variar: 'Alternar leitura e prática',
  ler: 'Ler e explicar',
  praticar: 'Praticar e experimentar',
};
export const weekdays = [
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
  'Domingo',
];
export const weekday = (d: string) => (new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7;
export const rhythmKinds = {
  pessoal: 'Reserva pessoal',
  entrega: 'Entrega da turma',
  aula: 'Aula do professor',
  devolutiva: 'Devolutiva',
  leitura: 'Leitura',
  pratica: 'Exercício',
  atlas: 'Atlas',
  laboratorio: 'Laboratório',
  retomada: 'Segunda tentativa',
};
export type Prefs = {
  minutes: number[];
  goal: keyof typeof goals;
  subjects: string[];
  format: keyof typeof formats;
};
export type Block = {
  id: string;
  kind: keyof typeof rhythmKinds;
  target: 'atlas' | 'work' | 'material' | 'practice' | 'livre';
  ref: string;
  classId: string;
  title: string;
  subject: string;
  why: string;
  instruction: string;
  minutes: number;
  day: string;
  state: 'pendente' | 'rever' | 'feito';
  delivered?: boolean;
  follow?: string;
};
export type Week = { start: string; revision: number; tasks: Block[] };
export type Rhythm = {
  prefs: Prefs;
  subjects: string[];
  materials: { ref: string; title: string }[];
  plan: Week | null;
  history: { start: string; total: number; done: number }[];
};
export type TalkChannel = {
  key: string;
  name: string;
  role: 'turma' | 'docente' | 'estudante';
  classIds: string[];
  unread: number;
  lastAt: string | null;
  blocked: boolean;
  writable: boolean;
  restricted?: boolean;
};
export type Directory = { channels: TalkChannel[]; unread: number };
export type Message = {
  seq: number;
  author: string;
  name: string;
  role: Role;
  body: string;
  workId: string | null;
  workTitle: string | null;
  created: string;
  reported: boolean;
  hidden: boolean;
};
export type Thread = { messages: Message[]; more: boolean };
export const reasons = {
  desrespeito: 'Desrespeito ou intimidação',
  dados: 'Exposição de dados pessoais',
  outro: 'Outra preocupação',
};
export type ReviewDesk = {
  peers: boolean;
  reports: {
    seq: number;
    created: string;
    body: string;
    reason: keyof typeof reasons;
    author: string;
    reporter: string;
    place: string;
  }[];
  history: { seq: number; decision: 'acolhida' | 'mantida'; decided: string }[];
};
