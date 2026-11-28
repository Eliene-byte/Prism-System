import type { StageId } from '../content';
import type { LabId } from './curriculum';
export type Mission = {
  id: string;
  lab: LabId;
  title: string;
  goal: string;
  target: [number, number];
  kind: 'bed' | 'angle';
  hint: string;
};
export const labs: Record<
  LabId,
  { title: string; subject: string; stage: StageId; lesson: string }
> = {
  horta: {
    title: 'A horta em malha',
    subject: 'Matemática',
    stage: 'iniciais',
    lesson: 'formas-e-medidas',
  },
  rotacao: {
    title: 'Um planeta em rotação',
    subject: 'Geografia',
    stage: 'finais',
    lesson: 'terra-em-movimento',
  },
};
export const missions: Mission[] = [
  {
    id: 'canteiro-12',
    lab: 'horta',
    title: 'Uma cerca de 14 metros',
    goal: 'Construa um canteiro com 12 m² de área e 14 m de perímetro.',
    kind: 'bed',
    target: [12, 14],
    hint: 'Procure dois números cujo produto seja 12. Depois, conte os quatro lados.',
  },
  {
    id: 'outra-cerca',
    lab: 'horta',
    title: 'Mesma área, outro contorno',
    goal: 'Mantenha 12 m² de área, mas faça a volta do canteiro medir 16 m.',
    kind: 'bed',
    target: [12, 16],
    hint: 'Compare um canteiro de formato mais alongado com outro quase quadrado.',
  },
  {
    id: 'horta-quadrada',
    lab: 'horta',
    title: 'Um quadrado na horta',
    goal: 'Construa um canteiro quadrado que use exatamente 20 m de cerca.',
    kind: 'bed',
    target: [25, 20],
    hint: 'Em um quadrado, os quatro lados têm a mesma medida. Divida a cerca em quatro partes iguais.',
  },
  {
    id: 'meia-volta',
    lab: 'rotacao',
    title: 'Do meio-dia à meia-noite',
    goal: 'A partir do meio-dia, leve o ponto A à meia-noite solar com meia-volta.',
    kind: 'angle',
    target: [180, 0],
    hint: 'A marca precisa chegar ao lado mais distante da fonte de luz.',
  },
  {
    id: 'quarto-de-volta',
    lab: 'rotacao',
    title: 'Na passagem para a noite',
    goal: 'Avance seis horas a partir do meio-dia e encontre a passagem do dia para a noite.',
    kind: 'angle',
    target: [90, 0],
    hint: 'Se uma volta vale 24 horas, seis horas correspondem a um quarto dela.',
  },
  {
    id: 'amanhecer',
    lab: 'rotacao',
    title: 'De volta à luz',
    goal: 'Percorra três quartos de volta a partir do meio-dia, chegando ao amanhecer seguinte.',
    kind: 'angle',
    target: [270, 0],
    hint: 'Passe pela meia-noite e continue até a marca voltar à fronteira da região iluminada.',
  },
];
export function validModel(m: Mission, a: number, b: number) {
  return (
    Number.isInteger(a) &&
    Number.isInteger(b) &&
    (m.kind === 'bed'
      ? a >= 1 && a <= 8 && b >= 1 && b <= 8
      : a >= 0 && a <= 360 && a % 15 === 0 && b === 0)
  );
}
export const solves = (m: Mission, a: number, b: number) =>
  validModel(m, a, b) &&
  (m.kind === 'bed' ? a * b === m.target[0] && 2 * (a + b) === m.target[1] : a === m.target[0]);
export function phase(angle: number) {
  const n = angle % 360;
  return n === 90 ? 'Anoitecer' : n === 270 ? 'Amanhecer' : n < 90 || n > 270 ? 'Dia' : 'Noite';
}
export const modelTime = (angle: number) => `${String((12 + angle / 15) % 24).padStart(2, '0')}:00`;
