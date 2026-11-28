// The licence belongs to each photograph, not to the scikit-image software.
const collection =
  'https://github.com/scikit-image/scikit-image/blob/e8a42ba85aaf5fd9322ef9ca51bc21063b22fcae/skimage/data/';
export const cc0 = 'https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br';
export const photos = [
  {
    id: 'coffee',
    label: 'A xícara',
    author: 'Rachel Michetti',
    caption: 'Xícara e pires sobre madeira, Pikolo Espresso Bar.',
    alt: 'Xícara de café de borda clara sobre pires avermelhado, com colher de metal e mesa de madeira.',
    w: 600,
    h: 400,
    file: collection + 'coffee.png',
    rights: collection + '_fetchers.py#L912-L928',
    points: [
      { label: 'Pires', x: 453, y: 210 },
      { label: 'Borda clara', x: 300, y: 197 },
      { label: 'Madeira', x: 555, y: 133 },
    ],
  },
  {
    id: 'chelsea',
    label: 'A gata',
    author: 'Stefan van der Walt',
    caption: 'Chelsea, retrato aproximado.',
    alt: 'Rosto da gata Chelsea, com pelos rajados, pupilas escuras e focinho acobreado.',
    w: 451,
    h: 300,
    file: collection + 'chelsea.png',
    rights: collection + '_fetchers.py#L890-L905',
    points: [
      { label: 'Pupila', x: 169, y: 110 },
      { label: 'Íris', x: 145, y: 113 },
      { label: 'Focinho', x: 263, y: 243 },
    ],
  },
] as const;
export type Photo = (typeof photos)[number];

export const photoFile = (p: Photo) => `/images/prisma-foto-${p.id}.webp`;
