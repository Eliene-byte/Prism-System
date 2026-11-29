import { app, field, whole, pick } from '../fields';
export const words = {
  contador_texto: app(
    'Régua de texto',
    'Revise a extensão do trecho. O tempo de leitura usa o ritmo que você escolher.',
    field('lines', 'texto', 'Trecho', 'O céu escureceu. A praça acendeu suas luzes.'),
    whole('ppm', 'Palavras por minuto', 180, 20, 600),
  ),
  frequencia: app(
    'Palavras recorrentes',
    'Compare até oito palavras mais frequentes, sem distinguir maiúsculas.',
    field(
      'lines',
      'texto',
      'Texto para analisar',
      'Luz e sombra. A luz atravessa a janela e a sombra muda.',
    ),
    whole('minLetras', 'Mínimo de letras', 3, 1, 30),
  ),
  ordenar_lista: app(
    'Lista em ordem',
    'Organize as linhas em ordem alfabética do português. Números no texto mantêm ordem natural.',
    field('lines', 'linhas', 'Uma entrada por linha', 'Caju\nBanana\nAcerola\nBanana'),
    pick('repetidos', 'Repetições', 'Manter', 'Remover'),
  ),
  diferenca_textos: app(
    'Revisão de versões',
    'Compare versões linha a linha. Inserções e remoções levam marcas além da cor.',
    field('lines', 'antes', 'Versão anterior', 'O dia amanhece.\nA rua acorda.'),
    field('lines', 'depois', 'Versão revisada', 'O dia amanhece.\nA praça acorda.'),
  ),
  cartoes: app(
    'Cartões de lembrança',
    'Tente lembrar antes de virar cada cartão. Use pergunta | resposta em cada linha.',
    field(
      'lines',
      'pares',
      'Pergunta | resposta',
      'Qual estrela ilumina a Terra? | Sol\nQual é o satélite natural da Terra? | Lua',
    ),
  ),
  lacunas: app(
    'Oficina de lacunas',
    'Oculte palavras com colchetes e complete as lacunas. A conferência ignora caixa e acentos.',
    field(
      'lines',
      'frase',
      'Frase com [respostas]',
      'Na rosa dos ventos, o [leste] fica oposto ao [oeste].',
    ),
  ),
  sequenciar: app(
    'Passos fora de ordem',
    'Forneça os passos na ordem correta. Depois, reorganize as peças misturadas.',
    field(
      'lines',
      'passos',
      'Um passo por linha, na ordem',
      'Esboçar a ideia\nEnsaiar a canção\nApresentar ao público',
    ),
  ),
  acrostico: app(
    'Editor de acrósticos',
    'Compare a primeira letra de cada verso com a palavra-guia.',
    field('text', 'palavra', 'Palavra-guia', 'SOL'),
    field('lines', 'versos', 'Um verso por linha', 'Surge o dia\nOuve-se o vento\nLuz no quintal'),
  ),
  plano_leitura: app(
    'Ritmo de leitura',
    'Distribua as páginas que faltam por dias de leitura, sem deixar páginas para trás.',
    whole('paginas', 'Páginas do livro', 180, 1, 10000),
    whole('lidas', 'Já lidas', 60, 0, 10000),
    whole('dias', 'Dias de leitura', 10, 1, 60),
  ),
  revisoes: app(
    'Calendário de revisão',
    'As datas são contadas a partir do estudo inicial, não da revisão anterior.',
    field('date', 'data', 'Data inicial', '2026-12-01'),
    field('text', 'intervalos', 'Dias após o estudo (separe com ;)', '1; 3; 7; 14; 30'),
  ),
};
