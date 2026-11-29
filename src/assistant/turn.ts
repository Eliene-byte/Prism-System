import { readView, type View } from './generative/schema';
import { modeOfRecord, type AIMode } from './aiMode';
import { readArtifact, record, words, type Artifact } from './artifacts';
import { approaches, type Approach } from './inquiry';
import { readReadings, type Readings } from './research';
import { topics, validLevel, type Level } from './study';

import { analysisChars, goalChars, ordinaryChars, pageChars } from './output/limits';
import { readFolio, type Folio } from './output/folio';
import { readHighlights, type Highlight } from './highlights';

export const maxQuestion = goalChars;
type Common = {
  ask: string;
  reply: string;
  aiMode: AIMode;
  device: boolean;
  schoolStamp: string;
  fromFile?: true;
};
type ChatInfo = {
  highlights?: Highlight[];
  asContent?: true;
  extendedAnalysis?: true;
  folio?: Folio;
  view?: View;
  approach?: Approach;
  readings?: Readings;
};
export type Turn = Common &
  (
    | ({ kind?: 'estudo'; topic: string; level: Level } & ChatInfo)
    | ({ kind: 'livre' } & ChatInfo)
    | { kind: 'artefato'; artifact: Artifact }
  );
export type ChatTurn = Exclude<Turn, { kind: 'artefato' }>;
export const validStamp = (s: unknown): s is string =>
  typeof s === 'string' && /^(?:[a-f0-9]{64})?$/.test(s);
export function readTurn(x: unknown): Turn | null {
  if (!record(x)) return null;
  if (
    x.fromFile !== undefined &&
    (x.fromFile !== true || x.kind === 'artefato' || x.folio || x.view || x.readings)
  )
    return null;
  if (
    x.asContent !== undefined &&
    (x.asContent !== true || x.folio || x.view || x.readings || x.textFor || x.kind === 'artefato')
  )
    return null;
  if (
    x.extendedAnalysis !== undefined &&
    (x.extendedAnalysis !== true || x.folio || x.view || x.asContent || x.kind === 'artefato')
  )
    return null;
  const folio =
    x.kind !== 'artefato' && !x.view && !x.readings && !x.textFor ? readFolio(x.folio) : undefined;
  if (
    !words(x.ask, maxQuestion) ||
    !words(
      x.reply,
      folio || x.asContent ? pageChars : x.extendedAnalysis ? analysisChars : ordinaryChars,
    ) ||
    typeof x.device !== 'boolean' ||
    !validStamp(x.schoolStamp)
  )
    return null;
  const aiMode = modeOfRecord(x.aiMode, x.model);
  if (!aiMode) return null;
  const common = {
    ask: x.ask,
    reply: x.reply,
    aiMode,
    device: x.device,
    schoolStamp: x.schoolStamp,
    ...(x.fromFile ? { fromFile: true as const } : {}),
  };
  const readings = readReadings(x.readings);
  const highlights =
    !x.view && x.kind !== 'artefato' ? readHighlights(x.highlights, x.reply) : undefined;
  const info: ChatInfo = {
    ...(highlights ? { highlights } : {}),
    ...(x.asContent ? { asContent: true } : {}),
    ...(x.extendedAnalysis ? { extendedAnalysis: true } : {}),
    ...(folio ? { folio } : {}),
    ...(typeof x.approach === 'string' && Object.hasOwn(approaches, x.approach)
      ? { approach: x.approach as Approach }
      : {}),
    ...(readings ? { readings } : {}),
  };
  if (!readings && record(x.view)) {
    try {
      info.view = readView(x.view.tool, x.view.props);
    } catch {
      /* Keep the accessible text of an obsolete/invalid surface. */
    }
  }
  if (x.kind === 'livre') return { ...common, ...info, kind: 'livre' };
  if (x.kind === 'artefato' && !x.device && !x.schoolStamp) {
    try {
      return { ...common, kind: 'artefato', artifact: readArtifact(x.artifact) };
    } catch {
      return null;
    }
  }
  if (
    (x.kind === undefined || x.kind === 'estudo') &&
    typeof x.topic === 'string' &&
    topics.some((s) => s.id === x.topic) &&
    validLevel(x.level)
  )
    return { ...common, ...info, kind: 'estudo', topic: x.topic, level: x.level };
  return null;
}
