import readings from '../shared/leituras.json' with { type: 'json' };
export type StageId = 'infantil' | 'iniciais' | 'finais' | 'medio';
export type Stage = {
  id: StageId;
  number: string;
  name: string;
  fullName: string;
  range: string;
  image: string;
  description: string;
};

export const stages: Stage[] = [
  {
    id: 'infantil',
    number: '01',
    name: 'Educação Infantil',
    fullName: 'Educação Infantil',
    range: 'Pré-escola · 4 e 5 anos',
    image: 'borboleta',
    description: 'Brincadeiras de observar, nomear e experimentar, com a mediação de um adulto.',
  },
  {
    id: 'iniciais',
    number: '02',
    name: 'Fundamental I',
    fullName: 'Ensino Fundamental · Anos Iniciais',
    range: 'Anos iniciais · 1º ao 5º ano',
    image: 'folhagem',
    description:
      'Investigações que aproximam as primeiras leituras, a matemática e a natureza do cotidiano.',
  },
  {
    id: 'finais',
    number: '03',
    name: 'Fundamental II',
    fullName: 'Ensino Fundamental · Anos Finais',
    range: 'Anos finais · 6º ao 9º ano',
    image: 'globo',
    description:
      'Situações para investigar fenômenos, comparar explicações e construir argumentos.',
  },
  {
    id: 'medio',
    number: '04',
    name: 'Ensino Médio',
    fullName: 'Ensino Médio',
    range: '1ª à 3ª série',
    image: 'coluna',
    description:
      'Leituras que relacionam ciência, cultura e pensamento crítico, com espaço para a autonomia.',
  },
];

export type Lesson = {
  id: string;
  stage: StageId;
  subject: string;
  title: string;
  minutes: number;
  image: string;
  caption: string;
  opening: string;
  observation: string;
  detailTitle: string;
  paragraphs: string[];
  investigation: string;
  question: string;
  answers: string[];
  correct: number;
  explanation: string;
  hint: string;
};

export const lessons: Lesson[] = [
  {
    id: 'desenho-das-asas',
    stage: 'infantil',
    subject: 'Traços, sons, cores e formas',
    title: 'O desenho das asas',
    minutes: 4,
    image: 'borboleta',
    caption: 'Dois lados, muitos detalhes: observe as marcas nas asas.',
    opening:
      'Você já seguiu uma borboleta com os olhos? Quando ela abre as asas, aparecem desenhos que parecem conversar de um lado para o outro.',
    observation:
      'Com a ajuda de um adulto, encontre uma manchinha de um lado. Há outra parecida do outro lado?',
    detailTitle: 'Brincando de espelho',
    paragraphs: readings['desenho-das-asas'].passages.map((p) => p.text),
    investigation:
      'Dobre uma folha de papel ao meio e abra de novo. Desenhe uma asa de cada lado da dobra. Escolha uma cor e faça um par de pintinhas.',
    question:
      'Você desenhou três pintinhas em uma asa. Quantas pode desenhar na outra para fazer um par igual?',
    answers: ['Duas pintinhas.', 'Três pintinhas.', 'Quatro pintinhas.'],
    correct: 1,
    explanation:
      'Três de cada lado! Agora você pode comparar os dois desenhos como se estivesse diante de um espelho.',
    hint: 'Conte as pintinhas da primeira asa. Para repetir o desenho, a quantidade precisa ser a mesma.',
  },
  {
    id: 'mundo-das-folhas',
    stage: 'iniciais',
    subject: 'Ciências',
    title: 'O mundo das folhas',
    minutes: 5,
    image: 'folhagem',
    caption: 'Ramo de goiabeira: as nervuras se ramificam por toda a folha.',
    opening:
      'Duas folhas podem parecer iguais de longe. De perto, a borda, o formato e os caminhos das nervuras revelam diferenças que os nossos olhos quase deixaram passar.',
    observation:
      'Acompanhe com o olhar uma linha que sai do centro da folha e vai até a borda. Ela segue sozinha ou se divide?',
    detailTitle: 'Linhas que transportam',
    paragraphs: readings['mundo-das-folhas'].passages.map((p) => p.text),
    investigation:
      'Procure uma folha que já caiu. Desenhe seu contorno e acrescente as nervuras que consegue enxergar. Anote uma característica sem usar o nome da planta.',
    question: 'Qual anotação descreve uma característica que outra pessoa pode observar?',
    answers: [
      'Esta é a folha mais feliz do jardim.',
      'Todas as folhas do mundo são iguais.',
      'Uma nervura maior percorre o centro desta folha.',
    ],
    correct: 2,
    explanation:
      'O caminho da nervura pode ser observado e comparado. É assim que um desenho se transforma em registro de investigação.',
    hint: 'Pense em algo que você pode apontar no desenho, sem precisar adivinhar ou expressar uma opinião.',
  },
  {
    id: 'formas-e-medidas',
    stage: 'iniciais',
    subject: 'Matemática',
    title: 'Formas e medidas',
    minutes: 5,
    image: 'medidas',
    caption: 'Um canteiro retangular com três metros de comprimento e dois de largura.',
    opening:
      'A turma quer cercar um canteiro na horta da escola. Para saber quanta cerca será necessária, devemos medir a terra de dentro ou o caminho que dá a volta no canteiro?',
    observation:
      'Imagine percorrer o contorno do retângulo, sem pular nenhum de seus quatro lados.',
    detailTitle: 'A volta completa',
    paragraphs: readings['formas-e-medidas'].passages.map((p) => p.text),
    investigation:
      'Desenhe um retângulo de quatro por dois quadradinhos. Conte os segmentos de seu contorno. Depois, conte os quadradinhos que ficam dentro. Você está medindo a mesma coisa?',
    question:
      'O canteiro mede 3 m por 2 m. Quantos metros de cerca contornam seus quatro lados, sem deixar abertura?',
    answers: ['5 metros.', '6 metros.', '10 metros.'],
    correct: 2,
    explanation:
      'O contorno mede 3 + 2 + 3 + 2 = 10 metros. Os 6 metros quadrados medem a área, não o comprimento da cerca.',
    hint: 'Some os quatro lados, e não apenas um comprimento e uma largura.',
  },
  {
    id: 'terra-em-movimento',
    stage: 'finais',
    subject: 'Geografia e Ciências',
    title: 'Uma Terra em movimento',
    minutes: 6,
    image: 'globo',
    caption: 'O globo é um modelo: seu eixo ajuda a representar a rotação do planeta.',
    opening:
      'Enquanto uma turma começa a aula pela manhã, outra, do outro lado do planeta, pode estar se preparando para dormir. Como a mesma estrela ilumina lugares em horários tão diferentes?',
    observation:
      'Imagine uma fonte de luz parada ao lado do globo. O que acontece com um ponto da superfície quando o globo gira?',
    detailTitle: 'O giro que marca os dias',
    paragraphs: readings['terra-em-movimento'].passages.map((p) => p.text),
    investigation:
      'Use uma bola e uma luminária fixa para representar a Terra e o Sol. Marque um ponto na bola e faça-a girar devagar. Observe quando o ponto entra e sai da região iluminada.',
    question: 'Qual movimento explica a alternância cotidiana entre dia e noite?',
    answers: [
      'A rotação da Terra em torno de seu eixo.',
      'A órbita da Lua em torno da Terra.',
      'A translação da Terra em torno do Sol.',
    ],
    correct: 0,
    explanation:
      'A rotação leva cada região a diferentes posições em relação à luz solar. O modelo da bola deixa essa mudança visível.',
    hint: 'No modelo, a luminária fica parada. Observe qual movimento leva o ponto marcado da luz para a sombra.',
  },
  {
    id: 'caminho-da-luz',
    stage: 'medio',
    subject: 'Ciências da Natureza',
    title: 'O caminho da luz',
    minutes: 6,
    image: 'prisma',
    caption: 'Dispersão em um prisma de vidro. Esquema ilustrativo, sem escala.',
    opening:
      'À primeira vista, um feixe de luz branca parece ter uma única cor. Ao atravessar um prisma de vidro, porém, ele se abre em uma faixa de cores. O que o vidro revela sobre a luz?',
    observation:
      'Observe o feixe antes e depois do prisma. Todas as cores emergem na mesma direção?',
    detailTitle: 'Uma luz, muitos comprimentos de onda',
    paragraphs: readings['caminho-da-luz'].passages.map((p) => p.text),
    investigation:
      'Compare um feixe branco com um feixe de uma única cor. Faça uma previsão: qual deles produziria uma faixa colorida contínua ao sair do prisma? Justifique a resposta com suas palavras.',
    question: 'Por que o prisma separa a luz branca em diferentes cores?',
    answers: [
      'O vidro produz novas cores que não existiam no feixe.',
      'O índice de refração do vidro varia com o comprimento de onda.',
      'Todas as cores sofrem exatamente o mesmo desvio ao sair.',
    ],
    correct: 1,
    explanation:
      'As componentes da luz já estavam no feixe. Como sofrem desvios diferentes, podem ser vistas separadamente após o prisma.',
    hint: 'O prisma não cria as cores. Volte à relação entre comprimento de onda, índice de refração e desvio.',
  },
  {
    id: 'memoria-da-coluna',
    stage: 'medio',
    subject: 'Ciências Humanas',
    title: 'O que uma coluna conta?',
    minutes: 5,
    image: 'coluna',
    caption: 'Capitel jônico: as volutas são os ornamentos em forma de espiral.',
    opening:
      'Uma coluna sustenta uma construção, mas também carrega escolhas de uma época. Sua forma pode ser lida como uma pista sobre a sociedade que a produziu.',
    observation: 'Observe a parte superior da coluna. Que forma se repete dos dois lados?',
    detailTitle: 'A arquitetura como documento',
    paragraphs: readings['memoria-da-coluna'].passages.map((p) => p.text),
    investigation:
      'Procure uma construção da sua cidade em uma fotografia. Registre um detalhe visível e uma pergunta histórica que a imagem, sozinha, não consegue responder.',
    question:
      'Uma escola moderna tem colunas com volutas. O que podemos concluir apenas pela observação?',
    answers: [
      'A construção foi feita na Antiguidade.',
      'A escola teve a mesma função de um templo.',
      'O edifício retoma um elemento da linguagem jônica.',
    ],
    correct: 2,
    explanation:
      'Um detalhe pode indicar uma referência formal, mas a data e a função de um edifício exigem outras fontes.',
    hint: 'Separe a forma que você consegue ver das informações que dependem de documentos históricos.',
  },
];

export function getStage(id: StageId) {
  return stages.find((stage) => stage.id === id)!;
}

export type BookDesign = {
  id: string;
  number: string;
  discipline: string;
  tone: string;
  art: string;
  objective: string;
};
export const books: BookDesign[] = [
  {
    id: 'mundo-das-folhas',
    number: '01',
    discipline: 'Ciências',
    tone: 'sage',
    art: 'folhagem.webp',
    objective: 'Distinguir observação de opinião ao descrever as nervuras de uma folha.',
  },
  {
    id: 'formas-e-medidas',
    number: '02',
    discipline: 'Matemática',
    tone: 'ochre',
    art: 'compasso.webp',
    objective: 'Calcular o perímetro de um retângulo e diferenciá-lo de sua área.',
  },
  {
    id: 'terra-em-movimento',
    number: '03',
    discipline: 'Geografia',
    tone: 'blue',
    art: 'globo.webp',
    objective: 'Usar um modelo de rotação da Terra para explicar a alternância entre dia e noite.',
  },
  {
    id: 'memoria-da-coluna',
    number: '04',
    discipline: 'História',
    tone: 'clay',
    art: 'coluna.webp',
    objective: 'Diferenciar o que uma imagem revela do que exige outras fontes históricas.',
  },
  {
    id: 'caminho-da-luz',
    number: '05',
    discipline: 'Física',
    tone: 'lilac',
    art: 'prisma-optico.svg',
    objective: 'Explicar por que a luz branca se separa em cores ao passar por um prisma.',
  },
  {
    id: 'desenho-das-asas',
    number: '06',
    discipline: 'Arte e formas',
    tone: 'honey',
    art: 'borboleta.webp',
    objective:
      'Reconhecer formas que se repetem e formar pares de marcas nas asas de uma borboleta.',
  },
];
export const getLesson = (id: string) => lessons.find((lesson) => lesson.id === id)!;
export const getBook = (id: string) => books.find((book) => book.id === id)!;
export const orderedLessons = books.map((book) => getLesson(book.id));
export const foldText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');
export function matchesLesson(lesson: Lesson, query: string) {
  return foldText(
    `${lesson.title} ${lesson.subject} ${getBook(lesson.id).discipline} ${getStage(lesson.stage).fullName}`,
  ).includes(foldText(query.trim()));
}
