import arch from '../../shared/colecao/anuais/arquivo.json' with { type: 'json' };
import local from '../../shared/colecao/anuais/memoria.json' with { type: 'json' };
import { q, sheet, table, pick } from './folha.mjs';
// The first sources introduce the chapter; later folios compare it with another
// period or support. No invented quotation is attributed to a historical person.
const clusters = [
  [
    'pintura sambaqui ceramica povos oral vaso',
    'mito vaso poeta olimpia oral ceramica',
    'polis socrates liceu mito poeta olimpia',
    'liceu transmitir socrates caderno poeta oral',
    'olimpia atenas festa vaso oral grupo',
  ],
  [
    'guilda mecenas perspectiva atelier livro transmitir',
    'atelier caderno perspectiva mecenas guilda talha',
    'livro transmitir enciclopedia cafe poeta imprensa',
    'atlantico acucar palmares povos corte reino',
    'barroco talha mecenas atelier perspectiva acucar',
  ],
  [
    'enciclopedia cafe livro direitos estados transmitir',
    'fabrica carvao imprensa sindicato guilda acucar',
    'estados direitos constfr cafe const voto',
    'corte reino bahia quadro imperio atlantico',
    'imperio abolicao rep voto palmares direitos',
  ],
  [
    'rep voto abolicao const grupo imperio',
    'vargas clt sindicato radio fabrica voto',
    'posguerra berlim espaco radio capital const',
    'capital plano tombo fabrica carvao baiao',
    'grupo feriado palmares abolicao const oral',
  ],
  [
    'socrates oral pintura ceramica quadro mito',
    'liceu transmitir caderno atelier livro enciclopedia',
    'mecenas perspectiva guilda barroco capital plano',
    'guilda fabrica acucar sindicato clt imprensa',
    'tombo grupo capital quadro olimpia festa',
  ],
  [
    'cafe enciclopedia livro imprensa transmitir radio',
    'carvao fabrica sindicato clt imprensa guilda',
    'direitos estados constfr voto const imperio',
    'corte reino atlantico bahia acucar abolicao',
    'fabrica carvao capital plano espaco tombo',
  ],
  [
    'quadro bahia oral socrates poeta grupo',
    'imprensa carvao fabrica clt sindicato radio',
    'plano capital tombo barroco guilda perspectiva',
    'baiao radio vargas posguerra berlim espaco',
    'feriado grupo palmares const oral abolicao',
  ],
];
const frame = [
  [
    'Ler o vestígio',
    'Uma fonte responde melhor a certas perguntas do que a outras. Identifique o que ela permite afirmar antes de procurar aquilo que falta.',
  ],
  [
    'Preparar uma legenda',
    'A legenda de museu aproxima o público de um objeto sem confundir período representado, autoria e época de produção.',
  ],
  [
    'Confrontar registros',
    'Comparar não é declarar que dois acontecimentos têm a mesma causa. Escolha um aspecto comum e explicite uma diferença.',
  ],
  [
    'Revisar uma hipótese',
    'Uma conclusão histórica pode mudar quando o arquivo cresce. Distinguir indício, hipótese e lacuna é mais preciso do que preencher o silêncio por adivinhação.',
  ],
  [
    'Defender um recorte',
    'Uma exposição seleciona. A boa justificativa não é “essas fontes são importantes”, mas a pergunta concreta para a qual elas oferecem evidência.',
  ],
  [
    'Criticar a escala',
    'Passar de uma pessoa para uma cidade ou de uma legislação para todos os habitantes é mudar a escala da conclusão. Essa passagem exige evidência adicional.',
  ],
];
const earlyFocus = [
  [
    [0, 5, 14, 19],
    [3, 9, 12, 19],
    [7, 14, 15, 2],
    [8, 5, 0, 10],
    [9, 3, 16, 12],
  ],
  [
    [14, 0, 12, 2],
    [8, 5, 15, 13],
    [1, 6, 10, 8],
    [3, 9, 17, 11],
    [13, 5, 16, 10],
  ],
  [
    [7, 19, 0, 8],
    [10, 1, 15, 6],
    [11, 17, 5, 14],
    [4, 7, 11, 17],
    [18, 8, 7, 13],
  ],
  [
    [1, 5, 8, 11],
    [6, 10, 15, 17],
    [4, 7, 14, 11],
    [2, 7, 19, 0],
    [18, 13, 8, 15],
  ],
  [
    [10, 15, 8, 19],
    [7, 11, 12, 17],
    [9, 3, 14, 19],
    [16, 18, 13, 12],
    [18, 2, 0, 7],
  ],
];
export default function history(c) {
  const { grade: g, j, chapter: k, r } = c;
  if (g <= 5) {
    const set = earlyFocus[g - 1][k],
      item = local[pick(set, j)],
      [title, one, two, learn, limit] = item,
      year = r(1970, 2004),
      next = year + r(1, 9),
      who = pick(
        ['a turma', 'o pessoal da biblioteca', 'o grupo do museu', 'a equipe do arquivo'],
        j,
      );
    return sheet(
      title,
      g < 3
        ? 'Vamos ouvir duas pistas sobre um lugar. Uma pessoa pode ler e você pode contar ou apontar qual pista veio primeiro.'
        : 'O arquivo da cidade imaginária guarda marcas de épocas diferentes. Uma ficha descreve o que se conservou, não tudo que aconteceu.',
      `${c.site} · arquivo de faz de conta. Para montar a exposição, ${who} separou duas fichas.`,
      table(
        'Memórias inventadas para comparar',
        ['Ficha', 'Registro'],
        [
          [year, one],
          [next, two],
        ],
      ),
      [
        q(
          pick(
            [
              'O que as duas pistas ajudam a contar?',
              'Complete a legenda sem inventar um motivo.',
              'Que descoberta você mostraria a quem não viu as fichas?',
            ],
            j,
          ),
          `É possível perceber que ${learn}. Relacione a primeira pista à segunda.`,
        ),
        j % 2
          ? q(
              'Que pergunta ainda não tem resposta?',
              `Ainda não sabemos ${limit}. Seria preciso ouvir alguém ou consultar outro registro.`,
            )
          : q(
              'Qual registro tem a data mais antiga? Quanto tempo separa as datas?',
              `${year} vem antes de ${next}; são ${next - year} anos entre as fichas. Essa diferença não informa a data exata de cada mudança.`,
            ),
      ],
      { kind: g < 3 ? 'Roda de memória' : 'Oficina de fontes' },
    );
  }
  const ids = clusters[g - 6][k].split(' '),
    cycle = Math.floor(j / ids.length),
    ai = j % ids.length,
    bi = (ai + 1 + cycle) % ids.length,
    A = arch[ids[ai]],
    B = arch[ids[bi]],
    [method, lead] = frame[(j + cycle) % frame.length];
  const tasks = [q(A.question, A.answer), q(B.question, B.answer)];
  const pairTasks = [
    q(
      'Redija duas etiquetas temporais, sem transformar os períodos em datas exatas.',
      `“${A.title}” · ${A.when}; “${B.title}” · ${B.when}. Identificar o recorte não obriga a supor que tudo tenha mudado no seu primeiro dia.`,
    ),
    q(
      'Uma das fichas vai para a parede e a outra para a mesa de leitura. Defenda uma escolha específica.',
      `Se a parede apresentar “${A.title}”, a pergunta ao público pode ser “${A.question}”. A segunda ficha abre outro problema: ${B.question}`,
    ),
    q(
      'Que ressalva de cada ficha deveria acompanhar uma comparação?',
      `${A.answer} Na segunda ficha há outro limite: ${B.answer}`,
    ),
    q(
      'Escolha uma hipótese verificável para pesquisar depois da visita.',
      `Comece por este problema do segundo registro: ${B.question} A resposta provisória é: ${B.answer} Procure um documento do período e registre quem o produziu.`,
    ),
  ];
  return sheet(
    A.title + ' / ' + B.title,
    lead,
    [A.reading, B.reading],
    table(
      'Dois recortes em diálogo',
      ['Ficha', 'Tempo de referência'],
      [
        ['A · ' + A.title, A.when],
        ['B · ' + B.title, B.when],
      ],
    ),
    [tasks[cycle % 2], cycle === 0 ? tasks[1] : pairTasks[(ai + cycle) % pairTasks.length]],
    {
      kind: method,
      sources: [A, B]
        .filter((x, i) => i === 0 || x.url !== A.url)
        .map((o) => ({
          label: 'Para contextualizar · ' + o.source + ' (Wikipédia, revisão fixa)',
          url: o.url,
        })),
    },
  );
}
