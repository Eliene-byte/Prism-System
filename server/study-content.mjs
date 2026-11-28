// Original companion practice. Never import the school's assessment bank or publish these keys in a client bundle.
const pick = (prompt, choices, hint, solution) => ({
  kind: 'objetiva',
  prompt,
  choices,
  hint,
  solution,
}); // authoring order: correct, then distractors; shuffled for each saved series
const write = (prompt, hint, solution) => ({
  kind: 'aberta',
  prompt,
  hint,
  solution,
});
const strand = (label, bankIds, items) => ({ label, bankIds, items });
// Each focus: entry, scaffold, transfer, extended transfer, written explanation, written challenge.
export const chapters = {
  medidas: {
    title: 'Formas e medidas',
    subject: 'Matemática',
    summary:
      'Contorno e superfície respondem a perguntas diferentes. Para cercar, some comprimentos em metros. Para revestir, conte quadrados de um metro de lado: o resultado é uma área em metros quadrados.',
    focuses: {
      contorno: strand(
        'Medir o contorno',
        ['p1'],
        [
          pick(
            'Uma moldura retangular mede 6 cm por 2 cm. Quanto barbante acompanha a borda inteira?',
            ['16 cm', '12 cm', '8 cm'],
            'Faça uma marca no ponto de partida. Quantos lados você percorre para voltar a ele?',
            'O caminho é 6 + 2 + 6 + 2 = 16 cm. Multiplicar os lados mediria a superfície.',
          ),
          pick(
            'Uma joaninha anda pelos quatro lados de um quadrado de 3 cm. Ela percorre…',
            ['12 cm', '9 cm', '6 cm'],
            'Desenhe quatro segmentos iguais e escreva 3 em cada um.',
            'Há quatro trechos de 3 cm: 4 × 3 = 12 cm.',
          ),
          pick(
            'Um canteiro de 8 m por 3 m terá uma passagem de 2 m sem cerca. Quanto arame é necessário para uma volta?',
            ['20 m', '22 m', '24 m'],
            'Calcule a volta completa antes de descontar a passagem.',
            'A volta mede 2 × (8 + 3) = 22 m. Sem cercar a passagem, restam 20 m.',
          ),
          pick(
            'Uma moldura retangular tem 30 cm de contorno. Os lados menores medem 5 cm cada. Quanto mede cada lado maior?',
            ['10 cm', '20 cm', '15 cm'],
            'Retire os dois lados conhecidos. O que representam os dois trechos que sobram?',
            '30 − 2 × 5 = 20 cm para os dois lados maiores; cada um mede 10 cm.',
          ),
          write(
            'Uma pessoa somou apenas 6 + 2 para medir a moldura de 6 cm por 2 cm. Explique o que ficou de fora.',
            'Imagine percorrer o caminho de volta ao ponto de partida.',
            'A soma conta somente dois lados. Ainda faltam outro lado de 6 cm e outro de 2 cm. A volta inteira mede 16 cm.',
          ),
          write(
            'Proponha dois retângulos diferentes que possam receber a mesma fita de 24 cm na borda. Confira suas contas.',
            'Os comprimentos de dois lados vizinhos devem somar a metade de 24.',
            'Um retângulo de 8 por 4 cm e outro de 7 por 5 cm: em ambos, somar os quatro lados dá 24 cm. Há outras respostas corretas.',
          ),
        ],
      ),
      superficie: strand(
        'Comparar superfícies',
        ['p2', 'p8'],
        [
          pick(
            'Um mosaico tem três fileiras de cinco peças quadradas iguais, sem espaços. Quantas peças cobrem a superfície?',
            ['15', '16', '8'],
            'Conte uma fileira completa antes de multiplicar pelo número de fileiras.',
            '3 fileiras × 5 peças por fileira = 15 peças.',
          ),
          pick(
            'Quantos quadrados de 1 m² cobrem um piso de 2 m por 4 m, sem sobreposição?',
            ['8', '12', '6'],
            'Desenhe duas linhas com quatro casas em cada.',
            'As duas fileiras de quatro quadrados somam 8 m².',
          ),
          pick(
            'Um painel de 3 m por 6 m tem a mesma área que outro de largura 2 m. Qual é o comprimento do outro?',
            ['9 m', '7 m', '6 m'],
            'Calcule a área do primeiro; divida pela largura do segundo.',
            'São 18 m². Como 2 × 9 = 18, o segundo comprimento é 9 m.',
          ),
          pick(
            'Uma sala de 5 m por 4 m tem um canto de 2 m por 2 m fora do revestimento. Quantos metros quadrados serão revestidos?',
            ['16 m²', '18 m²', '24 m²'],
            'Subtraia áreas, não comprimentos.',
            'A sala inteira tem 20 m². O canto ocupa 4 m²; sobram 16 m².',
          ),
          write(
            'Duas hortas têm 18 m²: uma mede 3 por 6 m, a outra 2 por 9 m. A área igual garante a mesma cerca?',
            'Calcule separadamente a superfície e os quatro lados de cada horta.',
            'Não. A área é 18 m² nas duas, mas os perímetros são 18 m e 22 m. Cobrir o chão não é o mesmo que contorná-lo.',
          ),
          write(
            'Desenhe um retângulo de 24 m². Troque as medidas, mantendo a área e reduzindo o perímetro. Mostre a comparação.',
            'Experimente pares inteiros cujo produto seja 24.',
            'De 2 × 12 m para 4 × 6 m: as áreas continuam em 24 m², e o perímetro cai de 28 para 20 m. A justificativa pode usar outros pares.',
          ),
        ],
      ),
    },
  },
  folhas: {
    title: 'O mundo das folhas',
    subject: 'Ciências',
    summary:
      'Uma descrição diz o que outra pessoa pode conferir. Uma hipótese propõe uma explicação a testar. Registre lado, forma, medida e condição de observação antes de comparar dois exemplares.',
    focuses: {
      observar: strand(
        'Separar observação e explicação',
        ['p3', 'p7', 'i4'],
        [
          pick(
            'Qual registro sobre uma folha pode ser conferido com uma régua?',
            ['O comprimento é 7 cm.', 'Ela é a mais bonita.', 'Ela está contente.'],
            'Procure uma medida que outra pessoa poderia repetir.',
            'O comprimento tem grandeza e unidade. Beleza e sentimento não são medidas da folha.',
          ),
          pick(
            '“Vi duas pontas na borda.” Essa frase é uma…',
            ['observação', 'explicação da causa', 'previsão do futuro'],
            'A frase descreve algo visto ou explica por que ocorreu?',
            'Ela registra uma característica visível, sem propor uma causa.',
          ),
          pick(
            'Duas folhas têm furos. Qual frase é hipótese, não constatação?',
            [
              'Um inseto pode ter feito os furos.',
              'Há três furos na primeira.',
              'Um furo fica junto à borda.',
            ],
            'Qual frase exige investigar o que aconteceu antes da observação?',
            'A autoria dos furos é uma explicação possível; ver os furos não basta para confirmá-la.',
          ),
          pick(
            'Uma foto de uma folha não inclui uma escala. O que se pode defender apenas pela imagem?',
            [
              'Há recortes na borda visível.',
              'A folha mede exatamente 12 cm.',
              'O solo estava seco.',
            ],
            'Procure um detalhe da imagem que não exija medir ou conhecer o ambiente.',
            'O contorno pode ser descrito. Tamanho real e condições do solo exigem evidência adicional.',
          ),
          write(
            'Reescreva “esta folha é estranha” como uma descrição que outra turma possa conferir.',
            'Escolha um detalhe de forma, quantidade ou medida.',
            'Por exemplo: a lâmina tem duas pontas e uma nervura mais espessa no centro. O importante é descrever algo verificável.',
          ),
          write(
            'Uma folha tem uma mancha. Dê uma observação, uma hipótese e uma maneira de distinguir as duas.',
            'Separe “vejo” de “pode ter acontecido”.',
            'Vejo uma mancha marrom de 1 cm. Ela pode ter surgido por atrito. Eu compararia registros da folha antes e depois; só a cor não prova a causa.',
          ),
        ],
      ),
      comparar: strand(
        'Comparar registros de folhas',
        ['p5'],
        [
          pick(
            'Como comparar o comprimento de duas folhas de maneira justa?',
            [
              'Medir da base à ponta com a mesma unidade.',
              'Usar só o tamanho da foto.',
              'Medir uma pela largura e outra pelo comprimento.',
            ],
            'As duas medidas precisam significar a mesma coisa.',
            'Use os mesmos pontos de referência e a mesma unidade nas duas folhas.',
          ),
          pick(
            'A ponta de uma folha está na marca 9 cm e a base na marca 2 cm. Qual o comprimento?',
            ['7 cm', '9 cm', '11 cm'],
            'A base não está no zero. Conte o intervalo entre as marcas.',
            'O intervalo é 9 − 2 = 7 cm.',
          ),
          pick(
            'Uma turma registrou 60 mm; outra, 6 cm para a mesma folha. Os comprimentos…',
            ['são iguais', 'diferem em 54 cm', 'não podem ser comparados'],
            'Lembre quantos milímetros cabem em um centímetro.',
            '6 cm equivalem a 60 mm; as unidades mudaram, o comprimento não.',
          ),
          pick(
            'Para comparar nervuras em folhas fotografadas com ampliações diferentes, o que acrescentar?',
            ['Uma escala em cada foto.', 'Um título mais longo.', 'Uma moldura igual.'],
            'Uma distância na imagem deve poder ser convertida em distância real.',
            'A escala permite interpretar cada ampliação e comparar dimensões reais.',
          ),
          write(
            'Escreva uma instrução para outra pessoa repetir sua medida de uma folha.',
            'Indique início, fim e unidade.',
            'Alinhe a base da lâmina ao zero, estenda a folha sem esticar e leia, em centímetros, a marca na ponta.',
          ),
          write(
            'Duas equipes discordam em 1 cm na medida da mesma folha. Como investigariam a diferença antes de escolher um valor?',
            'Confira pontos de referência e posição da régua.',
            'Repetiriam a medida com a mesma unidade, alinhando a base no zero e usando o mesmo ponto final. Comparariam os registros, não a opinião de quem mediu.',
          ),
        ],
      ),
    },
  },
  terra: {
    title: 'Uma Terra em movimento',
    subject: 'Geografia e Ciências',
    summary:
      'Uma volta completa do globo representa aproximadamente 24 horas. Com a fonte de luz fixa, cada lugar entra e sai da parte iluminada conforme a Terra gira. O modelo explica a alternância, mas não reproduz escala nem distâncias reais.',
    focuses: {
      giro: strand(
        'Relacionar ângulo e tempo',
        ['f1'],
        [
          pick(
            'No modelo de rotação uniforme, um quarto de volta corresponde a quanto tempo?',
            ['6 h', '4 h', '12 h'],
            'Divida um dia em quatro partes iguais.',
            '24 h ÷ 4 = 6 h. Um quarto de 360° é 90°.',
          ),
          pick(
            'Quantos graus há em meia volta?',
            ['180°', '90°', '360°'],
            'Dobre dois meios para formar a volta de 360°.',
            '360° ÷ 2 = 180°.',
          ),
          pick(
            'Uma marca gira 75° no modelo de 24 h. Qual intervalo representa?',
            ['5 h', '3 h', '8 h'],
            'Em uma hora o modelo gira 360° ÷ 24.',
            'O ritmo é 15° por hora. 75° ÷ 15°/h = 5 h.',
          ),
          pick(
            'Depois de 7 h 30 min, por quanto a marca girou no modelo?',
            ['112,5°', '105°', '120°'],
            'Use 7,5 horas e 15 graus por hora.',
            '7,5 × 15° = 112,5°. A meia hora acrescenta 7,5°.',
          ),
          write(
            'Explique a uma colega por que 45° não correspondem a 45 minutos nesse modelo.',
            'Compare a unidade de ângulo com a unidade de tempo.',
            'O ângulo não é uma duração. O modelo associa 15° a uma hora; 45° correspondem a três horas.',
          ),
          write(
            'Crie e resolva um problema com um giro maior que meia volta e menor que uma volta inteira.',
            'Escolha um múltiplo de 15° entre 180° e 360°.',
            'Um exemplo: quanto tempo para 225°? Dividindo 225 por 15, são 15 h. Outra medida com raciocínio equivalente também vale.',
          ),
        ],
      ),
      modelo: strand(
        'Interpretar iluminação e modelo',
        ['f2', 'f7'],
        [
          pick(
            'A marca de uma cidade fica voltada para a lâmpada. O modelo indica…',
            ['dia na cidade', 'noite no planeta inteiro', 'mudança de estação'],
            'Observe se a marca recebe luz diretamente.',
            'A marca está no hemisfério iluminado. Isso representa dia naquele lugar.',
          ),
          pick(
            'Para testar apenas a rotação no modelo, o que mover?',
            [
              'O globo, mantendo a lâmpada fixa.',
              'A lâmpada e a marca juntas.',
              'A lâmpada ao redor da sala.',
            ],
            'Mude uma condição de cada vez.',
            'Girar o globo com a fonte parada permite seguir a iluminação de um ponto.',
          ),
          pick(
            'Duas marcas opostas no equador estão, respectivamente, de frente e de costas para a luz. Após meia volta…',
            ['elas trocam de condição', 'as duas ficam iluminadas', 'a lâmpada precisa se apagar'],
            'Siga as marcas, não a posição da mesa.',
            'Meia volta troca o lado de cada ponto. A luz continua acesa; muda a posição em relação a ela.',
          ),
          pick(
            'Qual limitação importa ao usar uma lanterna muito próxima de uma bola?',
            [
              'Os raios se espalham mais que os solares ao chegar à Terra.',
              'A bola não pode representar rotação alguma.',
              'A lanterna reproduz a escala real do Sol.',
            ],
            'Pense na distância da fonte e na direção dos raios.',
            'A fonte próxima diverge bastante. A luz solar que chega à Terra pode ser aproximada por raios paralelos.',
          ),
          write(
            'Descreva o que se observa quando uma marca sai da parte iluminada. Evite dizer que o Sol se apagou.',
            'Fale da posição da marca em relação à luz.',
            'A rotação leva a marca ao lado que não recebe luz direta. Para aquela cidade, o modelo passa do dia para a noite.',
          ),
          write(
            'Proponha um teste para a previsão: “duas cidades opostas no equador terão meio-dia ao mesmo tempo”.',
            'Marque dois pontos opostos e mantenha a fonte fixa.',
            'Volto uma marca para a luz: a oposta fica no lado escuro. Giro a bola e elas trocam de lado. O modelo contradiz a previsão, sem representar as distâncias reais.',
          ),
        ],
      ),
    },
  },
  asas: {
    title: 'O desenho das asas',
    subject: 'Arte e formas',
    summary:
      'Com um adulto, acompanhe as marcas dos dois lados de uma dobra. Um par reúne dois elementos correspondentes. Em uma faixa repetida, encontre o menor grupo que volta a aparecer.',
    focuses: {
      pares: strand(
        'Reconhecer pares e espelhos',
        ['i2', 'i5'],
        [
          pick(
            'Há três borboletas de papel. Cada uma vai receber um par de asas. Quantas asas separar?',
            ['Seis.', 'Três.', 'Duas.'],
            'Coloque duas fichas ao lado de cada borboleta.',
            'Cada par tem duas asas. Três pares reúnem seis asas.',
          ),
          pick(
            'Uma asa tem uma pinta junto à dobra. Para fazer um espelho, onde vai a outra pinta?',
            ['Perto da dobra, do outro lado.', 'Na ponta mais distante.', 'Por cima da primeira.'],
            'Imagine fechar o papel pela dobra.',
            'As pintas correspondentes se encontram ao dobrar o papel.',
          ),
          pick(
            'Quatro pintas aparecem de um lado e cada pinta tem uma parceira do outro. Quantas há ao todo?',
            ['Oito.', 'Quatro.', 'Seis.'],
            'Conte primeiro os pares.',
            'São quatro pares de duas pintas, oito no total.',
          ),
          pick(
            'Ao dobrar o desenho, uma marca fica sem parceira. O que se pode dizer?',
            [
              'As marcas não coincidem todas.',
              'Todas as marcas fazem par.',
              'Não existe dobra no papel.',
            ],
            'Veja se cada marca encontra outra.',
            'Uma marca sem parceira basta para perceber que o conjunto não é um espelho perfeito.',
          ),
          write(
            'Com a ajuda de um adulto, conte como conferir se duas marcas fazem par no espelho de papel.',
            'Você pode apontar e pedir que alguém registre sua fala.',
            'Um exemplo de fala: fecho o papel pela linha e vejo se uma marca encosta na outra.',
          ),
          write(
            'Crie uma asa de papel com duas marcas diferentes. Explique como desenharia a outra sem mudar as distâncias.',
            'Use a dobra como referência para cada marca.',
            'Posso dobrar a folha para marcar os pontos no outro lado, mantendo cada ponto à mesma distância da dobra.',
          ),
        ],
      ),
      padrao: strand(
        'Descobrir a unidade que se repete',
        ['i3'],
        [
          pick(
            'A faixa mostra folha, flor, folha, flor, folha. Qual figura vem agora?',
            ['Flor.', 'Folha.', 'Pedra.'],
            'Procure um par que se repete.',
            'O grupo é folha–flor. Depois da folha vem a flor.',
          ),
          pick(
            'Palma, pé, palma, pé. Qual pedacinho se repete?',
            ['Palma e pé.', 'Duas palmas.', 'Só o pé.'],
            'Tente fazer os movimentos de novo.',
            'Cada volta do grupo tem uma palma seguida de um toque do pé.',
          ),
          pick(
            'Na fila sol, sol, lua, sol, sol, lua, o que vem nas próximas duas posições?',
            ['Sol e sol.', 'Lua e lua.', 'Lua e sol.'],
            'Recomece o grupo depois de cada lua.',
            'A unidade é sol–sol–lua. Uma nova unidade começa com dois sóis.',
          ),
          pick(
            'Uma faixa repete azul, amarelo, verde. A sexta peça é…',
            ['verde', 'azul', 'amarela'],
            'Conte dois grupos completos de três peças.',
            'A sexta peça fecha o segundo grupo; a última cor do grupo é verde.',
          ),
          write(
            'Invente um padrão de dois gestos e conte como um colega pode continuar.',
            'Faça o grupo duas vezes antes de parar.',
            'Por exemplo: bater palma, levantar a mão; bater palma, levantar a mão. Depois de levantar a mão, volta a palma.',
          ),
          write(
            'Uma amiga continuou “ponto, ponto, risco” com dois riscos. Como mostrar o grupo que se repete?',
            'Separe as figuras em pequenos grupos.',
            'Posso circular cada grupo de dois pontos e um risco. Depois do risco, começa outro grupo com dois pontos.',
          ),
        ],
      ),
    },
  },
  luz: {
    title: 'O caminho da luz',
    subject: 'Física',
    summary:
      'Ao atravessar uma interface, a frequência da luz permanece a mesma. A velocidade depende do índice do meio. A dispersão ocorre quando componentes de frequências diferentes sofrem desvios diferentes no prisma.',
    focuses: {
      indice: strand(
        'Relacionar índice e propagação',
        ['m1', 'm8'],
        [
          pick(
            'Num meio de índice 1,5, a velocidade da luz vale aproximadamente quanto? Use c = 3 × 10⁸ m/s.',
            ['2 × 10⁸ m/s', '4,5 × 10⁸ m/s', '1,5 m/s'],
            'Use v = c dividido pelo índice.',
            '3 × 10⁸ ÷ 1,5 = 2 × 10⁸ m/s.',
          ),
          pick(
            'Para a mesma frequência, o material com maior índice tem…',
            ['menor velocidade da luz', 'maior velocidade da luz', 'frequência nula'],
            'Mantenha c fixo em v = c/n.',
            'Ao aumentar o denominador, a velocidade diminui.',
          ),
          pick(
            'Em incidência perpendicular do ar ao vidro, qual afirmação é possível?',
            [
              'Mudar de velocidade sem mudar de direção.',
              'Dobrar a frequência necessariamente.',
              'Desviar sempre para o lado.',
            ],
            'O ângulo com a normal é zero.',
            'A refração envolve mudança de velocidade. Incidindo pela normal, o raio transmitido não precisa mudar de direção.',
          ),
          pick(
            'A velocidade passa de 3 × 10⁸ para 2 × 10⁸ m/s. A frequência permanece fixa. O comprimento de onda passa a…',
            ['dois terços do inicial', 'uma vez e meia o inicial', 'o mesmo valor'],
            'Compare os dois lados de v = λf com f constante.',
            'O comprimento de onda é proporcional à velocidade nessa situação. A razão é 2/3.',
          ),
          write(
            'Explique por que refração não é sinônimo de “virar para o lado”.',
            'Pense em um feixe que chega perpendicularmente à interface.',
            'Há mudança de velocidade na passagem entre meios de índices diferentes. Na incidência normal pode não haver desvio angular.',
          ),
          write(
            'Um material A tem índice 1,2 e B tem índice 1,8. Compare as velocidades para a mesma frequência e justifique.',
            'Forme a razão vB/vA usando c/n.',
            'vB/vA = 1,2/1,8 = 2/3. A velocidade no meio B é dois terços da velocidade em A.',
          ),
        ],
      ),
      espectro: strand(
        'Distinguir refração e dispersão',
        ['m2'],
        [
          pick(
            'Por que um prisma pode separar as cores da luz branca?',
            [
              'O índice depende da frequência da luz.',
              'O prisma cria todas as cores do nada.',
              'A luz branca tem uma única frequência.',
            ],
            'Compare o desvio de componentes diferentes.',
            'As componentes sofrem desvios distintos; assim deixam o prisma em direções diferentes.',
          ),
          pick(
            'Um feixe de uma só frequência atravessa um prisma. Ele pode…',
            [
              'desviar sem formar um espectro de cores',
              'separar-se sempre em sete cores',
              'perder toda a frequência',
            ],
            'Quantas componentes de frequência há para separar?',
            'Há uma componente. Pode haver refração, mas não separação de frequências que não estavam no feixe.',
          ),
          pick(
            'Num modelo, o índice é idêntico para todas as frequências. O que falta para formar um espectro por dispersão?',
            [
              'Desvios diferentes entre as componentes.',
              'Luz com velocidade finita.',
              'Uma fonte mais brilhante.',
            ],
            'Não basta desviar o feixe inteiro na mesma direção.',
            'Sem diferença de índice entre frequências não há desvio diferencial nesse modelo.',
          ),
          pick(
            'Duas telas a distâncias distintas recebem os mesmos feixes emergentes de um prisma. Na tela mais distante, a separação tende a…',
            [
              'aumentar, pois as direções diferem',
              'desaparecer necessariamente',
              'inverter todas as frequências',
            ],
            'Prolongue no papel duas retas que saem em ângulos diferentes.',
            'A diferença de direções gera separação transversal maior com a distância, sem mudar as frequências.',
          ),
          write(
            'Compare as marcas que luz branca e luz monocromática podem formar depois do prisma.',
            'Separe o desvio de um raio da separação de componentes.',
            'Com luz branca podem surgir várias cores em direções diferentes. Com luz monocromática há apenas a faixa da frequência original, embora ela possa desviar.',
          ),
          write(
            'Como distinguir a hipótese “o prisma pinta a luz” da hipótese de separação das componentes?',
            'Faça uma previsão para uma fonte de uma única frequência.',
            'Trocaria a fonte branca por uma monocromática sem mudar o prisma. O segundo feixe pode desviar mas não forma o mesmo espectro multicolorido, como prevê a separação de componentes.',
          ),
        ],
      ),
    },
  },
  coluna: {
    title: 'O que uma coluna conta?',
    subject: 'História',
    summary:
      'Uma fonte material permite observar formas e marcas. Mesmo uma semelhança forte não fixa a data de uma construção. Cruze a observação com registros datados e considere reuso, reformas e autoria.',
    focuses: {
      datar: strand(
        'Delimitar o que a fonte permite datar',
        ['m3', 'p9'],
        [
          pick(
            'Uma foto datada de 1932 mostra a fachada pronta. O que ela sustenta?',
            [
              'A fachada existia quando foi fotografada.',
              'A obra começou em 1932.',
              'Nada mudou desde 1932.',
            ],
            'Separe a data do registro da data da construção.',
            'A foto situa a presença da fachada naquela data. Não registra por si só o início da obra.',
          ),
          pick(
            'Qual dado ajuda a ordenar duas fotos antigas?',
            [
              'A data documentada de cada tomada.',
              'A espessura da moldura.',
              'A foto de que mais gostamos.',
            ],
            'Procure informação sobre o momento do registro.',
            'As datas documentadas permitem ordenar as tomadas, não apenas seus suportes materiais.',
          ),
          pick(
            'Um capitel contemporâneo imita um modelo antigo. Que inferência deve ser evitada?',
            [
              'Tratar a semelhança como prova de antiguidade.',
              'Descrever sua forma visível.',
              'Comparar materiais empregados.',
            ],
            'Um mesmo desenho pode ser retomado em épocas diferentes.',
            'O estilo fornece pistas, mas a cópia atual mostra por que ele não basta para datar.',
          ),
          pick(
            'Em uma foto de 1920 não há varanda; em outra de 1930 a varanda já aparece. Ambas mostram o mesmo trecho completo. Qual conclusão é mais prudente?',
            [
              'A varanda foi acrescentada entre os registros.',
              'Conhecemos o ano exato da obra.',
              'A primeira foto é falsa.',
            ],
            'As datas delimitam um intervalo, não um dia.',
            'Se as tomadas e as datas são confiáveis, a mudança ocorreu entre elas. Outros documentos podem estreitar o intervalo.',
          ),
          write(
            'Escreva uma frase de observação e outra de hipótese sobre uma coluna com volutas.',
            'Use “vejo” para uma e “pode” para a outra.',
            'Vejo espirais no capitel. A forma pode retomar um repertório clássico. A segunda frase exige contexto sobre a obra.',
          ),
          write(
            'Que evidência poderia reduzir o intervalo entre duas fotografias sem confundir reforma com construção original?',
            'Procure um registro com data, endereço e descrição da intervenção.',
            'Um contrato datado que identifique o prédio e a adição da varanda pode estreitar o intervalo. É preciso verificar que se refere à reforma, não à construção inicial.',
          ),
        ],
      ),
      fontes: strand(
        'Cruzar testemunhos independentes',
        ['m4', 'f6'],
        [
          pick(
            'Qual par oferece fontes potencialmente independentes sobre uma obra?',
            [
              'Uma ata municipal e um diário pessoal de obra.',
              'Duas cópias da mesma notícia.',
              'Dois recortes da mesma fotografia.',
            ],
            'Duas cópias não representam duas origens.',
            'Ata e diário podem ter autorias e origens distintas. É necessário verificar como cada registro foi produzido.',
          ),
          pick(
            'Antes de usar uma carta como fonte, convém perguntar…',
            [
              'quem escreveu, quando e para quem',
              'se o papel é o maior do arquivo',
              'se todos concordam com o autor',
            ],
            'Pense nas condições de produção.',
            'Autoria, data e destinatário ajudam a interpretar o ponto de vista da carta.',
          ),
          pick(
            'Dois sites repetem a mesma data e citam a mesma placa. Isso equivale a…',
            [
              'uma origem repetida, não duas confirmações independentes',
              'duas provas independentes',
              'uma data impossível de pesquisar',
            ],
            'Rastreie de onde cada site tirou a informação.',
            'As duas afirmações dependem da mesma placa. É preciso procurar outra origem para confrontá-la.',
          ),
          pick(
            'Uma ata e uma memória oral divergem sobre a inauguração. Qual próximo passo é defensável?',
            [
              'Conferir se descrevem o mesmo evento e buscar outro registro.',
              'Descartar toda a memória oral.',
              'Escolher a data mais antiga automaticamente.',
            ],
            '“Abrir ao público” e “inaugurar oficialmente” podem não coincidir.',
            'Examinar o evento, a finalidade e a data de cada fonte pode explicar a divergência sem apagar uma delas.',
          ),
          write(
            'Indique duas fontes para investigar a história de um prédio e uma pergunta que faria a cada uma.',
            'Escolha registros de origens diferentes.',
            'Em uma planta datada, verificaria o endereço e o projeto. Em um depoimento, perguntaria quando a pessoa conheceu o lugar e o que viu diretamente.',
          ),
          write(
            'Explique por que reunir dez cópias de um relato não resolve uma dúvida sobre a data. Proponha outra busca.',
            'Quantidade de cópias não é independência de evidências.',
            'Todas as cópias podem repetir o mesmo erro. Eu confrontaria o relato com uma ata ou fotografia de procedência verificada, explicitando o que cada fonte pode datar.',
          ),
        ],
      ),
    },
  },
};
export const focusForItem = new Map(
  Object.entries(chapters).flatMap(([chapter, c]) =>
    Object.entries(c.focuses).flatMap(([focus, f]) =>
      f.bankIds.map((id) => [id, { chapter, focus }]),
    ),
  ),
);
export const chapterForResource = (ref) =>
  ({ horta: 'medidas', rotacao: 'terra' })[ref] || (Object.hasOwn(chapters, ref) ? ref : null);
