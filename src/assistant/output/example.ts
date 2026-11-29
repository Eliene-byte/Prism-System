import type { ChatTurn } from '../turn';
import { finishPart, type Leaf } from './folio';
import type { ReadingCopy } from './library';

export function exampleCopy(): ReadingCopy {
  const goal = 'Como transformar as batidas de um metrônomo em tempo?';
  const bodies = [
    `# O espaço entre as batidas

Um metrônomo a **80 batidas por minuto** não bate a cada 80 segundos. Ele divide um minuto em 80 intervalos iguais. Para ouvir essa diferença, marque quatro batidas com a mão.

## Do minuto ao pulso

Se o andamento é $b$ batidas por minuto, o intervalo, em segundos, é:

$$
T = \\frac{60}{b}
$$

| Andamento | Intervalo entre batidas |
| --- | --- |
| 60 bpm | 1 segundo |
| 80 bpm | 0,75 segundo |
| 120 bpm | 0,5 segundo |

## Conferir em código

\`\`\`python
bpm = 80
intervalo = 60 / bpm
print(intervalo)
\`\`\`

> Quando o andamento dobra, o tempo entre duas batidas cai à metade.`,
    `# Quatro pulsos no papel

Use a escala da parte anterior para desenhar **quatro marcas**. A primeira está no instante zero. A quarta não fica a quatro intervalos de distância: entre quatro marcas há três espaços.

## Antes de conferir

- [x] Colocar a primeira marca no zero.
- [ ] Marcar três intervalos de 0,75 segundo.
- [ ] Comparar a duração com a de três intervalos a 120 bpm.

## Uma verificação

A 80 bpm, três intervalos duram $3 \\times 0{,}75 = 2{,}25$ segundos. A 120 bpm, duram 1,5 segundo. O número de espaços não mudou; cada espaço é que ficou mais curto.`,
  ];
  let parent: Leaf | undefined;
  const pages: ChatTurn[] = bodies.map((reply, i) => {
    const ask = i ? 'Mostre uma aplicação.' : goal;
    parent = {
      kind: 'livre',
      aiMode: 'auto',
      device: false,
      schoolStamp: '',
      ask,
      reply,
      folio: finishPart(ask, reply, parent),
    };
    return parent;
  });
  return { pages, index: 0 };
}
