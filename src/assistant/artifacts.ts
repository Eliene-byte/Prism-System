import type { IconName } from '../components/Marks';

export const formats = {
  cartaz: { label: 'Cartaz', icon: 'monitor' },
  slides: { label: 'Apresentação', icon: 'layers' },
  cartoes: { label: 'Cartões de revisão', icon: 'practice' },
  zine: { label: 'Minizine', icon: 'feather' },
} satisfies Record<string, { label: string; icon: IconName }>;
export type Kind = keyof typeof formats;
export type FormatChoice = Kind | 'auto';
export type Artifact = {
  tipo: Kind;
  cor: 'iris' | 'menta' | 'coral';
  titulo: string;
  chamada: string;
  blocos: { titulo: string; texto: string }[];
};
export const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
export const words = (v: unknown, max: number, min = 1): v is string =>
  typeof v === 'string' && v.trim().length >= min && v.length <= max;
export function readArtifact(v: unknown, format: FormatChoice = 'auto'): Artifact {
  const bad = () =>
    new Error(
      'A IA não devolveu um artefato completo nesse formato. Seu pedido e as criações anteriores foram mantidos.',
    );
  if (
    !record(v) ||
    typeof v.tipo !== 'string' ||
    !Object.hasOwn(formats, v.tipo) ||
    (format !== 'auto' && v.tipo !== format) ||
    !(v.cor === 'iris' || v.cor === 'menta' || v.cor === 'coral') ||
    !words(v.titulo, 100) ||
    !words(v.chamada, 220) ||
    !Array.isArray(v.blocos) ||
    v.blocos.length < (v.tipo === 'cartaz' ? 1 : 2) ||
    v.blocos.length > (v.tipo === 'cartaz' ? 4 : 8)
  )
    throw bad();
  const blocos = v.blocos.map((b) => {
    if (!record(b) || !words(b.titulo, 120) || !words(b.texto, 800, 2)) throw bad();
    return { titulo: b.titulo.trim(), texto: b.texto.trim() };
  });
  const art = {
    tipo: v.tipo as Kind,
    cor: v.cor,
    titulo: v.titulo.trim(),
    chamada: v.chamada.trim(),
    blocos,
  } satisfies Artifact;
  if (JSON.stringify(art).length > 6000) throw bad();
  return art;
}
export const example: Artifact = {
  tipo: 'zine',
  cor: 'menta',
  titulo: 'Ouvir a cidade',
  chamada: 'Um minizine em três paradas para descobrir a música que já existe na rua.',
  blocos: [
    {
      titulo: 'A rua afina',
      texto:
        'Antes do primeiro ônibus, a rua testa sua voz. Uma vassoura risca a calçada: chá, chá. Um portão responde em mi bemol. Do outro lado do muro, alguém bate o café no coador. A orquestra não combinou horário.',
    },
    {
      titulo: 'Partitura de esquina',
      texto:
        'O sinal abre. Motor grave, campainha aguda, um tênis que arrasta: três linhas atravessam o mesmo compasso. Onde a calçada muda de pedra, o passo muda de som.',
    },
    {
      titulo: 'O intervalo',
      texto:
        'Na volta, encosto o ouvido no silêncio do quintal. Não está vazio. A rua inteira cabe, agora bem baixinha, entre uma folha e outra.',
    },
  ],
};
