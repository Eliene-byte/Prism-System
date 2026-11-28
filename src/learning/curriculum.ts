import type { StageId } from '../content';

export type LabId = 'horta' | 'rotacao';
export type Item = {
  prompt: string;
  choices: [string, string, string];
  correct: number;
  explanation: string;
  tiles?: string[];
};
export type Skill = {
  id: string;
  stage: StageId;
  title: string;
  lesson: string;
  teaching: string;
  example: string;
  hint: string;
  intervention: string;
  lab?: LabId;
  items: [Item, Item, Item, Item];
};
const q = (
  prompt: string,
  choices: Item['choices'],
  correct: number,
  explanation: string,
  tiles?: string[],
): Item => ({ prompt, choices, correct, explanation, tiles });
// Stable positions: initial observation, application, then two alternating retrieval tasks.
// These are curricular samples, not standardized tests or a certification of mastery.
export const skills: Skill[] = [
  {
    id: 'formar-pares',
    stage: 'infantil',
    title: 'Formar pares',
    lesson: 'desenho-das-asas',
    teaching:
      'Um par reúne dois elementos. Podemos procurar dois desenhos com a mesma forma e o mesmo tamanho, como se um lado estivesse diante do espelho.',
    example:
      'Escolha duas tampinhas iguais. Coloque uma de cada lado de uma linha de barbante, à mesma distância dela. Desloque uma: ela ainda está na posição que o espelho mostraria?',
    hint: 'Compare uma característica por vez. Comece pelo formato.',
    intervention:
      'Com figuras de papel, convide a criança a formar um par e mostrar o que as duas figuras têm em comum.',
    items: [
      q(
        'Há uma estrela na ponta de uma asa. Para repetir o desenho do outro lado, o que colocar na outra ponta?',
        ['Um círculo.', 'Uma estrela igual.', 'Um quadrado.'],
        1,
        'Uma estrela na mesma posição da outra asa repete a marca.',
      ),
      q(
        'Qual peça forma um par de figuras iguais com este triângulo?',
        ['Outro triângulo do mesmo tamanho.', 'Um círculo grande.', 'Um quadrado pequeno.'],
        0,
        'Os dois triângulos têm a mesma forma e o mesmo tamanho.',
        ['▲'],
      ),
      q(
        'Na mão esquerda há uma ficha redonda. Qual ficha pôr na direita para fazer um par igual?',
        ['A triangular.', 'A quadrada.', 'A redonda do mesmo tamanho.'],
        2,
        'As duas fichas redondas formam o par pedido.',
      ),
      q(
        'Desenhamos uma bolinha perto do corpo da borboleta, na asa esquerda. Onde fica a bolinha que faz o par no espelho?',
        [
          'Na outra asa, também perto do corpo.',
          'No meio da cabeça.',
          'Na ponta distante da mesma asa.',
        ],
        0,
        'A marca no outro lado fica à mesma distância do corpo.',
      ),
    ],
  },
  {
    id: 'contar-marcas',
    stage: 'infantil',
    title: 'Contar sem repetir',
    lesson: 'desenho-das-asas',
    teaching:
      'Aponte para cada marca uma única vez, dizendo um número para cada uma. O último número diz quantas marcas há no grupo.',
    example:
      'Ponha três botões numa caixa. Mova um de cada vez para a mesa e diga “um, dois, três”. Todos saíram da caixa, sem repetir nenhum: são três.',
    hint: 'Toque uma marca por vez. Não pule nem conte a mesma marca duas vezes.',
    intervention:
      'Distribua fichas e peça à criança que mova cada ficha já contada para o outro lado da mesa.',
    items: [
      q(
        'Conte as pintinhas com um adulto. Quantas há nesta fileira?',
        ['Duas.', 'Quatro.', 'Três.'],
        2,
        'Uma, duas, três: há três pintinhas.',
        ['●', '●', '●'],
      ),
      q(
        'Para colocar uma semente sobre cada círculo, quantas sementes precisamos?',
        ['Três.', 'Quatro.', 'Cinco.'],
        1,
        'Há quatro lugares e cada um recebe uma semente.',
        ['●', '●', '●', '●'],
      ),
      q(
        'Cada estrela vai ganhar um adesivo. Quantos adesivos separam um para cada estrela?',
        ['Dois.', 'Três.', 'Quatro.'],
        0,
        'Duas estrelas pedem dois adesivos.',
        ['★', '★'],
      ),
      q(
        'As pintinhas ficaram mais distantes, mas nenhuma saiu. Quantas continuam na fileira?',
        ['Quatro.', 'Três.', 'Cinco.'],
        2,
        'Espalhar as cinco marcas não muda sua quantidade.',
        ['●', '●', '●', '●', '●'],
      ),
    ],
  },
  {
    id: 'continuar-padroes',
    stage: 'infantil',
    title: 'Continuar um padrão',
    lesson: 'desenho-das-asas',
    teaching:
      'Um padrão tem uma parte que volta a aparecer. Diga as formas em voz alta, descubra o grupo que se repete e imagine a próxima peça.',
    example:
      'Faça uma faixa: folha, pedra, folha, pedra. Cubra a última pedra e recomece a leitura. O grupo “folha, pedra” ajuda a encontrar a peça escondida.',
    hint: 'Recomece a sequência do início e diga em voz alta o que vem depois de cada forma.',
    intervention:
      'Monte uma faixa de peças com a criança. Cubra a última e peça que ela mostre qual peça continua o desenho.',
    items: [
      q(
        'Círculo, triângulo, círculo, triângulo… Qual vem agora?',
        ['Círculo.', 'Quadrado.', 'Triângulo.'],
        0,
        'O grupo círculo–triângulo recomeça pelo círculo.',
        ['●', '▲', '●', '▲', '?'],
      ),
      q(
        'Estrela, quadrado, estrela, quadrado… Como continuar?',
        ['Quadrado.', 'Triângulo.', 'Estrela.'],
        2,
        'Depois de cada quadrado volta a estrela.',
        ['★', '■', '★', '■', '?'],
      ),
      q(
        'Quadrado, quadrado, círculo; quadrado, quadrado… Qual peça completa o segundo grupo?',
        ['Triângulo.', 'Círculo.', 'Quadrado.'],
        1,
        'Cada grupo termina em círculo depois dos dois quadrados.',
        ['■', '■', '●', '■', '■', '?'],
      ),
      q(
        'Uma palma, um passo, uma palma, um passo… Qual é o próximo gesto?',
        ['Uma palma.', 'Dois passos.', 'Um giro.'],
        0,
        'O par de gestos recomeça com uma palma.',
      ),
    ],
  },
  {
    id: 'observar-folhas',
    stage: 'iniciais',
    title: 'Descrever o que se observa',
    lesson: 'mundo-das-folhas',
    teaching:
      'Uma descrição permite que outra pessoa confira o que você viu. Registre forma, borda e nervuras. Separe esse registro daquilo que você imagina ou prefere.',
    example:
      '“A folha é bonita” conta uma preferência. “A folha tem borda lisa” aponta um detalhe. Uma colega pode examinar a borda e verificar a segunda frase.',
    hint: 'Procure algo que duas pessoas possam conferir olhando para o mesmo exemplar.',
    intervention:
      'Peça dois registros de uma folha: um detalhe que se pode apontar e uma pergunta que precisaria de investigação.',
    items: [
      q(
        'Qual anotação pode ser conferida ao olhar uma folha?',
        [
          'Ela gostaria de morar em outro jardim.',
          'A borda tem pequenos dentes.',
          'É a folha mais interessante da escola.',
        ],
        1,
        'Os pequenos dentes são um detalhe visível da borda.',
      ),
      q(
        'Uma colega precisa reconhecer sua folha sem saber o nome da planta. Qual pista ajuda mais?',
        [
          'É uma folha muito especial.',
          'Ela parece estar contente.',
          'É oval, tem borda lisa e uma nervura central.',
        ],
        2,
        'Forma, borda e nervura são características que a colega pode comparar.',
      ),
      q(
        'Um desenho mostra três folhas no ramo. Qual registro separa observação de hipótese?',
        [
          'Vejo três folhas; ainda não sei por que outra caiu.',
          'O ramo sempre teve exatamente três folhas.',
          'O vento derrubou todas as outras com certeza.',
        ],
        0,
        'A quantidade visível é observação. A causa da queda precisa de evidência adicional.',
      ),
      q(
        'Como tornar a frase “a folha é grande” mais útil para outra turma?',
        [
          'Escrever “muito grande”.',
          'Registrar o comprimento medido e a unidade.',
          'Adivinhar a idade da árvore.',
        ],
        1,
        'Uma medida, por exemplo 8 cm, oferece uma referência que pode ser verificada.',
      ),
    ],
  },
  {
    id: 'medir-contorno',
    stage: 'iniciais',
    title: 'Medir o contorno',
    lesson: 'formas-e-medidas',
    lab: 'horta',
    teaching:
      'Perímetro é a volta completa. Em um retângulo, cada comprimento e cada largura aparecem duas vezes. Some os quatro lados e use uma unidade de comprimento.',
    example:
      'Num cartão de 4 cm por 1 cm, percorra as bordas com o dedo: 4, 1, 4 e 1 cm. A soma é 10 cm. Multiplicar 4 por 1 daria a área, não o comprimento da fita.',
    hint: 'Desenhe os quatro lados e escreva uma medida em cada um antes de somar.',
    intervention:
      'Contorne um retângulo com barbante. Marque os quatro trechos antes de esticar e medir o barbante.',
    items: [
      q(
        'Um canteiro de 4 m por 2 m será cercado por todos os lados. Quantos metros de cerca são necessários?',
        ['8 m.', '6 m.', '12 m.'],
        2,
        '4 + 2 + 4 + 2 = 12 metros de contorno.',
      ),
      q(
        'Uma moldura retangular mede 5 cm por 3 cm. Qual comprimento de fita dá uma volta completa sem sobreposição?',
        ['15 cm.', '16 cm.', '8 cm.'],
        1,
        'São dois lados de 5 cm e dois de 3 cm: 5 + 3 + 5 + 3 = 16 cm.',
      ),
      q(
        'Uma horta de 4 m por 3 m precisa de uma cerca, deixando 1 m de abertura. Qual é o comprimento da cerca?',
        ['13 m.', '14 m.', '11 m.'],
        0,
        'O contorno mede 14 m. Retirando a abertura de 1 m, restam 13 m de cerca.',
      ),
      q(
        'Um quadrado tem 20 cm de contorno. Quanto mede cada lado?',
        ['10 cm.', '4 cm.', '5 cm.'],
        2,
        'Os quatro lados são iguais: 20 ÷ 4 = 5 cm.',
      ),
    ],
  },
  {
    id: 'comparar-superficies',
    stage: 'iniciais',
    title: 'Comparar superfícies',
    lesson: 'formas-e-medidas',
    lab: 'horta',
    teaching:
      'Área mede a superfície coberta, não a borda. Numa malha de quadrados de 1 m de lado, cada quadrado cobre 1 m². Multiplique fileiras por colunas.',
    example:
      'Em um mosaico com duas fileiras de cinco azulejos de 1 m², cabem dez azulejos. A área é 10 m². Para descobrir o contorno, seria preciso medir a volta, não contar peças.',
    hint: 'Conte quantos quadrados cabem em uma fileira e quantas fileiras há.',
    intervention:
      'Construa dois retângulos com doze quadradinhos. Compare a superfície coberta e, separadamente, a volta de cada figura.',
    items: [
      q(
        'Uma malha tem 3 fileiras com 4 quadrados de 1 m² em cada fileira. Que área está coberta?',
        ['12 m².', '7 m².', '14 m².'],
        0,
        '3 × 4 = 12 quadrados de 1 m².',
      ),
      q(
        'Um canteiro mede 2 m por 6 m; outro, 3 m por 4 m. O que é igual nos dois?',
        ['O comprimento do maior lado.', 'A medida do contorno.', 'A área de 12 m².'],
        2,
        '2 × 6 e 3 × 4 valem 12. Já os perímetros são 16 m e 14 m.',
      ),
      q(
        'Um piso de 5 m por 2 m será coberto com placas de 1 m², sem cortes. Quantas placas são necessárias?',
        ['14.', '10.', '7.'],
        1,
        'A superfície mede 5 × 2 = 10 m²: são dez placas de 1 m².',
      ),
      q(
        'Uma faixa de 1 m por 8 m virou um retângulo de 2 m por 4 m, usando as mesmas peças. O que aconteceu?',
        [
          'A área ficou igual e o perímetro diminuiu.',
          'O perímetro ficou igual e a área cresceu.',
          'Área e perímetro dobraram.',
        ],
        0,
        'A área continua 8 m²; o contorno passa de 18 m para 12 m.',
      ),
    ],
  },
  {
    id: 'explicar-dia-noite',
    stage: 'finais',
    title: 'Explicar o dia e a noite',
    lesson: 'terra-em-movimento',
    lab: 'rotacao',
    teaching:
      'A luz solar ilumina aproximadamente metade da Terra a cada instante. A rotação leva um lugar a entrar ou sair dessa região iluminada.',
    example:
      'Cole uma etiqueta de papel em uma bola diante da janela. Imagine o que alguém sobre a etiqueta veria enquanto a bola gira. O lado que deixa de receber luz direta entra na noite.',
    hint: 'Acompanhe um lugar marcado na Terra, não a posição da lâmpada.',
    intervention:
      'Use etiquetas em lados opostos de uma bola. Convide o estudante a narrar o que acontece com cada etiqueta durante o giro.',
    items: [
      q(
        'Por que um mesmo lugar passa da noite para o dia em poucas horas?',
        [
          'A Lua deixa de cobrir o lugar.',
          'A rotação leva o lugar à face iluminada.',
          'O Sol completa uma volta em torno da Terra.',
        ],
        1,
        'O lugar acompanha o giro da Terra e volta a receber luz solar direta.',
      ),
      q(
        'Dois lugares próximos ao equador estão em lados opostos do globo. Num deles é meio-dia solar. No outro, espera-se aproximadamente…',
        ['meio-dia também.', 'verão permanente.', 'meia-noite.'],
        2,
        'No modelo, o ponto oposto está voltado para longe do Sol.',
      ),
      q(
        'No modelo da bola, um ponto acaba de sair da metade iluminada. O que ele representa?',
        ['O início da noite naquele lugar.', 'O início de um ano.', 'Um eclipse em toda a Terra.'],
        0,
        'Sair da região iluminada corresponde ao anoitecer local.',
      ),
      q(
        'Uma pessoa vê o Sol atravessar o céu ao longo do dia. Qual explicação está de acordo com a observação?',
        [
          'O Sol desaparece no oceano.',
          'A rotação muda a orientação do observador em relação ao Sol.',
          'O eixo da Terra dá uma volta completa ao redor da Lua.',
        ],
        1,
        'O movimento aparente diário resulta principalmente da rotação terrestre.',
      ),
    ],
  },
  {
    id: 'testar-um-modelo',
    stage: 'finais',
    title: 'Testar um modelo',
    lesson: 'terra-em-movimento',
    lab: 'rotacao',
    teaching:
      'Um modelo destaca uma relação e deixa outras de lado. Para testar a rotação, mantenha a luz fixa, gire a bola e acompanhe uma marca em sua superfície.',
    example:
      'Se você apagar a lâmpada e girar a bola ao mesmo tempo, fica difícil explicar o escurecimento da marca. Repita com a lâmpada sempre acesa e altere apenas o giro.',
    hint: 'Se quer testar o efeito de um movimento, procure manter os outros elementos constantes.',
    intervention:
      'Pergunte o que a lâmpada, a bola e a marca representam. Peça uma explicação possível e uma limitação da montagem.',
    items: [
      q(
        'Que montagem isola melhor o efeito da rotação sobre um ponto da superfície?',
        [
          'Lâmpada fixa e bola marcada girando em seu eixo.',
          'Bola parada e lâmpada apagada a cada segundo.',
          'Lâmpada e bola girando juntas sem mudar de posição relativa.',
        ],
        0,
        'Manter a fonte fixa permite observar o efeito do giro da bola.',
      ),
      q(
        'A bola do modelo é muito maior, em proporção, do que a Terra seria na montagem em escala. Isso impede qualquer uso?',
        [
          'Sim, nenhum modelo pode simplificar tamanhos.',
          'Não: ainda permite discutir luz e rotação, mas não medir distâncias reais.',
          'Não: todas as distâncias medidas no modelo são reais.',
        ],
        1,
        'Um modelo pode explicar uma relação sem reproduzir todas as escalas.',
      ),
      q(
        'Para investigar se o giro é importante, qual comparação é mais informativa?',
        [
          'Trocar bola, lâmpada e posição ao mesmo tempo.',
          'Pintar a bola de outra cor no escuro.',
          'Comparar a bola parada e girando com a mesma fonte fixa.',
        ],
        2,
        'A comparação altera o giro mantendo as outras condições semelhantes.',
      ),
      q(
        'Um estudante marca a “cidade” na mesa, ao lado da bola. O que deve ajustar?',
        [
          'Colocar a marca na superfície da bola.',
          'Colocar a marca dentro da lâmpada.',
          'Retirar a fonte de luz.',
        ],
        0,
        'O lugar que representa a cidade precisa acompanhar a rotação da Terra.',
      ),
    ],
  },
  {
    id: 'relacionar-giro-tempo',
    stage: 'finais',
    title: 'Relacionar giro e tempo',
    lesson: 'terra-em-movimento',
    lab: 'rotacao',
    teaching:
      'Neste modelo de dia solar médio, uma volta de 360° corresponde a 24 horas. Assim, 15° correspondem a uma hora e meia-volta a 12 horas.',
    example:
      'Imagine uma volta dividida em oito partes iguais: cada oitavo tem 45°. No dia de 24 horas, um oitavo do tempo vale 3 horas.',
    hint: 'Compare a fração da volta com a mesma fração de 24 horas.',
    intervention:
      'Divida um círculo de papel em quatro partes. Relacione cada quarto de volta a um intervalo de seis horas.',
    items: [
      q(
        'No modelo de 360° em 24 h, quanto tempo corresponde a meia-volta?',
        ['6 h.', '24 h.', '12 h.'],
        2,
        'Metade de 24 horas é 12 horas.',
      ),
      q(
        'O globo percorreu 90° a partir do meio-dia. Quanto tempo passou no modelo?',
        ['6 h.', '9 h.', '15 h.'],
        0,
        '90° são um quarto de volta. Um quarto de 24 h é 6 h.',
      ),
      q(
        'Depois de 3 horas, que ângulo foi percorrido no modelo de 24 h por volta?',
        ['30°.', '45°.', '90°.'],
        1,
        'São 15° por hora. Em três horas: 3 × 15° = 45°.',
      ),
      q(
        'Uma marca percorreu 270°. Qual fração de dia e intervalo isso representa?',
        ['Meia-volta, 12 h.', 'Um quarto, 6 h.', 'Três quartos, 18 h.'],
        2,
        '270° são três quartos de 360°. Três quartos de 24 h são 18 h.',
      ),
    ],
  },
  {
    id: 'interpretar-refracao',
    stage: 'medio',
    title: 'Interpretar a refração',
    lesson: 'caminho-da-luz',
    teaching:
      'Ao passar entre meios com índices de refração diferentes, a luz muda de velocidade. Em incidência oblíqua, a direção pode mudar; na incidência normal, não há desvio angular.',
    example:
      'Um raio que entra no vidro perpendicularmente encontra a interface pela normal. Continua na mesma direção, embora sua velocidade no novo meio seja diferente.',
    hint: 'Mudança de velocidade e mudança de direção não são a mesma coisa.',
    intervention:
      'Desenhe a normal à superfície e compare um raio oblíquo com outro que incide pela própria normal.',
    items: [
      q(
        'Um raio passa do ar para o vidro pela normal à superfície. O que muda no vidro comum?',
        [
          'A velocidade diminui, sem desvio angular.',
          'A frequência dobra.',
          'O raio necessariamente se divide em sete direções.',
        ],
        0,
        'O índice do vidro é maior. A incidência normal permite mudar a velocidade sem mudar a direção.',
      ),
      q(
        'Um raio passa obliquamente do ar para um vidro de índice maior. O raio refratado…',
        [
          'afasta-se da normal e acelera.',
          'mantém obrigatoriamente o mesmo ângulo.',
          'aproxima-se da normal e fica mais lento.',
        ],
        2,
        'Ao entrar no meio de maior índice, a velocidade diminui e o ângulo com a normal também.',
      ),
      q(
        'Ao atravessar uma interface estacionária, qual característica da luz se conserva?',
        [
          'O comprimento de onda em qualquer meio.',
          'A frequência.',
          'A velocidade em qualquer meio.',
        ],
        1,
        'A frequência é determinada pela fonte. Velocidade e comprimento de onda podem mudar.',
      ),
      q(
        'Um lápis parcialmente imerso parece deslocado na superfície da água. Qual fenômeno ajuda a explicar a imagem?',
        [
          'Refração na passagem da luz entre água e ar.',
          'Criação de um segundo lápis pela água.',
          'Desaparecimento da luz na superfície.',
        ],
        0,
        'O desvio dos raios na interface altera a direção aparente de onde chegam ao observador.',
      ),
    ],
  },
  {
    id: 'explicar-dispersao',
    stage: 'medio',
    title: 'Explicar a dispersão',
    lesson: 'caminho-da-luz',
    teaching:
      'A luz branca contém diferentes comprimentos de onda. O índice de refração do vidro depende do comprimento de onda, por isso um prisma pode separar suas componentes.',
    example:
      'Pense em dois raios de cores diferentes que chegam juntos à primeira face de um prisma. Se um é desviado mais do que o outro, podem sair separados. O vidro não precisou produzir outra cor.',
    hint: 'Pergunte quais comprimentos de onda já estavam no feixe antes do prisma.',
    intervention:
      'Peça previsões para dois feixes: um branco e outro monocromático. Compare desvio de um feixe com separação em um espectro.',
    items: [
      q(
        'O que um prisma revela quando separa um feixe de luz branca?',
        [
          'Que o vidro fabrica luz colorida do nada.',
          'Que há componentes com diferentes comprimentos de onda no feixe.',
          'Que toda luz tem um único comprimento de onda.',
        ],
        1,
        'As componentes já estavam presentes e sofrem desvios distintos.',
      ),
      q(
        'No mesmo prisma, um feixe idealmente monocromático substitui o feixe branco. O que se espera?',
        [
          'Um espectro branco contínuo.',
          'Nenhum efeito óptico possível.',
          'Desvio do feixe, sem a faixa contínua de várias cores.',
        ],
        2,
        'Um único comprimento de onda pode ser refratado, mas não fornece várias componentes para separar.',
      ),
      q(
        'Num material hipotético, o índice é o mesmo para todas as cores visíveis. O que ocorre com a separação angular por dispersão?',
        [
          'Não há essa separação, embora possa haver refração.',
          'O espectro necessariamente se alarga.',
          'Todas as cores são absorvidas.',
        ],
        0,
        'Sem variação do índice com o comprimento de onda, as cores não recebem desvios diferentes por esse mecanismo.',
      ),
      q(
        'Duas cores emergem de um prisma em direções distintas. Qual evidência isso oferece no modelo?',
        [
          'As duas frequências externas se tornaram iguais.',
          'O vidro apresenta índices distintos para essas componentes.',
          'O prisma transformou toda a luz em som.',
        ],
        1,
        'Ângulos diferentes são compatíveis com refração dependente do comprimento de onda.',
      ),
    ],
  },
  {
    id: 'ler-fontes',
    stage: 'medio',
    title: 'Ler uma fonte histórica',
    lesson: 'memoria-da-coluna',
    teaching:
      'Uma forma arquitetônica é evidência visual, não uma data. Distinga descrição, hipótese e conclusão apoiada em fontes como plantas, contratos ou registros de construção.',
    example:
      'Na foto de uma estação, vemos um relógio na fachada. Isso não basta para afirmar em que ano foi instalado. Uma planta datada ou uma notícia da inauguração pode ajudar a investigar.',
    hint: 'Separe o detalhe visível da informação que exigiria outra fonte.',
    intervention:
      'Mostre duas fachadas de épocas diferentes e peça uma afirmação verificável na imagem e uma que precise de documentação.',
    items: [
      q(
        'Uma fachada recente tem capitéis com volutas. O que se pode afirmar só pela forma?',
        [
          'Foi construída na Antiguidade.',
          'Foi um templo grego.',
          'Retoma um elemento associado à ordem jônica.',
        ],
        2,
        'A forma permite reconhecer uma referência; não determina data nem função.',
      ),
      q(
        'Para investigar a data de um edifício com colunas, qual fonte é mais útil?',
        [
          'Um registro de construção datado e identificado.',
          'A preferência estética do observador.',
          'A cor atual da pintura, isoladamente.',
        ],
        0,
        'Um registro datado fornece evidência que pode ser cruzada com outras fontes.',
      ),
      q(
        'Uma fotografia antiga mostra uma escola com colunas. Qual afirmação ainda precisa de outra fonte?',
        [
          'Há colunas na fachada fotografada.',
          'O arquiteto quis simbolizar uma ideia política específica.',
          'Na imagem aparecem ornamentos em espiral.',
        ],
        1,
        'A intenção do arquiteto é uma hipótese sobre significado, não um detalhe diretamente visível.',
      ),
      q(
        'Um contrato e uma fotografia parecem indicar datas diferentes. Qual é o melhor procedimento?',
        [
          'Descartar a fotografia sem examiná-la.',
          'Escolher a data mais antiga.',
          'Verificar se as fontes tratam da construção original ou de uma reforma.',
        ],
        2,
        'Antes de concluir, é preciso identificar contexto, autoria e o evento a que cada registro se refere.',
      ),
    ],
  },
];
export const stageSkills = (stage: StageId) => skills.filter((s) => s.stage === stage);
export const findSkill = (id: string) => skills.find((s) => s.id === id);
