import { q, table, fmt, pct, pick, practice } from './folha.mjs';
const paths = [
  ['shade', 'sense', 'touch', 'sun', 'leaves'],
  ['light', 'home', 'flower', 'sun', 'touch'],
  ['light', 'sound', 'surface', 'soil', 'sun'],
  ['phase', 'web', 'heat', 'water', 'sun'],
  ['water', 'mix', 'soil', 'light', 'web'],
  ['mix', 'strata', 'light', 'web', 'spin'],
  ['lever', 'thermal', 'soil', 'web', 'weather'],
  ['power', 'circuit', 'budget', 'weather', 'speed'],
  ['space', 'budget', 'speed', 'flux', 'field'],
  ['speed', 'thermal', 'albedo', 'mass', 'web'],
  ['albedo', 'thermal', 'solution', 'power', 'weather'],
  ['space', 'flux', 'detect', 'power', 'field'],
];
const skins = [
  ['papelão', 'opaco', 'a luz não atravessa o cartão'],
  ['acetato limpo', 'transparente', 'o desenho continua nítido quando visto através da folha'],
  ['papel vegetal', 'translúcido', 'passa luz, mas o contorno visto por trás perde nitidez'],
  ['madeira', 'opaco', 'o verso não deixa ver nem o desenho nem a lanterna'],
  ['vidro fosco', 'translúcido', 'a claridade se espalha e o desenho se embaralha'],
  ['plástico transparente', 'transparente', 'a linha desenhada atrás permanece visível e definida'],
];
const creatures = [
  [
    'beija-flor',
    'flor tubular',
    'visita a flor em busca de néctar',
    'pólen pode aderir ao corpo durante a visita',
  ],
  [
    'abelha',
    'flor aberta',
    'pousa sobre a flor e depois em outra',
    'o pouso pode transportar grãos de pólen',
  ],
  [
    'borboleta',
    'flor do jardim',
    'encosta a boca alongada na flor',
    'a observação de uma visita não prova que houve fecundação',
  ],
  [
    'morcego nectarívoro',
    'flor noturna',
    'visita a flor ao anoitecer',
    'nem toda visita é vista por quem observa só de dia',
  ],
];
const chains = [
  ['capim', 'gafanhoto', 'sapo'],
  ['folhas', 'lagarta', 'sabiá'],
  ['algas', 'zooplâncton', 'peixe pequeno'],
  ['grama', 'preá', 'coruja'],
  ['sementes', 'roedor', 'gavião'],
];
export default function science(c) {
  const { r, j, grade: g } = c,
    k = paths[g - 1][c.chapter],
    a = r(2, 8),
    b = r(2, 7),
    d = r(2, 5);
  const make = (title, lead, story, cap, cols, rows, qs, figure) => ({
    ...practice(c, title, lead, story, table(cap, cols, rows), qs),
    ...(figure && j % 3 !== 1 ? { figure } : {}),
  });
  if (k === 'light' || k === 'shade') {
    const x = pick(skins, j),
      y = pick(skins, j + 1);
    return make(
      'Pelo caminho da luz',
      'A luz pode atravessar um material, espalhar-se ou ser barrada. “Dar para ver luz” e “dar para ver o desenho” não são a mesma coisa.',
      `Numa caixa de observação há uma figura e uma luz fixa. Uma pessoa coloca uma folha de cada vez entre a figura e quem olha. A mesma luz ilumina os dois ensaios.`,
      'Caderno da luz',
      ['Material', 'O que se vê'],
      [
        [x[0], x[2]],
        [y[0], y[2]],
      ],
      [
        q(`Como descrever o primeiro material?`, `${x[0]}: ${x[1]}. A pista é que ${x[2]}.`),
        q(
          'O que não deve mudar ao trocar as folhas?',
          'A figura, a posição da luz e a distância de quem observa. Assim a mudança pode ser relacionada ao material.',
        ),
        q(
          'Que pista separa transparente de translúcido?',
          'Os dois deixam luz passar. A nitidez do contorno visto através do material ajuda a distingui-los.',
        ),
      ],
    );
  }
  if (k === 'sense' || k === 'touch' || k === 'surface' || k === 'leaves') {
    const pairs =
      k === 'leaves'
        ? [
            ['folha A', 'borda lisa'],
            ['folha B', 'borda dentada'],
            ['folha C', 'borda ondulada'],
            ['folha D', 'borda lisa'],
          ]
        : [
            ['tecido', 'flexível'],
            ['papelão grosso', 'rígido'],
            ['esponja', 'compressível'],
            ['papel fino', 'flexível'],
            ['ladrilho', 'rígido'],
            ['cortiça', 'levemente compressível'],
          ];
    const x = pick(pairs, j),
      y = pick(pairs, j + 1);
    return make(
      k === 'leaves' ? 'Seguir uma borda' : 'Palavras para uma descoberta',
      k === 'leaves'
        ? 'O contorno pode ajudar a comparar folhas, mas sozinho não dá o nome da planta.'
        : 'Uma propriedade descreve algo observado. O nome do material não conta sozinho o que aconteceu ao apertar ou dobrar a amostra.',
      `Duas amostras foram observadas na mesa. Leia o registro em voz alta ou peça para alguém ler. Não é preciso provar, cheirar de perto ou recolher objetos.`,
      'Cartões de observação',
      ['Amostra', 'Descrição'],
      [x, y],
      [
        q(
          `Qual pista acompanha ${x[0]}?`,
          `“${x[1]}” é a observação registrada para essa amostra.`,
        ),
        q(
          'Se os nomes forem cobertos, o que ainda podemos comparar?',
          `As características anotadas: ${x[1]} e ${y[1]}. Uma característica pode aparecer em mais de uma amostra.`,
        ),
        q(
          'O cartão informa a cor? E a origem?',
          'Não. Ficar sem essa informação é diferente de afirmar que as amostras têm a mesma cor ou origem.',
        ),
      ],
    );
  }
  if (k === 'home' || k === 'flower') {
    const x = pick(creatures, j),
      y = pick(creatures, j + 1);
    return make(
      'O visitante e a flor',
      'Uma relação entre seres vivos pode ser estudada sem capturar nenhum deles. Uma visita observada é um acontecimento, não a lista de tudo que o animal faz.',
      `Duas fichas registram encontros imaginados com base nos hábitos desses visitantes. Leia quem chegou e qual parte do jardim foi usada.`,
      'Diário de observação',
      ['Visitante', 'Lugar', 'Ação'],
      [
        [x[0], x[1], x[2]],
        [y[0], y[1], y[2]],
      ],
      [
        q(
          `Que relação aparece na primeira ficha?`,
          `O visitante ${x[0]} usa a ${x[1]}. Uma pista importante: ${x[3]}.`,
        ),
        q(
          'O número de fichas diz quantos animais moram no jardim?',
          'Não. Um animal pode voltar e outros podem não aparecer durante a observação.',
        ),
        q(
          'Que informação falta para comparar horários?',
          'Falta anotar a hora e por quanto tempo alguém ficou observando em cada ocasião.',
        ),
      ],
    );
  }
  if (k === 'sun' || k === 'spin') {
    const h = a + 4,
      m = r(3, 7);
    return make(
      'Marcas de uma haste',
      'A sombra se forma do lado oposto à fonte de luz. A posição aparente do Sol no céu muda ao longo do dia com a rotação da Terra.',
      `Uma haste ficou vertical, no mesmo lugar, durante uma manhã sem nuvens. Ninguém precisa olhar para o Sol: a equipe marcou só a sombra no chão.`,
      'Comprimento da sombra',
      ['Horário', 'Comprimento'],
      [
        ['8 h', h + m + ' cm'],
        ['10 h', h + ' cm'],
        ['12 h', h - 2 + ' cm'],
      ],
      [
        q(
          'Em qual leitura a sombra foi mais curta?',
          `Às 12 h, com ${h - 2} cm. Isso vale para as leituras da ficha, não para qualquer dia e lugar.`,
        ),
        q(
          'Quanto encurtou entre 8 h e 10 h?',
          `${h + m} − ${h} = ${m} cm. Não confunda a marca final com a mudança.`,
        ),
        q(
          'A haste encolheu? Como conferir?',
          'Não é necessário que tenha encolhido. Meça a altura da mesma haste e mantenha a superfície onde a sombra foi marcada.',
        ),
      ],
    );
  }
  if (k === 'sound') {
    const x = a * b,
      y = x * 2;
    return make(
      'Marcas de vibração',
      'Um som nasce de uma vibração. Mais ciclos no mesmo tempo indicam maior frequência; isso não é o mesmo que tocar mais forte.',
      `Um programa desenhou uma marca a cada vibração de duas réguas. As duas janelas de registro duraram o mesmo tempo.`,
      'Janela de observação',
      ['Régua A', 'Régua B'],
      [[x + ' ciclos', y + ' ciclos']],
      [
        q('Qual régua vibrou mais vezes?', `B: ${y} ciclos, o dobro de ${x}.`),
        q(
          'Podemos dizer qual soou mais alto em volume?',
          'Não pelos números da ficha: eles contam ciclos, não a amplitude da vibração.',
        ),
        q(
          'Se a janela B durasse o dobro da A, ainda valeria a comparação direta?',
          `Não. ${y} ciclos no dobro do tempo teriam a mesma frequência de ${x} no tempo original.`,
        ),
      ],
    );
  }
  if (k === 'soil' || k === 'water') {
    const input = 10 * (a + b),
      v = 5 * a,
      w = 5 * (a + 1);
    return make(
      k === 'soil' ? 'Por onde a água passa?' : 'O estoque que muda',
      k === 'soil'
        ? 'Comparar o escoamento pede a mesma quantidade de água, a mesma área e o mesmo tempo de coleta. A água não coletada pode ficar retida ou seguir outro caminho.'
        : 'Uma entrada não é um estoque. No balanço de um recipiente, some o que entrou e desconte o que saiu durante o mesmo intervalo.',
      k === 'soil'
        ? `Duas bandejas receberam ${input} mL de água cada. Ao fim de um minuto mediu-se o volume que saiu de cada borda.`
        : `Dois recipientes começaram vazios. Em cada um entraram ${input} mL; o que saiu foi recolhido em copos separados. Nesta conta não há outras entradas nem perdas.`,
      'Ensaio ilustrativo',
      ['Recipiente', 'Entrada', 'Saída'],
      [
        ['A', input + ' mL', v + ' mL'],
        ['B', input + ' mL', w + ' mL'],
      ],
      [
        q('Qual foi a diferença entre as saídas?', `B liberou ${w - v} mL a mais: ${w} − ${v}.`),
        q(
          k === 'soil'
            ? 'Quanto não chegou ao copo A nesse minuto?'
            : 'Quanto restou no recipiente A?',
          `${input} − ${v} = ${input - v} mL. ${k === 'soil' ? 'Isso não mede diretamente quanto evaporou.' : 'Esse é o estoque final no modelo.'}`,
        ),
        q(
          'Uma repetição bastaria para caracterizar todos os recipientes do mesmo tipo?',
          'Não. Repita com condições registradas e examine a variação antes de ampliar a conclusão.',
        ),
      ],
    );
  }
  if (k === 'phase' || k === 'mix' || k === 'mass' || k === 'solution') {
    const mass = a * d,
      water = 100 * d + 10 * b,
      vol = 2 * d;
    return make(
      k === 'phase'
        ? 'Gelo dentro do pote'
        : k === 'solution'
          ? 'O que muda ao diluir?'
          : 'Um balanço da mistura',
      k === 'phase'
        ? 'Na fusão, a água passa de sólida a líquida. Num sistema fechado, mudar de estado não faz a matéria desaparecer.'
        : k === 'solution'
          ? 'A concentração em g/L é a massa de soluto dividida pelo volume final da solução em litros. Diluir muda o volume, não a massa de soluto que já estava ali.'
          : 'Na mistura, registre a massa de cada componente. Se nada entra ou sai durante o processo, a soma das massas se conserva.',
      k === 'phase'
        ? 'No modelo, um pote tampado contém gelo e água líquida. Considere apenas a massa do conteúdo, sem a embalagem.'
        : k === 'solution'
          ? 'Uma solução aquosa de corante serve de modelo matemático. A tabela informa o volume final, não a soma presumida de volumes. Não é uma receita para consumo.'
          : 'Numa simulação, água e sal ficam num recipiente que não perde material. A observação de uma mistura uniforme não significa que o sal desapareceu.',
      'Sistema observado',
      k === 'solution'
        ? ['Massa de corante', 'Volume da solução']
        : ['Água líquida', k === 'phase' ? 'Gelo' : 'Sal'],
      [
        [
          k === 'solution' ? mass + ' g' : water + ' g',
          k === 'solution' ? vol + ' L' : mass + ' g',
        ],
      ],
      k === 'solution'
        ? [
            q('Qual é a concentração?', `${mass} ÷ ${vol} = ${fmt(mass / vol)} g/L.`),
            q(
              'Se dobrar o volume acrescentando somente água, qual a nova concentração?',
              `A massa é a mesma: ${mass} ÷ ${2 * vol} = ${fmt(mass / (2 * vol))} g/L.`,
            ),
            q(
              'Metade da solução homogênea é retirada. A concentração da metade restante muda?',
              `Não. Massa e volume caem na mesma proporção; permanece ${fmt(mass / vol)} g/L antes da diluição.`,
            ),
          ]
        : [
            q(
              'Qual é a massa total inicial?',
              `${water} + ${mass} = ${water + mass} g, sem a embalagem.`,
            ),
            q(
              k === 'phase'
                ? 'Quanto haverá de líquido se todo o gelo derreter?'
                : 'Dizer “não vejo os grãos” demonstra que não há sal?',
              k === 'phase'
                ? `${water + mass} g, se a água ficar toda no pote.`
                : `Não. Os ${mass} g continuam no sistema mesmo que o sal esteja dissolvido.`,
            ),
            q(
              'Se a balança mostrar menos massa após abrir o pote, o que investigar?',
              'Verifique se algo saiu do recipiente, inclusive vapor ou gotas, e se a embalagem foi incluída nas duas pesagens.',
            ),
          ],
    );
  }
  if (k === 'web') {
    const [p, h, car] = pick(chains, j + c.grade);
    return make(
      'A seta indica transferência',
      'Numa cadeia alimentar, a seta aqui parte do alimento para quem o consome. É uma representação parcial de uma rede: o mesmo ser vivo pode ter outras relações.',
      `Um painel registra duas ligações: ${p} → ${h}; ${h} → ${car}. Leia o sentido das setas antes de prever o que uma mudança poderia causar.`,
      'Duas relações observadas',
      ['Recurso', 'Consumidor'],
      [
        [p, h],
        [h, car],
      ],
      [
        q(
          'Qual ser aparece primeiro como consumidor e depois como recurso?',
          `${h}. Recebe matéria e energia de ${p} e aparece como alimento de ${car}.`,
        ),
        q(
          `Se ${h} se tornar menos disponível, podemos garantir que ${car} desaparecerá?`,
          `Não. O painel não diz se ${car} dispõe de outros alimentos ou pode se deslocar.`,
        ),
        q(
          'Decompositores não aparecem. Isso significa que não atuam?',
          `Não. Este recorte segue só duas ligações. Fungos e outros decompositores participam da reciclagem de matéria orgânica.`,
        ),
      ],
      { kind: 'cadeia', names: [p, h, car] },
    );
  }
  if (k === 'heat' || k === 'thermal' || k === 'weather') {
    const x = r(15, 25),
      y = x + (k === 'weather' ? a : 2 * a),
      z = k === 'weather' ? x + b : y - a;
    return make(
      k === 'weather' ? 'Um dia não é o clima' : 'O caminho da diferença térmica',
      k === 'weather'
        ? 'Tempo atmosférico descreve condições em um momento. Clima exige distribuições de muitos anos, não a repetição de três medidas num único dia.'
        : 'Temperatura descreve o estado térmico; calor é energia em trânsito por diferença de temperatura. Um termômetro não mede diretamente uma quantidade de calor.',
      k === 'weather'
        ? 'No mesmo posto de observação, três temperaturas do ar foram anotadas à sombra. O instrumento e a altura foram mantidos.'
        : 'Um termômetro acompanhou uma amostra de água. Entre a primeira e a segunda leitura, ela recebeu energia; entre a segunda e a terceira, perdeu parte dela.',
      'Leituras simuladas',
      ['Primeira', 'Segunda', 'Terceira'],
      [[x + ' °C', y + ' °C', z + ' °C']],
      [
        q('Qual foi a mudança da primeira para a segunda leitura?', `${y} − ${x} = +${y - x} °C.`),
        q(
          k === 'weather'
            ? 'O que falta para falar em tendência climática?'
            : 'O que se pode afirmar sobre a última etapa?',
          k === 'weather'
            ? 'Uma série longa e comparável, com informações sobre instrumentos e local. Três leituras não separam clima de variação diária.'
            : `A temperatura caiu ${y - z} °C. Não é possível obter a energia perdida só com essa diferença.`,
        ),
        q(
          'Qual é a amplitude das três leituras?',
          `Maior menos menor: ${Math.max(x, y, z)} − ${Math.min(x, y, z)} = ${Math.max(x, y, z) - Math.min(x, y, z)} °C.`,
        ),
      ],
      {
        kind: 'barras',
        labels: ['Primeira', 'Segunda', 'Terceira'],
        values: [x, y, z],
        unit: '°C',
      },
    );
  }
  if (k === 'strata') {
    const pts = pick(
      [
        ['areia fina', 'argila', 'cascalho'],
        ['argila', 'areia grossa', 'areia fina'],
        ['silte', 'cascalho', 'argila'],
        ['cascalho', 'silte', 'areia fina'],
      ],
      j,
    );
    return make(
      'Três camadas, duas hipóteses',
      'Em uma sequência sedimentar não invertida, a deposição de uma camada inferior precede a da que a recobre. Ordem relativa não fornece idades em anos.',
      `O desenho de um corte ideal mostra três camadas contínuas. Não há dobramento nem falha no modelo. As espessuras foram medidas, mas a equipe não conhece as taxas de deposição.`,
      'Corte do topo para a base',
      ['Posição', 'Material', 'Espessura'],
      [
        ['Topo', pts[0], a + ' cm'],
        ['Meio', pts[1], b + ' cm'],
        ['Base', pts[2], d + ' cm'],
      ],
      [
        q(
          'Qual material foi depositado primeiro nesse modelo?',
          `O da base, ${pts[2]}. A resposta depende da condição de camadas não invertidas.`,
        ),
        q(
          'A camada mais espessa levou necessariamente mais tempo?',
          'Não. Seria preciso conhecer as taxas de deposição e possíveis interrupções.',
        ),
        q(
          'Qual espessura se atravessa antes de chegar à base?',
          `${a} + ${b} = ${a + b} cm até o início da camada inferior.`,
        ),
      ],
    );
  }
  if (k === 'lever') {
    const arm = a,
      other = 2 * a,
      load = 2 * b;
    return make(
      'Equilibrar faz pensar em distância',
      'Numa alavanca ideal em equilíbrio, os momentos dos dois lados têm o mesmo módulo: força × distância perpendicular ao apoio. Afastar o ponto de aplicação reduz a força necessária.',
      `Na simulação, a barra horizontal tem peso desprezível. Duas forças verticais atuam em lados opostos do apoio.`,
      'Ensaio no papel',
      ['Lado', 'Distância ao apoio', 'Força'],
      [
        ['A', arm + ' cm', load + ' N'],
        ['B', other + ' cm', 'a determinar'],
      ],
      [
        q('Qual força em B equilibra a barra?', `${load} × ${arm} ÷ ${other} = ${b} N.`),
        q(
          'Se B for aproximado até a mesma distância de A, qual força será necessária?',
          `Serão ${load} N: braços iguais pedem forças iguais nas condições dadas.`,
        ),
        q(
          'Por que comparar só as forças pode enganar?',
          `A força menor tem um braço maior. Neste exemplo os dois produtos valem ${load * arm} N·cm.`,
        ),
      ],
    );
  }
  if (k === 'power' || k === 'budget' || k === 'albedo' || k === 'circuit') {
    const watts = a * 10,
      h = b,
      inc = 10 * d,
      ref = pick([0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6], j);
    if (k === 'albedo' || k === 'budget') {
      return make(
        'A parte que retorna',
        'O albedo é a fração da radiação incidente refletida. Para uma superfície opaca no modelo, a parcela não refletida é absorvida; isso não fornece diretamente a temperatura.',
        `No ensaio ideal, ${inc} unidades de energia chegam a um painel opaco. A ficha informa a fração refletida. Compare as parcelas usando a mesma unidade.`,
        'Balanço radiativo',
        ['Incidente', 'Albedo'],
        [[inc + ' unidades', fmt(ref)]],
        [
          q('Quantas unidades retornam?', `${inc} × ${fmt(ref)} = ${fmt(inc * ref)} unidades.`),
          q(
            'Qual é a parcela absorvida?',
            `${inc} − ${fmt(inc * ref)} = ${fmt(inc * (1 - ref))} unidades.`,
          ),
          q(
            'Dobrar a energia incidente dobra o albedo?',
            `Não. Se a fração continuar ${fmt(ref)}, o refletido dobra, mas a razão não muda.`,
          ),
        ],
      );
    }
    if (k === 'circuit') {
      const v = d * 3,
        res = 3 * b;
      return make(
        'Tensão não é corrente',
        'Num resistor ôhmico ideal, a razão entre tensão e corrente é a resistência. Estas são simulações de papel: não monte circuitos nem mexa em tomadas.',
        `Compare dois resistores ideais submetidos à mesma tensão. Um deles oferece o dobro da resistência do outro.`,
        'Circuitos independentes',
        ['Ramo', 'Tensão', 'Resistência'],
        [
          ['A', v + ' V', res + ' Ω'],
          ['B', v + ' V', 2 * res + ' Ω'],
        ],
        [
          q('Calcule a corrente em A.', `I = U/R = ${v}/${res} ≈ ${fmt(v / res)} A.`),
          q(
            'A corrente em B aumenta ou diminui?',
            `Cai à metade: ${v}/${2 * res} ≈ ${fmt(v / (2 * res))} A.`,
          ),
          q(
            'Duas tensões iguais bastam para garantir correntes iguais?',
            `Não. Nesta ficha a tensão é igual e as resistências são diferentes.`,
          ),
        ],
      );
    }
    return make(
      'Horas de uso, energia de uso',
      'Potência é energia por tempo. Para calcular kWh, converta W em kW e multiplique pelas horas de uso; não multiplique pelo número de horas do dia se o aparelho ficou desligado.',
      `Uma luminária ideal trabalha com potência constante. O registro já descontou os períodos em que ela ficou desligada.`,
      'Etiqueta e uso',
      ['Potência', 'Tempo ligado'],
      [[watts + ' W', h + ' h']],
      [
        q(
          'Qual foi o consumo nessa sessão?',
          `${watts} W = ${fmt(watts / 1000)} kW. Em ${h} h: ${fmt((watts * h) / 1000)} kWh.`,
        ),
        q(
          'Duas luminárias iguais ligadas pela metade do tempo consomem quanto?',
          `As duas juntas consomem os mesmos ${fmt((watts * h) / 1000)} kWh: o dobro da potência pela metade do tempo.`,
        ),
        q(
          'É possível dar um preço em reais com a etiqueta?',
          `Não. É preciso uma tarifa por kWh e as condições de cobrança, não apenas a potência ${watts} W.`,
        ),
      ],
    );
  }
  if (k === 'speed' || k === 'space' || k === 'flux') {
    const time = a,
      dist = a * b,
      x = d,
      signal = 100 * d * d;
    if (k === 'flux') {
      return make(
        'O mesmo brilho intrínseco',
        'Uma fonte pontual isotrópica distribui a energia em esferas. Sem absorção, a irradiância varia com o inverso do quadrado da distância.',
        `Um detector não saturado recebe ${signal} unidades à distância de referência. Ele é levado a uma distância ${x} vezes maior da mesma fonte.`,
        'Comparação do modelo',
        ['Distância relativa', 'Leitura'],
        [
          ['1', signal + ' unidades'],
          [x, 'a prever'],
        ],
        [
          q('Qual é a nova leitura?', `${signal} ÷ ${x}² = 100 unidades.`),
          q(
            'A fonte perdeu potência ao afastarmos o detector?',
            'Não. Mudou a área sobre a qual a energia se distribui, não a potência emitida.',
          ),
          q(
            'Se dois astros parecem igualmente brilhantes, suas potências são necessariamente iguais?',
            'Não. Uma potência maior e uma distância maior podem produzir a mesma irradiância no observador.',
          ),
        ],
      );
    }
    if (k === 'space') {
      const unit = 150,
        au = a + d;
      return make(
        'Um mapa de milhões de quilômetros',
        'Para comparar distâncias astronômicas, pode-se usar a unidade astronômica (UA). Neste cálculo adote a aproximação de 150 milhões de km por UA.',
        `Um ponto fictício no mapa está a ${au} UA do Sol. Um segundo ponto está na mesma direção, ${d} UA mais perto do Sol. Os pontos não representam órbitas de planetas conhecidos.`,
        'Mapa radial',
        ['Ponto', 'Distância ao Sol'],
        [
          ['A', au + ' UA'],
          ['B', a + ' UA'],
        ],
        [
          q(
            'Qual é a separação entre os pontos?',
            `Na mesma semirreta: ${au} − ${a} = ${d} UA, cerca de ${d * unit} milhões de km.`,
          ),
          q(
            'Se os pontos estivessem em lados opostos do Sol, serviria a mesma subtração?',
            `Não. Somaríamos: ${au + a} UA, ou ${fmt((au + a) * unit)} milhões de km.`,
          ),
          q(
            'Por que o resultado em km é aproximado?',
            `Usamos ${unit} milhões de km por UA, uma aproximação declarada, e posições idealizadas.`,
          ),
        ],
      );
    }
    return make(
      'O relógio não para na pausa',
      'Rapidez média no percurso é distância total dividida pelo tempo total, incluindo pausas. Isso não revela todas as velocidades em cada instante.',
      `Um carrinho percorre ${dist} m em ${time} s e fica parado mais ${d} s. O relógio do observador funciona do início ao fim.`,
      'Registro de movimento',
      ['Etapa', 'Distância', 'Duração'],
      [
        ['Andando', dist + ' m', time + ' s'],
        ['Parado', '0 m', d + ' s'],
      ],
      [
        q('Qual é a rapidez média enquanto anda?', `${dist} ÷ ${time} = ${b} m/s.`),
        q(
          'Recalcule para a sessão completa.',
          `${dist} ÷ (${time}+${d}) ≈ ${fmt(dist / (time + d))} m/s. A distância é a mesma e o tempo aumentou.`,
        ),
        q(
          'O carrinho precisa ter mantido a mesma rapidez a cada segundo?',
          'Não. Diferentes trajetórias no tempo podem dar a mesma distância e a mesma duração totais.',
        ),
      ],
    );
  }
  if (k === 'field' || k === 'detect') {
    const limit = a + 3,
      values = [limit - 2, limit, limit + b, limit - 1];
    return make(
      'O que ficou abaixo do limiar',
      'Um instrumento só registra sinais nas condições para as quais foi projetado. Ausência de registro não equivale automaticamente a ausência do fenômeno.',
      `No modelo, o aparelho conta um evento quando o sinal é maior ou igual a ${limit} unidades. Os quatro sinais verdadeiros são conhecidos porque a equipe trabalha com uma simulação.`,
      'Sinais de teste',
      ['A', 'B', 'C', 'D'],
      [values],
      [
        q(
          'Quais sinais entram no catálogo?',
          `B (${limit}) e C (${limit + b}). O próprio limiar está incluído; A e D ficam abaixo.`,
        ),
        q(
          'Qual fração dos eventos ficou de fora?',
          `2 de 4, ou 50%. Essa é a fração desta simulação, não uma taxa universal.`,
        ),
        q(
          `Se o limiar subir uma unidade, o que muda?`,
          `B deixa de ser contado; apenas C continua no catálogo. O número de eventos que existiam não mudou.`,
        ),
      ],
    );
  }
  throw Error('Modelo de ciências ausente: ' + k);
}
