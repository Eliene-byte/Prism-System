import { useMemo, useSyncExternalStore } from 'react';
import { lessons, stages, type StageId } from './content';

export type View =
  | 'inicio'
  | 'estudo-livre'
  | 'livros'
  | 'acervo'
  | 'filme'
  | 'cadernos'
  | 'atividades'
  | 'anotacoes'
  | 'salvos'
  | 'aula'
  | 'prisma-online'
  | 'assistente'
  | 'trilha'
  | 'percurso'
  | 'laboratorios'
  | 'educador'
  | 'escola';
export type StageFilter = StageId | 'all';
export type Route = {
  view: View;
  stage: StageFilter;
  lessonId: string;
  part: number;
  detail: string;
  catalogQuery?: string;
  catalogType?: string;
  practice?: { focus: string; mode: 'essencial' | 'desafio' };
};
export const pageNames: Record<View, string> = {
  inicio: 'Início',
  'estudo-livre': 'Estudo livre',
  livros: 'Livros por ano',
  acervo: 'Acervo multimídia',
  filme: 'Sala de vídeo',
  cadernos: 'Meus cadernos',
  atividades: 'Atividades',
  anotacoes: 'Minhas anotações',
  salvos: 'Cadernos salvos',
  aula: 'Caderno de estudo',
  'prisma-online': 'Prisma Online',
  assistente: 'Assistente Prisma',
  trilha: 'Trilha e tarefas',
  percurso: 'Meu percurso',
  laboratorios: 'Laboratórios',
  educador: 'Painel do educador',
  escola: 'Escola conectada',
};
export const partLabels = ['Observar', 'Compreender', 'Praticar'];
const parts = ['observar', 'compreender', 'praticar'];
export const lessonHref = (id: string, part = 0) => `#/aula/${id}/${parts[part] || parts[0]}`;
export const areaHref = (view: Exclude<View, 'aula'>, stage: StageFilter = 'all') =>
  `#/${view}${stage === 'all' ? '' : `?etapa=${stage}`}`;
export const pathHref = (stage: StageId, detail = '') =>
  `#/percurso${detail ? `/${detail}` : ''}?etapa=${stage}`;
export const preferredStage = (
  filter: StageFilter,
  current: StageId | null,
  profile: StageFilter,
): StageId => (filter !== 'all' ? filter : current || (profile !== 'all' ? profile : 'finais'));
export const labHref = (id: string, mission = '') =>
  `#/laboratorios/${id}${mission ? `/${mission}` : ''}`;
export const navigate = (href: string) => {
  window.location.hash = href;
  // Form controls can change two facets in the same frame, before the native hashchange.
  window.dispatchEvent(new Event('prisma:navigation'));
};
function parse(hash: string): Route {
  const [path, query] = hash.replace(/^#\/?/, '').split('?');
  const [area, id, part] = path.split('/');
  const params = new URLSearchParams(query),
    filter = params.get('etapa');
  const stage = stages.find((stage) => stage.id === filter)?.id || 'all';
  const view: View =
    area === 'aula' && lessons.some((lesson) => lesson.id === id)
      ? 'aula'
      : [
            'acervo',
            'livros',
            'estudo-livre',
            'inicio',
            'filme',
            'cadernos',
            'atividades',
            'anotacoes',
            'salvos',
            'assistente',
            'prisma-online',
            'trilha',
            'percurso',
            'laboratorios',
            'educador',
            'escola',
          ].includes(area)
        ? (area as View)
        : 'inicio';
  return {
    view,
    stage,
    detail:
      view === 'livros'
        ? path.split('/').slice(1).join('/')
        : view === 'escola' || view === 'inicio'
          ? path.split('/').slice(1, 3).join('/')
          : ((view === 'percurso' && id === 'estudar') || view === 'laboratorios') && id && part
            ? `${id}/${part}`
            : view === 'estudo-livre' ||
                view === 'acervo' ||
                view === 'filme' ||
                view === 'percurso' ||
                view === 'laboratorios' ||
                view === 'trilha' ||
                view === 'assistente'
              ? id || ''
              : '',
    ...(view === 'escola' && id === 'praticar'
      ? {
          practice: {
            focus: params.get('foco') || '',
            mode: params.get('modo') === 'desafio' ? ('desafio' as const) : ('essencial' as const),
          },
        }
      : {}),
    ...(view === 'acervo'
      ? {
          catalogQuery: (params.get('busca') || '').slice(0, 160),
          catalogType: params.get('tipo') || 'todos',
        }
      : {}),
    lessonId: view === 'aula' ? id : '',
    part: Math.max(0, parts.indexOf(part)),
  };
}
function subscribe(notify: () => void) {
  window.addEventListener('hashchange', notify);
  window.addEventListener('prisma:navigation', notify);
  return () => {
    window.removeEventListener('hashchange', notify);
    window.removeEventListener('prisma:navigation', notify);
  };
}
export function useRoute() {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => '',
  );
  return useMemo(() => parse(hash), [hash]);
}
