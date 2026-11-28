import { lessons, type StageId } from '../content';
import { skills, type Skill } from '../learning/curriculum';
import { independent, reviewDate, type Atlas } from '../learning/engine';
import { missions } from '../learning/experiments';
import type { RecordOfReading } from '../useReading';

export type SchoolEvidence = {
  stages: StageId[];
  participation: { propostas: number; entregas: number; devolutivas: number };
  scores: { chapter: string; focus: string | null; items: number; got: number; max: number }[];
  practice: { chapter: string; focus: string; started: number; finished: number; review: number }[];
  organizer: { blocks: number; done: number; review: number };
};

// This is the only projection used in a provider request. Don't take a whole
// Shelf, Campus or school receipt here. Omit unobserved records, not mark them wrong.
export function summarize(
  progress: Record<string, RecordOfReading>,
  atlas: Atlas,
  today: string,
  school: SchoolEvidence | null,
) {
  return {
    cadernos: lessons.flatMap((l) => {
      const p = progress[l.id],
        tries = atlas.bookChecks[l.id]?.tries;
      return p || tries
        ? [
            {
              caderno: l.id,
              pagina: p ? p.page + 1 : null,
              concluido: p?.done === true,
              questao: !tries
                ? null
                : tries.at(-1) !== l.correct
                  ? 'em tentativa'
                  : tries.length === 1
                    ? 'sem pista'
                    : 'com apoio',
            },
          ]
        : [];
    }),
    atlas: skills.flatMap((s) => {
      const j = atlas.journeys[s.stage],
        answer = j?.answers[s.id];
      if (answer === undefined) return [];
      const rounds = j?.rounds[s.id] || [],
        due = reviewDate(rounds);
      return [
        {
          habilidade: s.id,
          sondagem:
            answer === -1 ? 'ainda não sei' : answer === s.items[0].correct ? 'acertou' : 'retomar',
          sem_apoio: rounds.filter(independent).length,
          com_apoio: rounds.filter((r) => r.finished && !independent(r)).length,
          em_andamento: rounds.some((r) => !r.finished),
          revisao_disponivel: !!due && due <= today,
        },
      ];
    }),
    montagens: missions.filter((m) => atlas.labRecords[m.id]).map((m) => m.id),
    escola: school
      ? {
          participacao: {
            propostas: school.participation.propostas,
            entregas: school.participation.entregas,
            devolutivas: school.participation.devolutivas,
          },
          pontos_devolvidos: school.scores.map((s) => ({
            capitulo: s.chapter,
            foco: s.focus,
            questoes: s.items,
            obtidos: s.got,
            possiveis: s.max,
          })),
          treinos_individuais: school.practice.map((s) => ({
            capitulo: s.chapter,
            foco: s.focus,
            iniciados: s.started,
            concluidos: s.finished,
            retomar: s.review,
          })),
          organizador: {
            blocos: school.organizer.blocks,
            feitos: school.organizer.done,
            rever: school.organizer.review,
          },
        }
      : null,
  };
}
export type Evidence = ReturnType<typeof summarize>;
// A chapter can cover more than one Atlas skill. A chapter-only grade is not a skill grade.
const focusMap: Record<string, [string, string[]]> = {
  'formar-pares': ['asas', ['pares']],
  'contar-marcas': ['asas', []],
  'continuar-padroes': ['asas', ['padrao']],
  'observar-folhas': ['folhas', ['observar', 'comparar']],
  'medir-contorno': ['medidas', ['contorno']],
  'comparar-superficies': ['medidas', ['superficie']],
  'explicar-dia-noite': ['terra', ['giro']],
  'testar-um-modelo': ['terra', ['modelo']],
  'relacionar-giro-tempo': ['terra', ['giro']],
  'interpretar-refracao': ['luz', ['indice']],
  'explicar-dispersao': ['luz', ['espectro']],
  'ler-fontes': ['coluna', ['datar', 'fontes']],
};
export const reasons = {
  revisar: 'Há uma revisão disponível no Atlas.',
  apoio: 'Uma prática registrada usou apoio ou pediu retomada.',
  sondagem: 'A sondagem deixou esta ideia para retomar.',
  escolar: 'A devolutiva neste foco sugere começar pela base.',
  desafio:
    'Há uma resolução sem pista no material relacionado ou uma devolutiva favorável neste foco.',
  continuar: 'Você já começou a explorar este material.',
  explorar:
    'Sem indicação específica neste foco: a sessão serve para explorar, não para atribuir uma dificuldade.',
};
export type Reason = keyof typeof reasons;
export function reasonFor(s: Skill, evidence: Evidence): Reason {
  const a = evidence.atlas.find((a) => a.habilidade === s.id),
    b = evidence.cadernos.find((b) => b.caderno === s.lesson);
  const [chapter, focuses] = focusMap[s.id];
  const match = (r: { capitulo: string; foco: string | null }) =>
    r.capitulo === chapter && !!r.foco && focuses.includes(r.foco);
  const scores = evidence.escola?.pontos_devolvidos.filter(match) || [];
  if (a?.revisao_disponivel) return 'revisar';
  if (scores.some((r) => r.possiveis > 0 && r.obtidos / r.possiveis < 0.6)) return 'escolar';
  if (
    a?.com_apoio ||
    b?.questao === 'com apoio' ||
    evidence.escola?.treinos_individuais.some((r) => match(r) && r.retomar)
  )
    return 'apoio';
  if (a && a.sondagem !== 'acertou' && !a.sem_apoio) return 'sondagem';
  if (
    a?.sem_apoio ||
    b?.questao === 'sem pista' ||
    scores.some((r) => r.possiveis > 0 && r.obtidos / r.possiveis >= 0.9)
  )
    return 'desafio';
  if (
    a ||
    b ||
    scores.length ||
    (s.lab && missions.some((m) => m.lab === s.lab && evidence.montagens.includes(m.id)))
  )
    return 'continuar';
  return 'explorar';
}
