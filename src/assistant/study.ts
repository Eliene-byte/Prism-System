import { getLesson, type StageId } from '../content';
import { findSkill } from '../learning/curriculum';
import { lessonHref, pathHref } from '../navigation';
import { schoolHref } from '../school/model';
import { reasonFor, type Reason, type Evidence } from '../trail/evidence';

// Public chapter/focus labels, NOT the assessment/practice item bank. Each focus
// links to an actual resource; two Atlas-only skills don't imply a school result.
const entries = [
  ['asas', 'pares', 'Reconhecer pares e espelhos', 'formar-pares'],
  ['asas', 'padrao', 'Descobrir a unidade que se repete', 'continuar-padroes'],
  ['asas', '', 'Contar sem repetir', 'contar-marcas'],
  ['folhas', 'observar', 'Separar observação e explicação', 'observar-folhas'],
  ['folhas', 'comparar', 'Comparar registros de folhas', 'observar-folhas'],
  ['medidas', 'contorno', 'Medir o contorno', 'medir-contorno'],
  ['medidas', 'superficie', 'Comparar superfícies', 'comparar-superficies'],
  ['terra', '', 'Explicar o dia e a noite', 'explicar-dia-noite'],
  ['terra', 'modelo', 'Interpretar iluminação e modelo', 'testar-um-modelo'],
  ['terra', 'giro', 'Relacionar ângulo e tempo', 'relacionar-giro-tempo'],
  ['luz', 'indice', 'Relacionar índice e propagação', 'interpretar-refracao'],
  ['luz', 'espectro', 'Distinguir refração e dispersão', 'explicar-dispersao'],
  ['coluna', 'datar', 'Delimitar o que a fonte permite datar', 'ler-fontes'],
  ['coluna', 'fontes', 'Cruzar testemunhos independentes', 'ler-fontes'],
];
export const topics = entries.map(([chapter, focus, label, id]) => {
  const skill = findSkill(id)!;
  return { id: focus || id, chapter, focus, label, skill, lesson: getLesson(skill.lesson) };
});
export type Topic = (typeof topics)[number];
export const levels = {
  base: {
    label: 'Passo a passo',
    instruction:
      'Use linguagem simples, uma ideia por vez e um exemplo concreto. Faça uma pergunta curta para conferir a compreensão.',
  },
  consolidar: {
    label: 'Uma pista',
    instruction:
      'Dê uma pista curta sem resolver tudo. Convide a pessoa a explicar o próximo passo.',
  },
  desafio: {
    label: 'Mais desafio',
    instruction:
      'Proponha uma aplicação em contexto novo. Peça uma justificativa antes de oferecer a resolução.',
  },
};
export type Level = keyof typeof levels;
export const validLevel = (s: unknown): s is Level =>
  typeof s === 'string' && Object.hasOwn(levels, s);
export type Preferences = { topic: string | null; level: Level | null; web: boolean };
export function restorePrefs(raw: unknown): Preferences {
  const p = raw as Preferences | null;
  return {
    topic: topics.find((t) => t.id === p?.topic)?.id ?? null,
    level: validLevel(p?.level) ? p.level : null,
    web: p?.web !== false,
  };
}
export function topicReason(topic: Topic, e: Evidence): Reason {
  const same = (r: { capitulo: string; foco: string | null }) =>
    r.capitulo === topic.chapter && !!topic.focus && r.foco === topic.focus;
  return reasonFor(topic.skill, {
    ...e,
    escola: e.escola && {
      ...e.escola,
      pontos_devolvidos: e.escola.pontos_devolvidos.filter(same),
      treinos_individuais: e.escola.treinos_individuais.filter(same),
    },
  });
}
export function suggestion(stage: StageId, e: Evidence) {
  const order: Reason[] = [
    'revisar',
    'escolar',
    'apoio',
    'sondagem',
    'continuar',
    'desafio',
    'explorar',
  ];
  const ranked = topics
    .filter((t) => t.skill.stage === stage)
    .map((t) => {
      const reason = topicReason(t, e),
        score = e.escola?.pontos_devolvidos.find(
          (r) => r.capitulo === t.chapter && r.foco === t.focus,
        );
      return {
        t,
        rank: order.indexOf(reason),
        ratio: reason === 'escolar' && score?.possiveis ? score.obtidos / score.possiveis : 1,
      };
    });
  return ranked.sort((a, b) => a.rank - b.rank || a.ratio - b.ratio)[0].t;
}
export const suggestedLevel = (r: Reason): Level =>
  r === 'desafio'
    ? 'desafio'
    : ['escolar', 'apoio', 'sondagem'].includes(r)
      ? 'base'
      : 'consolidar';
export const practiceLink = (topic: Topic, level: Level, pupil: boolean) =>
  pupil && topic.focus
    ? {
        label: 'Abrir treino do capítulo',
        href:
          schoolHref('praticar/' + topic.chapter) +
          '?foco=' +
          topic.focus +
          '&modo=' +
          (level === 'desafio' ? 'desafio' : 'essencial'),
      }
    : { label: 'Praticar no Atlas', href: pathHref(topic.skill.stage, topic.skill.id) };
export const readingLink = (topic: Topic) => lessonHref(topic.skill.lesson, 1);
