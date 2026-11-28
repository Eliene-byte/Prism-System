import manifest from '../../shared/acervo.json' with { type: 'json' };
import films from '../school/study-films.json' with { type: 'json' };
import { foldText, getBook, getLesson, getStage, type StageId } from '../content';
import { labs } from '../learning/experiments';
import { labHref, lessonHref, type StageFilter } from '../navigation';
import type { IconName } from '../components/Marks';

// Editorial groupings for discovery, not a claim of complete curricular coverage.
export const areas = {
  natureza: { label: 'Ciências da Natureza', icon: 'sprout' },
  matematica: { label: 'Matemática', icon: 'target' },
  humanas: { label: 'Ciências Humanas', icon: 'globe' },
  linguagens: { label: 'Linguagens', icon: 'feather' },
} as const;
export type Area = keyof typeof areas;
export const areaIds = Object.keys(areas) as Area[];
export const formats = {
  caderno: { label: 'Caderno', plural: 'Cadernos', icon: 'book' },
  filme: { label: 'Filme', plural: 'Filmes', icon: 'play' },
  pratica: { label: 'Prática', plural: 'Práticas', icon: 'practice' },
  laboratorio: { label: 'Laboratório', plural: 'Laboratórios', icon: 'flask' },
  oficina: { label: 'Oficina', plural: 'Oficinas', icon: 'layers' },
} satisfies Record<string, { label: string; plural: string; icon: IconName }>;
export type Format = keyof typeof formats;
export type Resource = {
  id: string;
  format: Format;
  area: Area;
  stage: StageId;
  subject: string;
  title: string;
  blurb: string;
  href: string;
  info: string;
  chapter: string;
  lesson: string;
};
export function libraryHref(
  area: Area | 'todas' = 'todas',
  stage: StageFilter = 'all',
  query = '',
  format: Format | 'todos' = 'todos',
) {
  const params = new URLSearchParams();
  if (stage !== 'all') params.set('etapa', stage);
  if (format !== 'todos') params.set('tipo', format);
  if (query.trim()) params.set('busca', query.trim().slice(0, 160));
  return `#/acervo${area === 'todas' ? '' : '/' + area}${params.size ? '?' + params : ''}`;
}
export const catalog: Resource[] = manifest.flatMap((group) =>
  Object.entries(group.recursos).map(([kind, id]): Resource => {
    const area = group.area as Area,
      format = kind as Format;
    if (!group.aula)
      return {
        id,
        area,
        format,
        lesson: '',
        chapter: '',
        stage: 'finais',
        subject: 'Ciências e Tecnologia',
        title: 'O que cabe em um pixel?',
        blurb: 'Investigue duas fotografias com a lupa RGB.',
        href: '#/prisma-online',
        info: 'Lupa interativa',
      };
    const l = getLesson(group.aula),
      b = getBook(l.id),
      chapter = group.recursos.caderno!;
    const lab = kind === 'laboratorio' ? labs[id as keyof typeof labs] : null,
      film = films[chapter as keyof typeof films];
    return {
      id,
      area,
      format,
      lesson: l.id,
      chapter,
      stage: l.stage,
      subject: b.discipline,
      title:
        lab?.title ||
        (kind === 'filme' ? film.title : kind === 'pratica' ? `Praticar: ${l.title}` : l.title),
      blurb: kind === 'filme' ? film.steps[0] : kind === 'pratica' ? l.question : b.objective,
      href: lab
        ? labHref(id)
        : kind === 'filme'
          ? `#/filme/${chapter}`
          : lessonHref(l.id, kind === 'pratica' ? 2 : 0),
      info: lab
        ? '3 desafios'
        : kind === 'filme'
          ? '18 segundos'
          : kind === 'pratica'
            ? 'Com devolutiva'
            : `${l.minutes} min de leitura`,
    };
  }),
);
export const byResource = new Map(catalog.map((r) => [r.id, r]));
export function selectResources(area: string, stage: StageFilter, query: string) {
  const words = foldText(query.trim()).split(/\s+/);
  return catalog.filter(
    (r) =>
      (area === 'todas' || area === r.area) &&
      (stage === 'all' || stage === r.stage) &&
      words.every((w) =>
        foldText(
          `${r.title} ${r.subject} ${getStage(r.stage).name} ${areas[r.area].label} ${formats[r.format].label} ${r.blurb} ${r.lesson ? getLesson(r.lesson).title : ''}`,
        ).includes(w),
      ),
  );
}
