import { q, table, fmt, pct, pick, practice } from './folha.mjs';
const programs = [
  ['count', 'sum', 'take', 'pattern', 'grid'],
  ['place', 'sum', 'groups', 'length', 'votes'],
  ['place', 'groups', 'share', 'border', 'votes'],
  ['order', 'fraction', 'area', 'length', 'votes'],
  ['fraction', 'percent', 'border', 'volume', 'stats'],
  ['share', 'fraction', 'length', 'border', 'stats'],
  ['signed', 'ratio', 'equation', 'cut', 'chance'],
  ['powers', 'system', 'ratio', 'similar', 'sample'],
  ['scientific', 'affine', 'right', 'compound', 'spread'],
  ['affine', 'system', 'similar', 'sequence', 'spread'],
  ['compound', 'geometric', 'volume', 'conditional', 'trend'],
  ['scientific', 'residual', 'right', 'conditional', 'sample'],
];
const items = ['sementes', 'cartas', 'figuras', 'folhas', 'fichas', 'etiquetas'];
function gcd(a, b) {
  return b ? gcd(b, a % b) : a;
}
export default function math(c) {
  const { r, grade: g, j } = c,
    k = programs[g - 1][c.chapter],
    name = pick(items, c.j + c.chapter),
    a = r(2, g < 3 ? 6 : 12),
    b = r(2, g < 3 ? 5 : 9),
    d = r(2, 5);
  const make = (title, lead, story, cap, cols, rows, qs, figure) => ({
    ...practice(c, title, lead, story, table(cap, cols, rows), qs),
    ...(figure && j % 3 !== 1 ? { figure } : {}),
  });
  if (['count', 'sum', 'take', 'groups', 'order', 'share', 'place'].includes(k)) {
    const x = g === 1 ? r(2, 5) : a * d,
      y = g === 1 ? r(1, 3) : b,
      rem = r(1, d - 1);
    if (k === 'place') {
      const h = g === 2 ? 0 : r(1, 8),
        t = r(2, 8),
        u = r(1, 8),
        v = h * 100 + t * 10 + u;
      return make(
        'A troca de dez',
        'Uma dezena ocupa o mesmo lugar na contagem que dez unidades soltas. A forma de arrumar muda, não a quantidade.',
        `A turma conta ${name} por maços. Um maço pequeno guarda dez; um grande guarda cem. Não conte um maço como se fosse uma peça solta.`,
        'Estoque da turma',
        ['Maços de cem', 'Maços de dez', 'Soltas'],
        [[h, t, u]],
        [
          q('Quantas peças há no estoque?', `${h} × 100 + ${t} × 10 + ${u} = ${v}.`),
          q(
            'Abra um maço de dez. Como fica o registro?',
            `Ficam ${t - 1} maços de dez e ${u + 10} peças soltas. O total continua ${v}.`,
          ),
          q(
            'Quantas peças faltam para completar a próxima dezena?',
            `Faltam ${10 - u}: ${u} + ${10 - u} = 10.`,
          ),
        ],
      );
    }
    if (k === 'share') {
      const v = d * a + rem;
      return make(
        'Dividir até onde dá',
        'Uma divisão inteira produz grupos iguais e um resto menor que o tamanho de um grupo.',
        `Há ${v} ${name}. Cada envelope completo deve levar exatamente ${d}; não vale partir uma peça.`,
        'Bancada de separação',
        ['Peças', 'Capacidade por envelope'],
        [[v, d]],
        [
          q(
            'Quantos envelopes ficam completos e quantas peças ficam fora?',
            `${a} completos: ${a} × ${d} = ${a * d}. Sobram ${rem}, menos que ${d}.`,
          ),
          q(
            'Quanto falta para mais um envelope completo?',
            `${d - rem}; são as peças que faltam às ${rem} restantes para chegar a ${d}.`,
          ),
          q(
            'Se fosse preciso guardar tudo, inclusive o resto, quantos envelopes abriríamos?',
            `${a + 1}. O último não estaria completo.`,
          ),
        ],
      );
    }
    if (k === 'groups' || k === 'order') {
      const v = a * d + b;
      return make(
        'Linhas que viram produto',
        'Somar parcelas iguais é outra maneira de multiplicar. Separe o que está em grupos daquilo que ficou solto.',
        `Na exposição, a turma põe ${d} fileiras iguais de ${name} e deixa ${b} em uma bandeja.`,
        'Montagem',
        ['Fileiras', 'Em cada fileira', 'Na bandeja'],
        [[d, a, b]],
        [
          q(
            'Quantas peças estão nas fileiras? E ao todo?',
            `${d} × ${a} = ${d * a}. Com a bandeja: ${d * a} + ${b} = ${v}.`,
          ),
          q(
            'Trocar fileiras por colunas muda o produto?',
            `Não: ${d} × ${a} e ${a} × ${d} contam as mesmas ${a * d} posições.`,
          ),
          q(
            'Se acrescentar uma fileira sem mexer na bandeja, qual será o novo total?',
            `Entra um grupo de ${a}: ${v} + ${a} = ${v + a}.`,
          ),
        ],
      );
    }
    const w = x + y;
    return make(
      k === 'take' ? 'Quem saiu da roda?' : k === 'count' ? 'Uma marca por peça' : 'Duas bandejas',
      'A última palavra da contagem dá o total quando cada peça recebe uma única marca.',
      `Na mesa há ${name}. Faça uma marca de lápis para cada peça. Ligue uma marca da primeira fileira a uma da segunda, enquanto houver pares.`,
      'Coleção em duas fileiras',
      ['Primeira', 'Segunda'],
      [[g === 1 ? '● '.repeat(x).trim() : x, g === 1 ? '● '.repeat(y).trim() : y]],
      [
        q(
          'Quantas peças há juntando as fileiras?',
          `São ${x} na primeira e ${y} na segunda: ${w} ao todo.`,
        ),
        q('Se a segunda fileira sair, quantas continuam?', `Das ${w}, saem ${y}. Continuam ${x}.`),
        q(
          'Quantas ficam sem par?',
          `Ao ligar uma a uma, formam-se ${Math.min(x, y)} duplas. Ficam ${Math.abs(x - y)} sem par.`,
        ),
      ],
    );
  }
  if (k === 'pattern') {
    const t = pick(
        [
          ['lua', 'sol'],
          ['flor', 'flor', 'folha'],
          ['janela', 'porta', 'porta'],
          ['onda', 'ponto', 'risco'],
        ],
        j,
      ),
      s = Array.from({ length: 2 * t.length + 1 }, (_, i) => t[i % t.length]);
    return make(
      'A faixa que continua',
      'Um padrão tem um pedaço que volta na mesma ordem.',
      `No mural, leia os sinais da esquerda para a direita. Bata uma palma quando o pedaço começar de novo.`,
      'Faixa do mural',
      ['Sinais em ordem'],
      [[s.join(' · ')]],
      [
        q(
          'Quais são os dois próximos sinais?',
          `${t[1]} e ${t[2 % t.length]}. Volte ao começo do pedaço ${t.join(' / ')}.`,
        ),
        q(
          'Onde termina a primeira cópia do padrão?',
          `No sinal ${t.at(-1)}, posição ${t.length}. Não basta adivinhar pelo último sinal.`,
        ),
      ],
    );
  }
  if (k === 'grid') {
    const x = r(1, 3),
      y = r(1, 3);
    return make(
      'Um passeio pelo papel',
      'Numa malha, cada passo atravessa um lado. Uma volta pelo mesmo caminho desfaz os passos em ordem inversa.',
      `Desenhe um quadradinho para a saída. Reserve espaço à direita e acima para caminhar com o dedo.`,
      'Cartão de percurso',
      ['Primeiro', 'Depois'],
      [[`${x} à direita`, `${y} para cima`]],
      [
        q(
          'Quantos passos foram dados?',
          `${x} + ${y} = ${x + y} passos. Não conte a casa de saída.`,
        ),
        q(
          'Como voltar sem cortar caminho?',
          `Desça ${y} e ande ${x} para a esquerda. Você desfaz o último trecho primeiro.`,
        ),
      ],
    );
  }
  if (k === 'fraction' || k === 'percent') {
    const den = k === 'percent' ? pick([4, 5, 10, 20], j) : r(3, 10),
      num = r(1, den - 1),
      unit = r(2, 9),
      v = den * unit,
      f = gcd(num, den);
    return make(
      'A parte depende do inteiro',
      'Uma fração compara uma parte ao inteiro dividido em partes iguais. Dobrar a quantidade de pedaços não precisa dobrar a parte de fato usada.',
      `Uma faixa com ${v} cm foi dividida em ${den} partes iguais; ${num} partes receberam tinta. Desenhe uma barra antes de fazer as contas.`,
      'Faixa de referência',
      ['Inteiro', 'Partes iguais', 'Pintadas'],
      [[`${v} cm`, den, num]],
      [
        q(
          'Qual é o comprimento pintado?',
          `Uma parte vale ${v} ÷ ${den} = ${unit} cm. A pintura ocupa ${num} × ${unit} = ${unit * num} cm.`,
        ),
        q(
          k === 'percent'
            ? 'Que porcentagem ficou sem tinta?'
            : 'Escreva a fração que ficou sem tinta.',
          `Restam ${den - num} de ${den} partes: ${den - num}/${den}${k === 'percent' ? ', ou ' + pct(den - num, den) : ''}.`,
        ),
        q(
          'Se cortar cada parte ao meio, a pintura muda?',
          `Não. ${2 * num}/${2 * den} e ${num}/${den} representam a mesma porção (${num / f}/${den / f} na forma reduzida).`,
        ),
      ],
      { kind: 'faixa', length: v, parts: den, marked: num },
    );
  }
  if (k === 'length') {
    const small = g < 4,
      u = small ? 'cm' : 'm',
      scale = small ? 100 : 1000,
      x = a * (small ? 5 : 25),
      y = b * (small ? 2 : 10);
    return make(
      'A mesma unidade antes da soma',
      'Uma marca de régua identifica uma posição; uma distância é a diferença entre duas posições. Trocar a unidade troca o número, não o trecho.',
      `No croqui, os pontos A, B e C aparecem nessa ordem sobre a mesma linha. Todas as marcas foram lidas a partir do mesmo zero.`,
      'Marcas na linha',
      ['A', 'B', 'C'],
      [[`${x} ${u}`, `${x + y} ${u}`, `${x + y + a} ${u}`]],
      [
        q('Quanto mede o trecho AB?', `Subtraia as posições: ${x + y} − ${x} = ${y} ${u}.`),
        q('Quanto mede o caminho de A a C?', `AB + BC = ${y} + ${a} = ${y + a} ${u}.`),
        q(
          `Expresse AC em ${small ? 'metros' : 'quilômetros'}.`,
          `Divida por ${scale}: ${fmt((y + a) / scale)} ${small ? 'm' : 'km'}.`,
        ),
      ],
    );
  }
  if (['area', 'border', 'cut', 'volume', 'similar', 'right'].includes(k)) {
    if (k === 'right') {
      const h = 3 * a,
        w = 4 * a;
      return make(
        'O triângulo que mantém a forma',
        'Num triângulo retângulo, o quadrado da hipotenusa é a soma dos quadrados dos catetos. Ampliar os lados pelo mesmo fator conserva os ângulos.',
        `A planta de uma rampa ideal forma um triângulo retângulo. A altura e a base são dadas em decímetros; o lado inclinado ainda não foi medido.`,
        'Perfil em corte',
        ['Altura', 'Base horizontal'],
        [[h + ' dm', w + ' dm']],
        [
          q(
            'Qual é o comprimento inclinado?',
            `${h}² + ${w}² = ${25 * a * a}; a raiz é ${5 * a} dm.`,
          ),
          q(
            'Qual é a razão entre altura e base?',
            `${h}/${w} = 3/4. Não use o lado inclinado no denominador dessa razão.`,
          ),
          q(
            'E se a maquete tiver metade de cada medida linear?',
            `A inclinação se conserva; o novo lado inclinado mede ${fmt((5 * a) / 2)} dm.`,
          ),
        ],
        { kind: 'triangulo', w, h },
      );
    }
    const cut = k === 'cut',
      x = a + 4,
      // A corner notch must not reach the opposite edge, or its perimeter rule changes.
      y = cut ? Math.max(d + 1, b + 3) : b + 3,
      h = d,
      base = x * y,
      v = base - (cut ? 2 * d : 0);
    return make(
      k === 'volume'
        ? 'Camadas de cubos'
        : k === 'similar'
          ? 'A planta ampliada'
          : cut
            ? 'O canto retirado'
            : 'Contornar e cobrir',
      k === 'volume'
        ? 'O volume conta quantos cubos unitários cabem: conte uma camada e depois as camadas iguais.'
        : k === 'similar'
          ? 'Medidas lineares variam com o fator de ampliação. Uma área envolve duas dimensões e varia com o quadrado desse fator.'
          : 'Para cobrir, contamos unidades quadradas. Para cercar, somamos os lados de fora. Uma conta não substitui a outra.',
      `Uma maquete retangular mede ${x} por ${y} cm.${cut ? ` Retirou-se de um canto um retângulo de 2 por ${d} cm.` : k === 'volume' ? ` A altura é de ${h} cm, sem espaços entre os cubos.` : ` Trace a malha de 1 cm em papel quadriculado.`}`,
      'Medidas da planta',
      ['Comprimento', 'Largura', k === 'volume' ? 'Altura' : cut ? 'Recorte' : 'Lado do quadrinho'],
      [[x + ' cm', y + ' cm', k === 'volume' ? h + ' cm' : cut ? `2 × ${d} cm` : '1 cm']],
      [
        q(
          'Qual é a área da base que restou?',
          `${x} × ${y} = ${base} cm²${cut ? `; retiram-se ${2 * d} cm², ficando ${v} cm²` : ''}.`,
        ),
        q(
          k === 'volume' ? 'Qual é o volume?' : 'Qual é a medida do contorno?',
          k === 'volume'
            ? `${base} × ${h} = ${base * h} cm³.`
            : `O contorno mede ${2 * (x + y)} cm.${cut ? ' O recorte de canto substitui dois trechos por outros dois de mesmo comprimento.' : ' Some as duas larguras e os dois comprimentos.'}`,
        ),
        q(
          'Se dobrar apenas as medidas da planta, o que ocorre com a área?',
          `Passa de ${v} para ${4 * v} cm². Cada quadrado antigo cobre quatro novos quadrados unitários na ampliação.`,
        ),
      ],
      { kind: 'planta', w: x, h: y, cut: cut ? d : 0 },
    );
  }
  if (k === 'votes' || k === 'stats' || k === 'spread' || k === 'sample' || k === 'trend') {
    const x = a * d,
      y = x + b,
      z = x + 2 * b,
      extra = z + d,
      t = x + y + z,
      names =
        k === 'votes' ? ['Leitura', 'Desenho', 'Música'] : ['Primeira', 'Segunda', 'Terceira'];
    return make(
      k === 'sample'
        ? 'Quem entrou na amostra?'
        : k === 'trend'
          ? 'Uma série curta'
          : 'O que o centro não mostra',
      k === 'votes'
        ? 'Um voto é uma marca; comparar colunas não exige juntá-las.'
        : k === 'sample'
          ? 'Uma amostra por conveniência descreve os presentes. Não dá, sozinha, a proporção de toda a população.'
          : 'A média distribui o total igualmente. A amplitude mostra a distância entre os extremos; conjuntos com a mesma média podem ter amplitudes diferentes.',
      k === 'votes'
        ? 'Cada participante pôde escolher apenas uma oficina. As cédulas foram separadas e contadas.'
        : 'Uma equipe contou visitantes em três janelas de quinze minutos. Não se observaram outros horários. Os registros abaixo são contagens, não estimativas do dia inteiro.',
      'Registros observados',
      names,
      [[x, y, z]],
      [
        q('Quanto somam as três contagens?', `${x} + ${y} + ${z} = ${t}.`),
        q(
          k === 'votes'
            ? 'Qual oficina teve mais votos? Por quanto superou a primeira?'
            : 'Qual é a média por janela?',
          k === 'votes'
            ? `${names[2]}, com ${z}. A diferença é ${z - x}.`
            : `${t} ÷ 3 = ${y} visitantes por janela.`,
        ),
        q(
          k === 'votes'
            ? 'Quantos votos a primeira precisaria ganhar para empatar com a segunda, sem retirar votos?'
            : 'O último valor passa a ' + extra + '. Quanto muda a amplitude?',
          k === 'votes'
            ? `Mais ${b}: ${x} + ${b} = ${y}.`
            : `Passa de ${z - x} a ${extra - x}. O mínimo não mudou.`,
        ),
        q(
          k === 'votes'
            ? 'É possível saber quem votou em música?'
            : 'Esses dados autorizam prever o total de um dia?',
          k === 'votes'
            ? 'Não. A tabela registra totais das oficinas, não a identidade das pessoas.'
            : `Não. Até a soma ${t} representa apenas as três janelas; faltam duração total e observações em outros horários.`,
        ),
      ],
      {
        kind: 'barras',
        labels: names,
        values: [x, y, z],
        unit: k === 'votes' ? 'votos' : 'visitantes',
      },
    );
  }
  if (k === 'ratio' || k === 'equation' || k === 'affine' || k === 'residual') {
    const fixed = k === 'ratio' ? 0 : a,
      varia = b,
      v = d + 1,
      total = fixed + varia * v,
      obs = total + d;
    return make(
      k === 'ratio' ? 'Uma razão constante' : 'A parte fixa do modelo',
      fixed
        ? 'Numa regra afim, o valor inicial é separado da variação por unidade. A diferença entre observação e previsão se chama resíduo.'
        : 'Na proporcionalidade direta, dobrar a entrada dobra a saída. A razão entre saída e entrada é constante para entradas não nulas.',
      `Uma oficina calcula o papel necessário para cartazes. A preparação consome ${fixed} folhas, e cada cartaz acrescenta ${varia}. É uma previsão para papel do mesmo tamanho.`,
      'Caderno da oficina',
      ['Cartazes', 'Folhas previstas'],
      [
        [0, fixed],
        [1, fixed + varia],
        [2, fixed + 2 * varia],
      ],
      [
        q(
          `Quantas folhas prever para ${v} cartazes?`,
          `${fixed} + ${varia} × ${v} = ${total} folhas.`,
        ),
        q(
          `Com ${total} folhas, qual é o máximo previsto de cartazes?`,
          `Retire a parte fixa e divida: (${total} − ${fixed}) ÷ ${varia} = ${v}.`,
        ),
        q(
          k === 'residual'
            ? `Foram usadas ${obs} folhas. Qual é o resíduo observado menos previsto?`
            : 'Se dobrar a quantidade de cartazes, o consumo total dobra?',
          k === 'residual'
            ? `${obs} − ${total} = +${d}. Houve mais consumo que o previsto; isso não identifica a causa.`
            : fixed
              ? `Não. Para ${2 * v}, são ${fixed + 2 * v * varia}, e não ${2 * total}. A preparação só ocorre uma vez.`
              : `Sim, de ${total} para ${2 * total}; não há preparação fixa.`,
        ),
      ],
    );
  }
  if (k === 'signed') {
    const x = r(-8, 1),
      y = r(2, 8);
    return make(
      'Atravessar o zero',
      'Uma temperatura e a variação de temperatura não são a mesma grandeza. A diferença final menos inicial conserva a direção da mudança.',
      'Num modelo de câmara fria, três leituras foram feitas com a mesma escala. Trace uma reta com o zero entre os valores negativos e positivos.',
      'Leituras',
      ['Início', 'Meio', 'Fim'],
      [[`${x} °C`, `${x + y} °C`, `${x + y - d} °C`]],
      [
        q('Qual foi a primeira variação?', `${x + y} − (${x}) = +${y} °C.`),
        q(
          'Qual foi a variação do início ao fim?',
          `Somando as mudanças: ${y} − ${d} = ${y - d} °C.`,
        ),
        q(
          'A última descida desfez a primeira subida?',
          y === d
            ? 'Sim, voltou ao ponto inicial.'
            : `Não. A subida foi de ${y} e a descida de ${d}; o resultado depende da diferença.`,
        ),
      ],
    );
  }
  if (k === 'chance' || k === 'conditional') {
    const x = a,
      y = b,
      z = d,
      w = a + 1;
    return make(
      'Antes e depois da informação',
      'A probabilidade é uma razão entre resultados favoráveis e possíveis, quando os resultados elementares são equiprováveis. Uma condição pode mudar o denominador.',
      `Escolhe-se ao acaso uma das fichas de uma caixa, todas com a mesma chance. Cada ficha tem uma cor e uma forma.`,
      'Inventário da caixa',
      ['Forma', 'Azul', 'Verde'],
      [
        ['Círculo', x, y],
        ['Quadrado', z, w],
      ],
      [
        q(
          'Qual a chance de tirar um círculo azul?',
          `${x}/${x + y + z + w}: a caixa inteira é o universo.`,
        ),
        q(
          'Informaram que a ficha é azul. Qual a chance de ser um círculo?',
          `Agora só as ${x + z} azuis contam. A chance é ${x}/${x + z}, não ${x}/${x + y + z + w}.`,
        ),
        q(
          'Qual é a probabilidade de não ser um quadrado?',
          `É a de ser círculo: ${x + y}/${x + y + z + w}. As linhas não se sobrepõem.`,
        ),
      ],
    );
  }
  if (k === 'system') {
    const adult = a + 2,
      kid = b,
      total = adult + kid,
      cost = 3 * adult + 2 * kid;
    return make(
      'Duas pistas para duas quantidades',
      'Uma soma pode admitir muitas duplas. Outra condição independente ajuda a selecionar a dupla que serve às duas ao mesmo tempo.',
      'O expositor montou kits com três ou duas gravuras, sem misturar formatos. A ficha só preservou o total de kits e o total de gravuras.',
      'Dados recuperados',
      ['Kits', 'Gravuras'],
      [[total, cost]],
      [
        q(
          'Quantos kits maiores foram feitos?',
          `Se todos tivessem duas gravuras, seriam ${2 * total}. A diferença ${cost} − ${2 * total} = ${adult} conta uma gravura extra por kit maior.`,
        ),
        q(
          'Recupere o número de kits menores e teste as duas somas.',
          `${total} − ${adult} = ${kid}; ${adult} × 3 + ${kid} × 2 = ${cost}.`,
        ),
        q(
          'Sem a segunda pista, a solução seria única?',
          `Não. Por exemplo, ${adult - 1} maiores e ${kid + 1} menores também somam ${total} kits, mas dariam ${cost - 1} gravuras.`,
        ),
      ],
    );
  }
  if (k === 'powers' || k === 'scientific') {
    const exp = r(3, 8),
      coef = r(2, 8),
      z = 10 ** exp;
    return make(
      'Quando o zero ocupa espaço',
      'Na notação científica o coeficiente fica entre 1, inclusive, e 10, exclusive, para números positivos. A potência de dez registra a escala.',
      `Um arquivo de imagens usa uma unidade abstrata de armazenamento. A primeira série ocupa ${coef} × 10^${exp} unidades. A segunda ocupa dez vezes mais.`,
      'Escalas comparadas',
      ['Série', 'Unidades'],
      [
        ['Primeira', `${coef} × 10^${exp}`],
        ['Segunda', `${coef} × 10^${exp + 1}`],
      ],
      [
        q(
          'Escreva a primeira quantidade sem potência.',
          `${coef} × ${fmt(z)} = ${fmt(coef * z)} unidades.`,
        ),
        q(
          'Some as séries e normalize o resultado.',
          `São ${coef * 11} × 10^${exp}, ou ${fmt(coef * 1.1)} × 10^${exp + 1}.`,
        ),
        q(
          'Se dividir a segunda em cem partes iguais, quanto terá cada parte?',
          `${coef} × 10^${exp - 1}. Dividir por cem reduz o expoente em dois.`,
        ),
      ],
    );
  }
  if (k === 'compound' || k === 'geometric' || k === 'sequence') {
    const linear = k === 'sequence',
      base = a * 10,
      rate = k === 'compound' ? pick([0.1, 0.2, 0.25, 0.5], j) : 1,
      fac = 1 + rate;
    const val = (i) => (linear ? base + i * b : base * fac ** i);
    return make(
      linear ? 'Diferença que se repete' : 'A base do próximo passo',
      linear
        ? 'Numa progressão aritmética, a diferença entre termos consecutivos não muda.'
        : 'Uma taxa constante não é um acréscimo fixo: a cada etapa ela se aplica ao valor já transformado.',
      `Neste modelo, um índice começa em ${base} pontos. A regra é ${linear ? `somar ${b} pontos` : `multiplicar por ${fmt(fac)}`} a cada etapa. Não há arredondamento entre etapas.`,
      'Evolução do índice',
      ['Etapa 0', 'Etapa 1', 'Etapa 2'],
      [[fmt(val(0)), fmt(val(1)), fmt(val(2))]],
      [
        q(
          'Qual é o valor na etapa 3?',
          `${fmt(val(2))} ${linear ? '+ ' + b : '× ' + fmt(fac)} = ${fmt(val(3))} pontos (até três casas decimais).`,
        ),
        q(
          'Qual é a variação acumulada nas duas primeiras etapas?',
          `${fmt(val(2))} − ${base} = ${fmt(val(2) - base)} pontos; compare sempre ao valor inicial.`,
        ),
        q(
          'A segunda diferença é igual à primeira?',
          linear
            ? `Sim, ambas valem ${b} pontos.`
            : `Não: primeiro ${fmt(val(1) - base)}, depois ${fmt(val(2) - val(1))}. A razão, não a diferença, permanece fixa.`,
        ),
      ],
    );
  }
  throw Error('Modelo matemático ausente: ' + k);
}
