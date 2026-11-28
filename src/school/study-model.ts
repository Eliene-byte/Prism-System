export const bands = {
  'sem-indicio': 'Sem devolutiva',
  reforcar: 'Preciso retomar',
  consolidar: 'Quase lá',
  ampliar: 'Pronto para ir além',
};
export const modes = { essencial: 'Treino de base', desafio: 'Ir além' };
export const comparisons = {
  consegui: 'Expliquei a ideia central',
  'em-parte': 'Expliquei uma parte',
  retomar: 'Quero retomar esta ideia',
};
export type Band = keyof typeof bands;
export type Mode = keyof typeof modes;
export type Comparison = keyof typeof comparisons;
export type ChapterRow = {
  chapter: string;
  classId: string;
  className: string;
  title: string;
  subject: string;
  lists: {
    id: string;
    title: string;
    place: string;
    submitted: boolean;
    released: boolean;
  }[];
  skills: { name: string; got: number; max: number }[];
  got: number;
  max: number;
  questions: number;
  full: number;
  partial: number;
  zero: number;
  band: Band;
  delivered: number;
  focusLabel: string | null;
  recommended: Mode;
  why: string;
};
export type Diagnosis = {
  key: string;
  kind: 'semana' | 'simulado';
  title: string;
  week: string;
  from: string;
  through: string;
  rows: ChapterRow[];
  totals: {
    assigned: number;
    submitted: number;
    released: number;
    full: number;
    partial: number;
    zero: number;
    got: number;
    max: number;
  };
  eligible: boolean;
};
export type Recall = {
  title: string;
  prompt: string;
  kind: 'objetiva' | 'aberta';
  choices: string[];
  answer: number | string | null;
  receipt?: { answer: number | string; got: number; max: number; note: string };
};
export type Unit = {
  recall: Recall | null;
  choice?: boolean;
  id: string;
  chapter: string;
  title: string;
  subject: string;
  classId: string;
  className: string;
  focus: string;
  band: Band;
  route: Mode;
  why: string;
  got: number;
  max: number;
  delivered: number;
  assigned: number;
  summary: string;
  day: string | null;
  first: 'leitura' | 'pratica' | 'filme';
  reviewed: boolean;
  sources: { id: string; title: string }[];
  series: { id: string; mode: Mode; finished: string | null }[];
};
export type EditionHead = {
  id: string;
  kind: 'semana' | 'simulado' | 'livre';
  title: string;
  week: string;
  created: string;
};
export type Edition = EditionHead & { units: Unit[]; exam: string | null };
export type StudyDesk = {
  report: Diagnosis;
  edition: { id: string } | null;
  previousEnrolment: boolean;
  history: EditionHead[];
  exams: { id: string; title: string; due: string }[];
};
export type Step = {
  prompt: string;
  kind: 'objetiva' | 'aberta';
  choices: string[];
  answer: string | number | null;
  hint: string | null;
  comparison: Comparison | null;
  solution?: string;
  correct?: number;
  independent?: boolean;
};
export type Series = {
  id: string;
  editionId: string;
  chapter: string;
  title: string;
  focus: string;
  classId: string;
  mode: Mode;
  version: number;
  finished: string | null;
  needsReview: boolean;
  steps: Step[];
};
