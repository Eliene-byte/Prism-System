import { modeOfRecord, type AIMode } from '../assistant/aiMode';
import { getLesson, stages, type StageId } from '../content';
import { findSkill, stageSkills, type Skill } from '../learning/curriculum';
import { dayKey, plusDays } from '../learning/engine';
import { missions } from '../learning/experiments';
import { labHref, lessonHref, pathHref } from '../navigation';
import { reasonFor, reasons, type Evidence, type Reason } from './evidence';

export const goals = {
  equilibrar: 'Equilibrar as matérias',
  retomar: 'Retomar o que ficou difícil',
  aplicar: 'Aplicar em outra situação',
};
export type Settings = {
  stage: StageId;
  goal: keyof typeof goals;
  minutes: number;
  interval: number;
};
export type Entry = 'leitura' | 'pratica' | 'laboratorio';
export type Recall = 'recordar' | 'transferir';
export type Block = { habilidade: string; entrada: Entry; revisao: Recall };
export type Plan = {
  version: 1;
  id: string;
  start: string;
  origin: 'local' | 'horde';
  aiMode: AIMode | null;
  settings: Settings;
  blocks: (Block & { reason: Reason })[];
};
export const isDay = (s: unknown): s is string =>
  typeof s === 'string' && /^20\d\d-\d\d-\d\d$/.test(s) && dayKey(new Date(s + 'T12:00:00')) === s;
export const isUUID = (s: unknown): boolean =>
  typeof s === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
export const entriesFor = (s: Skill): Entry[] =>
  s.lab ? ['leitura', 'pratica', 'laboratorio'] : ['leitura', 'pratica'];
export function validateBlocks(value: unknown, stage: StageId): Block[] {
  const allowed = stageSkills(stage),
    seen = new Set<string>();
  const invalid = () =>
    new Error(
      'A resposta não formou uma trilha completa para esta etapa. Sua trilha anterior foi preservada.',
    );
  if (!Array.isArray(value) || value.length !== allowed.length) throw invalid();
  return value.map((b) => {
    const skill = allowed.find((s) => s.id === b?.habilidade);
    if (
      !skill ||
      seen.has(skill.id) ||
      !entriesFor(skill).includes(b.entrada) ||
      !['recordar', 'transferir'].includes(b.revisao)
    )
      throw invalid();
    seen.add(skill.id);
    return { habilidade: skill.id, entrada: b.entrada, revisao: b.revisao };
  });
}
export function localBlocks(settings: Settings, evidence: Evidence): Block[] {
  const priorities: Reason[] = [
    'revisar',
    'escolar',
    'apoio',
    'sondagem',
    'continuar',
    'explorar',
    'desafio',
  ];
  return stageSkills(settings.stage)
    .map((s) => ({ s, reason: reasonFor(s, evidence) }))
    .sort((a, b) => priorities.indexOf(a.reason) - priorities.indexOf(b.reason))
    .map(({ s, reason }) => {
      const apply = reason === 'desafio' || settings.goal === 'aplicar';
      return {
        habilidade: s.id,
        entrada: apply
          ? s.lab
            ? 'laboratorio'
            : 'pratica'
          : reason === 'revisar'
            ? 'pratica'
            : 'leitura',
        revisao: apply ? 'transferir' : 'recordar',
      };
    });
}
export function makePlan(
  settings: Settings,
  evidence: Evidence,
  blocks: Block[],
  start: string,
  aiMode?: AIMode,
): Plan {
  return {
    version: 1,
    id: crypto.randomUUID(),
    start,
    settings: { ...settings },
    origin: aiMode ? 'horde' : 'local',
    aiMode: aiMode || null,
    blocks: validateBlocks(blocks, settings.stage).map((b) => ({
      ...b,
      reason: reasonFor(findSkill(b.habilidade)!, evidence),
    })),
  };
}
export function restorePlan(raw: unknown): Plan | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Plan & { model?: unknown },
    s = p.settings,
    aiMode = modeOfRecord(p.aiMode, p.model);
  if (
    p.version !== 1 ||
    !isUUID(p.id) ||
    !isDay(p.start) ||
    !['local', 'horde'].includes(p.origin) ||
    (p.origin === 'horde' && !aiMode) ||
    !s ||
    !stages.some((x) => x.id === s.stage) ||
    !Object.hasOwn(goals, s.goal) ||
    ![10, 20, 30].includes(s.minutes) ||
    ![1, 2, 3].includes(s.interval)
  )
    return null;
  try {
    const blocks = validateBlocks(p.blocks, s.stage).map((b, i) => ({
      ...b,
      reason: p.blocks[i].reason,
    }));
    return blocks.every((b) => Object.hasOwn(reasons, b.reason))
      ? {
          version: 1,
          id: p.id,
          start: p.start,
          origin: p.origin,
          aiMode: p.origin === 'local' ? null : aiMode,
          settings: { stage: s.stage, goal: s.goal, minutes: s.minutes, interval: s.interval },
          blocks,
        }
      : null;
  } catch {
    return null;
  }
}

// Public materials only. No model-authored URLs, HTML, marks or free-text instructions.
const checks: Record<string, string> = {
  'formar-pares': 'Consigo mostrar quais marcas formam um par e como as reconheci.',
  'contar-marcas': 'Consigo conferir a contagem sem pular nem repetir uma marca.',
  'continuar-padroes': 'Consigo mostrar o grupo que se repete e prever a próxima peça.',
  'observar-folhas':
    'Consigo apontar dois detalhes verificáveis e separar uma hipótese de uma observação.',
  'medir-contorno': 'Consigo percorrer todos os lados uma vez e justificar a unidade do perímetro.',
  'comparar-superficies':
    'Consigo comparar duas áreas e explicar por que as cercas podem ser diferentes.',
  'explicar-dia-noite': 'Consigo explicar a mudança de luz com o giro da Terra e uma fonte fixa.',
  'testar-um-modelo': 'Consigo dizer o que mudei, o que mantive e o que o modelo não representa.',
  'relacionar-giro-tempo': 'Consigo relacionar uma fração de volta a um intervalo de horas.',
  'interpretar-refracao': 'Consigo desenhar a normal e explicar o trajeto ao mudar de meio.',
  'explicar-dispersao': 'Consigo distinguir o desvio de um raio da separação da luz branca.',
  'ler-fontes': 'Consigo separar o que a imagem mostra do que exige outra fonte.',
};
export type Resource = { skill: string; kind: Entry | 'atlas' };
export const validResource = (r: Resource) => {
  const s = findSkill(r?.skill);
  return !!s && (r.kind === 'atlas' || entriesFor(s).includes(r.kind));
};
export function material(r: Resource) {
  const s = findSkill(r.skill)!;
  if (r.kind === 'atlas') return { href: pathHref(s.stage, s.id), label: 'Abrir no Atlas' };
  if (r.kind === 'laboratorio') {
    const collection = missions.filter((m) => m.lab === s.lab);
    const mission =
      collection[
        (
          {
            'comparar-superficies': 1,
            'relacionar-giro-tempo': 1,
            'testar-um-modelo': 2,
          } as Record<string, number>
        )[s.id] || 0
      ];
    return { href: labHref(mission.lab, mission.id), label: mission.title };
  }
  return {
    href: lessonHref(s.lesson, r.kind === 'leitura' ? 1 : 2),
    label: getLesson(s.lesson).title,
  };
}
export function sessions(p: Plan) {
  const modes = {
    leitura: 'Investigar no caderno',
    pratica: 'Resolver e explicar',
    laboratorio: 'Testar na bancada',
    recordar: 'Lembrar sem consultar',
    transferir: 'Usar em outro exemplo',
  };
  return [false, true].flatMap((review) =>
    p.blocks.map((b, i) => {
      const skill = findSkill(b.habilidade)!,
        index = i + (review ? p.blocks.length : 0),
        kind = review ? b.revisao : b.entrada;
      const resource: Resource = {
        skill: skill.id,
        kind: review ? (b.revisao === 'recordar' ? 'pratica' : 'atlas') : b.entrada,
      };
      const action =
        kind === 'laboratorio'
          ? `Antes de mover os controles, faça uma previsão. Monte “${material(resource).label}” e compare com o que previu.`
          : kind === 'recordar'
            ? 'Sem olhar o material, explique a ideia com suas palavras. Abra a prática e confira o que faltou.'
            : kind === 'transferir'
              ? 'Invente um exemplo diferente do caderno. No Atlas, faça a sondagem se for sua primeira visita e compare seu raciocínio com uma questão.'
              : kind === 'pratica'
                ? `Resolva a questão do caderno e justifique sua escolha. Depois, teste sua explicação neste exemplo: ${skill.example}`
                : `Leia a explicação no caderno e experimente: ${skill.example}`;
      return {
        index,
        id: `${p.id}-${index}`,
        date: plusDays(p.start, index * p.settings.interval),
        minutes: p.settings.minutes,
        skill,
        mode: modes[kind],
        review,
        action,
        check: checks[skill.id],
        reason: reasons[b.reason],
        resource,
      };
    }),
  );
}
export type Session = ReturnType<typeof sessions>[number];
