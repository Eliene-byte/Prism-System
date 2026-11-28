import { q, table, fmt, pct, pick, practice } from './folha.mjs';
import gaz from '../../shared/colecao/anuais/lugares.json' with { type: 'json' };
const paths = [
  ['grid', 'route', 'route', 'parcel', 'grid'],
  ['grid', 'route', 'parcel', 'flow', 'basin'],
  ['grid', 'basin', 'flow', 'route', 'parcel'],
  ['scale', 'flow', 'basin', 'flow', 'access'],
  ['scale', 'water', 'density', 'flow', 'access'],
  ['coords', 'scale', 'basin', 'climate', 'parcel'],
  ['coords', 'flow', 'basin', 'route', 'access'],
  ['density', 'flow', 'water', 'climate', 'access'],
  ['scale', 'flow', 'access', 'energy', 'density'],
  ['coords', 'basin', 'thermal', 'route', 'density'],
  ['climate', 'energy', 'water', 'flow', 'access'],
  ['flow', 'density', 'scale', 'sample', 'access'],
];
const labels = [
  'biblioteca',
  'feira',
  'estação',
  'praça',
  'escola',
  'ponte',
  'horta',
  'fonte',
  'parque',
  'coreto',
  'quadra',
  'oficina',
];
export default function geography(c) {
  const { grade: g, j, r } = c,
    k = paths[g - 1][c.chapter],
    a = r(2, 7),
    b = r(2, 6),
    d = r(2, 5),
    l = pick(labels, j),
    m = pick(labels, j + 3);
  const make = (title, lead, story, cap, cols, rows, qs, figure) => ({
    ...practice(c, title, lead, story, table(cap, cols, rows), qs),
    ...(figure && j % 3 !== 1 ? { figure } : {}),
  });
  if (k === 'grid' || k === 'route') {
    const x = r(1, 4),
      y = r(1, 3),
      dx = g < 4 ? 2 : d,
      dy = g < 4 ? 1 : b;
    return make(
      k === 'route' ? 'Por onde passa o caminho?' : 'O endereço no papel',
      'Uma legenda combina sinais e significados. Neste mapa, para a direita é leste e para cima é norte. Conte passos entre casas vizinhas, sem contar duas vezes a casa de partida.',
      `Faça uma malha e marque os lugares da legenda. A primeira coordenada conta colunas da esquerda para a direita, e a segunda conta linhas de baixo para cima. Comece a contar em 1.`,
      'Legenda da planta fictícia',
      ['Lugar', 'Coluna', 'Linha'],
      [
        [l, x, y],
        [m, x + dx, y],
        [pick(labels, j + 6), x + dx, y + dy],
      ],
      [
        q(
          `Como ir de ${l} até ${m}?`,
          `Caminhe ${dx} casas para leste. Não mude de linha: ambos ficam na linha ${y}.`,
        ),
        q(
          'Qual é o sentido do segundo trecho da tabela?',
          `Norte: a coluna continua ${x + dx} e a linha sobe de ${y} a ${y + dy}.`,
        ),
        q(
          'Quantos passos ligarão os três lugares na ordem dada?',
          `${dx} + ${dy} = ${dx + dy}. Essa medida em passos de malha não diz quantos metros há no bairro real.`,
        ),
      ],
      {
        kind: 'malha',
        points: [
          [l, x, y],
          [m, x + dx, y],
          [pick(labels, j + 6), x + dx, y + dy],
        ],
      },
    );
  }
  if (k === 'scale') {
    const unit = pick([10, 20, 25, 50, 100, 200], j + g),
      out = a * unit;
    return make(
      'Uma régua para o território',
      'A escala é uma correspondência entre comprimentos. Na escala numérica, numerador e denominador usam a mesma unidade. Distância no papel não inclui automaticamente subidas e desvios.',
      `O croqui indica que 1 cm representa ${unit} m. Há dois caminhos entre o local “${l}” e o ponto de encontro: um direto no desenho e outro que acompanha a malha de ruas.`,
      'Croqui sem relevo',
      ['Traçado', 'Comprimento no mapa'],
      [
        ['Direto', a + ' cm'],
        ['Pelas ruas', a + b + ' cm'],
      ],
      [
        q(
          'Quanto mede cada traçado no terreno ideal?',
          `Direto: ${a} × ${unit} = ${out} m. Pelas ruas: ${a + b} × ${unit} = ${(a + b) * unit} m.`,
        ),
        q(
          'Escreva a escala numérica.',
          `${unit} m = ${fmt(unit * 100)} cm. Assim, 1:${fmt(unit * 100)}.`,
        ),
        q(
          'Se o mapa for ampliado ao dobro, deve-se conservar a mesma legenda de escala?',
          `Não. Agora 2 cm representam ${unit} m; 1 cm corresponde a ${fmt(unit / 2)} m. O território não dobrou.`,
        ),
      ],
    );
  }
  if (k === 'coords') {
    const z = gaz.places,
      x = pick(z, j * 3 + c.grade),
      y = pick(z, j * 3 + c.grade + 11),
      north = x[2] > y[2] ? x : y,
      east = x[3] > y[3] ? x : y;
    const p = make(
      'Dois lugares no atlas',
      'Latitude localiza em relação ao equador e longitude em relação a Greenwich. Valores negativos correspondem aqui a sul e oeste. Compare números com sinal: −4 é maior que −10.',
      'Os pontos são referências municipais aproximadas, não limites dos municípios. Leia os dois eixos separadamente; graus de longitude não têm o mesmo comprimento em todas as latitudes.',
      'Coordenadas arredondadas a 0,01°',
      ['Município', 'Latitude', 'Longitude'],
      [x, y].map((v) => [v[0] + ' · ' + v[1], fmt(v[2]) + '°', fmt(v[3]) + '°']),
      [
        q(
          'Qual ponto fica mais ao norte?',
          `${north[0]}, pois sua latitude (${fmt(north[2])}°) é a maior das duas.`,
        ),
        q(
          'E qual está mais a leste?',
          `${east[0]}; sua longitude é a maior, isto é, a menos negativa.`,
        ),
        q(
          'Calcule a diferença de latitude. Isso já é a distância por estrada?',
          `${fmt(Math.abs(x[2] - y[2]))}°. Não: trata-se de separação angular num eixo, sem descrever estradas ou curvas.`,
        ),
      ],
    );
    return {
      ...p,
      origin: 'Atlas · coordenadas de referência',
      source: {
        label: 'Pontos municipais · Kelvin S. do Prado · MIT. Seleção e arredondamento Prisma.',
        url: gaz.url,
      },
    };
  }
  if (k === 'basin' || k === 'water') {
    const top = 80 + a * 5,
      mid = top - b * 3,
      bottom = mid - d * 4,
      inflow = 10 * a + b + d,
      used = 3 * b;
    return k === 'basin'
      ? make(
          'A água e as alturas',
          'Na superfície, a água tende a escoar das cotas mais altas para as mais baixas. Uma bacia reúne áreas que drenam para uma saída comum. Só as alturas de três pontos não desenham toda a bacia.',
          `Neste perfil simplificado, três marcas estão ligadas ao longo de um caminho contínuo de descida. Uma nascente fica junto à primeira marca e a última toca o riacho.`,
          'Perfil fictício',
          ['Marca', 'Cota acima do nível de referência'],
          [
            ['Cabeceira', top + ' m'],
            ['Meio', mid + ' m'],
            ['Saída', bottom + ' m'],
          ],
          [
            q(
              'Qual é a ordem provável do escoamento no perfil?',
              `De ${top} m para ${mid} m e então ${bottom} m, segundo a descida descrita.`,
            ),
            q(
              'Qual é o desnível entre a cabeceira e a saída?',
              `${top} − ${bottom} = ${top - bottom} m. Desnível não é distância percorrida.`,
            ),
            q(
              'Três cotas bastam para prever inundação?',
              `Não. Faltam a chuva, os caminhos laterais, a infiltração, a ocupação e a capacidade do canal.`,
            ),
          ],
        )
      : make(
          'Entrada não é disponibilidade',
          'Um balanço de água acompanha entradas, saídas e estoque. Ter água armazenada também não basta para garantir água potável disponível em cada casa.',
          `Dois setores de um bairro fictício recebem a mesma entrada num dia. Para a conta abaixo, não há outras entradas ou perdas e os estoques começam zerados.`,
          'Abastecimento no modelo',
          ['Setor', 'Entrada', 'Consumo'],
          [
            ['Alto', inflow + ' m³', used + ' m³'],
            ['Baixo', inflow + ' m³', used + d + ' m³'],
          ],
          [
            q(
              'Qual setor termina com maior estoque? Por quanto?',
              `O Alto: ${inflow - used} m³ contra ${inflow - used - d} m³, diferença de ${d} m³.`,
            ),
            q(
              'Uma diferença de consumo indica desperdício?',
              `Não sozinha. Os setores podem ter populações diferentes. Faltam usos, horários e estado da rede.`,
            ),
            q(
              'Qual é o saldo dos dois juntos?',
              `${2 * inflow} − ${2 * used + d} = ${2 * inflow - 2 * used - d} m³. O saldo conjunto esconde a distribuição.`,
            ),
          ],
        );
  }
  if (k === 'climate' || k === 'thermal') {
    const t = 18 + a,
      inc = b,
      dec = d;
    return make(
      k === 'thermal' ? 'Ruas que aquecem de modos diferentes' : 'O posto e o intervalo',
      'Para comparar temperaturas, controle horário, altura e modo de medir. A diferença entre dois pontos é um indício espacial, não uma prova isolada da causa.',
      `Dois postos simulados registraram temperaturas do ar. Um fica em trecho arborizado e o outro em trecho pavimentado. As observações foram feitas nos mesmos horários.`,
      'Caderno meteorológico',
      ['Posto', '8 h', '14 h'],
      [
        ['Arborizado', t + ' °C', t + inc + ' °C'],
        ['Pavimentado', t + 1 + ' °C', t + inc + dec + ' °C'],
      ],
      [
        q(
          'Qual é o contraste espacial às 14 h?',
          `${t + inc + dec} − ${t + inc} = ${dec} °C; o trecho pavimentado estava mais quente.`,
        ),
        q(
          'Compare o aquecimento de cada posto entre os horários.',
          `Arborizado: ${inc} °C. Pavimentado: ${inc + dec - 1} °C. Não confunda essa variação temporal com a diferença espacial das 14 h.`,
        ),
        q(
          'A árvore, sozinha, explica toda a diferença?',
          `Não se pode isolar a causa neste desenho. Vento, sombra de prédios, exposição e instrumento também importam; são necessárias repetições.`,
        ),
      ],
    );
  }
  if (k === 'parcel') {
    const total = a + b + d;
    return make(
      'Uma quadra, diferentes usos',
      'Um mapa de uso do solo agrupa terrenos segundo uma legenda. A unidade escolhida importa: contar lotes não é medir a área se os lotes tiverem tamanhos diferentes.',
      `Uma quadra inventada tem lotes de igual tamanho. Cada lote entrou em uma única categoria. Use três símbolos para fazer uma legenda que não dependa só da cor.`,
      'Inventário dos lotes',
      ['Moradia', 'Comércio', 'Área verde'],
      [[a, b, d]],
      [
        q(
          'Quantos lotes existem nessa divisão?',
          `${a} + ${b} + ${d} = ${total}. Cada lote aparece uma vez.`,
        ),
        q(
          'Se uma loja ocupar um lote de moradia, como fica a legenda contada?',
          `Moradia ${a - 1}, comércio ${b + 1}, verde ${d}. O total continua ${total}.`,
        ),
        q(
          'Como desenhar a área verde sem pintar?',
          `Por exemplo, use pontos em cada um dos ${d} lotes verdes e repita os pontos na legenda.`,
        ),
      ],
      {
        kind: 'barras',
        labels: ['Moradia', 'Comércio', 'Área verde'],
        values: [a, b, d],
        unit: 'lotes',
      },
    );
  }
  if (k === 'density' || k === 'access' || k === 'sample') {
    const area = a,
      pop = a * b * 100,
      covered = (b - 1) * a * 100,
      n = 2 * area;
    return k === 'density'
      ? make(
          'Mais gente ou mais gente por área?',
          'Densidade demográfica divide população pela área; é uma média territorial. Dois territórios com igual densidade podem ter padrões de ocupação muito diferentes.',
          `Em dois recortes fictícios, as contagens foram feitas na mesma data. O segundo recorte tem o dobro da área do primeiro, mas não necessariamente o dobro de moradores.`,
          'Base comparável',
          ['Recorte', 'Moradores', 'Área'],
          [
            ['A', pop, area + ' km²'],
            ['B', 2 * pop + n * 10, n + ' km²'],
          ],
          [
            q(
              'Qual é a densidade de A e de B?',
              `A: ${pop} ÷ ${area} = ${100 * b} hab./km². B: ${2 * pop + n * 10} ÷ ${n} = ${100 * b + 10} hab./km².`,
            ),
            q(
              'Podemos colocar o mesmo número de casas em cada quadrinho do mapa?',
              `Não. A média não descreve a localização de cada morador. Seriam necessários dados de recortes menores.`,
            ),
            q(
              'A densidade do conjunto é a soma das densidades?',
              `Não. Some pessoas e áreas antes de dividir: ${3 * pop + n * 10} ÷ ${3 * area} ≈ ${fmt((3 * pop + n * 10) / (3 * area))} hab./km².`,
            ),
          ],
        )
      : make(
          k === 'sample' ? 'Quem o mapa não ouviu?' : 'A distância de um serviço',
          'Contar só quem chegou ao serviço esconde quem ficou de fora. Cobertura é uma relação entre atendidos e população de referência; ela não mede sozinha a qualidade da experiência.',
          `No cadastro simulado de uma área há ${pop} moradores. Uma equipe marcou quem pode alcançar o serviço dentro de um tempo combinado. Cada pessoa entrou apenas uma vez no levantamento.`,
          'Acesso estimado',
          ['Até o limite de tempo', 'Acima do limite'],
          [[covered, pop - covered]],
          [
            q(
              'Quantas pessoas ficam de fora do limite?',
              `${pop - covered}, a diferença entre ${pop} residentes e ${covered} dentro do limite.`,
            ),
            q(
              'Expresse a cobertura em porcentagem.',
              `${covered}/${pop} × 100 ≈ ${pct(covered, pop)}. Use a população toda no denominador.`,
            ),
            q(
              'Entrevistar só quem chegou ao posto descreveria todo o território?',
              `Não. Os ${pop - covered} acima do limite poderiam estar sub-representados. Inclua visitas a diferentes áreas e horários.`,
            ),
          ],
        );
  }
  if (k === 'flow' || k === 'energy') {
    const x = a * (g < 4 ? 1 : 10),
      y = b * (g < 4 ? 1 : 10),
      z = d * (g < 4 ? 1 : 10);
    return make(
      k === 'energy' ? 'Energia que cruza a divisa' : 'Lugares ligados por fluxos',
      k === 'energy'
        ? 'Produzir energia em um lugar e consumi-la em outro são processos distintos. A seta informa direção e a unidade informa o que se transportou.'
        : 'Uma rede tem pontos e ligações. Entradas e saídas na mesma direção da seta não são a mesma coisa para os dois lugares.',
      k === 'energy'
        ? 'Três setores trocam energia em uma rede ideal sem perdas no intervalo. A tabela descreve só as transferências, não toda a produção de cada setor.'
        : 'Num dia de feira, três pontos trocaram caixas de frutas. Nenhuma caixa foi contada duas vezes dentro do mesmo trajeto.',
      'Setas da rede fictícia',
      ['De', 'Para', k === 'energy' ? 'MWh' : 'Caixas'],
      [
        ['Lagoa', 'Centro', x],
        ['Serra', 'Centro', y],
        ['Centro', 'Várzea', z],
      ],
      [
        q(
          'Quanto chegou ao Centro?',
          `${x} + ${y} = ${x + y} ${k === 'energy' ? 'MWh' : 'caixas'}. A ligação para Várzea sai do Centro.`,
        ),
        q(
          'Qual é o saldo dessas trocas para o Centro?',
          `Entradas menos saída: ${x + y} − ${z} = ${x + y - z} ${k === 'energy' ? 'MWh' : 'caixas'}.`,
        ),
        q(
          'Uma seta mais longa deve sempre significar maior quantidade?',
          'Não. Comprimento pode representar distância. Só use espessura ou comprimento como medida do fluxo se a legenda disser como.',
        ),
      ],
    );
  }
  throw Error(k);
}
