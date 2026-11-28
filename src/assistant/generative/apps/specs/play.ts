import { app, field, pick, whole } from '../fields';
export const play = {
  foco_pomodoro: app(
    'Relógio de foco',
    'Alterne um período de foco e uma pausa. O relógio começa parado e não envia notificações.',
    whole('focoMin', 'Foco (min)', 25, 1, 90),
    whole('pausaMin', 'Pausa (min)', 5, 1, 30),
  ),
  kanban: app(
    'Quadro de tarefas',
    'Mova tarefas entre A fazer, Em curso e Feito. Não altera a lista de tarefas da escola.',
    field(
      'lines',
      'tarefas',
      'Uma tarefa por linha',
      'Escolher o tema\nEsboçar o cartaz\nRevisar o texto',
    ),
  ),
  agenda_blocos: app(
    'Agenda por blocos',
    'Planeje o início e o fim de cada atividade com uma pausa entre blocos.',
    field('time', 'inicio', 'Início', '09:00'),
    whole('pausaMin', 'Pausa entre blocos (min)', 5, 0, 120),
    field('lines', 'blocos', 'Atividade | minutos', 'Ler | 20\nPraticar | 30\nRevisar | 10'),
  ),
  prioridades: app(
    'Matriz de prioridades',
    'Marque urgência e importância de cada item para distribuí-lo nos quatro quadrantes.',
    field(
      'lines',
      'tarefas',
      'Uma tarefa por linha',
      'Revisar o projeto\nResponder ao convite\nOrganizar os materiais',
    ),
  ),
  habitos: app(
    'Semana de hábitos',
    'Marque os dias praticados e acompanhe o progresso da semana, só nesta mensagem.',
    field('lines', 'habitos', 'Um hábito por linha', 'Ler um conto\nDesenhar\nPraticar violão'),
  ),
  rodizio: app(
    'Rodízio de duplas',
    'Explore as rodadas sem repetir um par. Para um grupo ímpar, uma pessoa folga por vez.',
    field('lines', 'grupo', 'Um participante por linha', 'A\nB\nC\nD\nE'),
  ),
  votacao: app(
    'Urna de ideias',
    'Some e retire votos localmente. Este placar não é uma enquete online.',
    field('lines', 'opcoes', 'Uma opção por linha', 'Música\nDesenho\nTeatro'),
  ),
  jogo_velha: app(
    'Três em linha',
    'Duas pessoas alternam X e O no mesmo aparelho. Faça uma linha, coluna ou diagonal.',
  ),
  memoria_pares: app(
    'Memória de pares',
    'Vire duas cartas por vez para encontrar as duplas de símbolos.',
    pick('tema', 'Conjunto', 'Formas', 'Letras', 'Números'),
  ),
  torres_hanoi: app(
    'Torres de Hanói',
    'Selecione a torre de origem e a de destino. Leve a pilha até C sem pôr um disco maior sobre um menor.',
    whole('discos', 'Discos', 3, 2, 6),
  ),
};
