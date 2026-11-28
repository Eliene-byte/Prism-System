import { money } from './specs/money';
import { math } from './specs/math';
import { science } from './specs/science';
import { home } from './specs/home';
import { words } from './specs/words';
import { creative } from './specs/creative';
import { play } from './specs/play';
import type { Spec } from './fields';

export const groups = { money, math, science, home, words, creative, play };
export type Pack = keyof typeof groups;
export const groupTitles = {
  money: 'Dinheiro e compras',
  math: 'Matemática e dados',
  science: 'Ciência e ambiente',
  home: 'Casa, cozinha e viagem',
  words: 'Palavras e estudo',
  creative: 'Criação e música',
  play: 'Organização e jogos',
} satisfies Record<Pack, string>;
export type AppId = { [P in Pack]: keyof (typeof groups)[P] }[Pack];
export const catalog = Object.fromEntries(
  Object.entries(groups).flatMap(([group, entries]) =>
    Object.entries(entries).map(([id, spec]) => [id, { ...spec, group }]),
  ),
) as Record<AppId, Spec & { group: Pack }>;
export const appIds = Object.keys(catalog) as AppId[];
// One compact signature per instrument. No source, example texts, field defaults,
// interaction state or 70 individual tool schemas are sent to the worker.
export const signatures = appIds
  .map(
    (id) =>
      `${id}(${catalog[id].fields.map((f) => (f.type === 'select' ? `${f.slot}=${f.options.join('/')}` : f.slot)).join(',')})`,
  )
  .join(';');
