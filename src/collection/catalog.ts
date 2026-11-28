import raw from '../../shared/colecao/catalogo.json' with { type: 'json' };
import { type StageId } from '../content';
export type Edition = {
  id: string;
  label: string;
  stage: StageId;
  title: string;
  focus: string;
  cover: string;
};
export const editions: Edition[] = raw as Edition[];
export const getEdition = (id: unknown) => editions.find((b) => b.id === id);
export const coverSrc = (id: string) => `/pranchas/${id}.webp`;
export const bookHref = (id: string, page: string | number = '') =>
  `#/livros/${id}${page ? '/' + page : ''}`;
export const editionNo = (e: Edition) => String(editions.indexOf(e) + 1).padStart(2, '0');
export const modes = {
  infantil: {
    name: 'Roda de histórias',
    intro: 'Ler no colo ou lado a lado. A criança pode apontar, fazer um gesto ou só escutar.',
    read: 'História para ler junto',
    do: 'Brincar com um adulto',
    review: 'Conversa com quem acompanha',
    action: 'Ler juntos',
    icon: 'sprout',
  },
  iniciais: {
    name: 'Clube das descobertas',
    intro:
      'Leia em pequenos trechos, experimente no papel e conte o que descobriu. Peça companhia quando quiser.',
    read: 'Leitura de campo',
    do: 'Mãos à obra',
    review: 'Pare e pense',
    action: 'Começar a descoberta',
    icon: 'compass',
  },
  finais: {
    name: 'Oficina de investigação',
    intro: 'Abra um problema, compare indícios e anote como chegou à sua explicação.',
    read: 'Investigação',
    do: 'Oficina de campo',
    review: 'Analise as evidências',
    action: 'Abrir investigação',
    icon: 'flask',
  },
  medio: {
    name: 'Mesa de pesquisa',
    intro: 'Modele um caso, examine as hipóteses e sustente uma conclusão que possa ser revista.',
    read: 'Estudo de caso',
    do: 'Laboratório de ideias',
    review: 'Sustente uma conclusão',
    action: 'Investigar o caso',
    icon: 'layers',
  },
} as const;
export const hasGames = (e: Edition) => e.stage === 'infantil' || ['ano-1', 'ano-2'].includes(e.id);
export const shortStage: Record<StageId, string> = {
  infantil: 'Educação Infantil',
  iniciais: 'Fundamental I',
  finais: 'Fundamental II',
  medio: 'Ensino Médio',
};
