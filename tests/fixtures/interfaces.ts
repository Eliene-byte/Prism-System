import type { ToolName } from '../../src/assistant/generative/kinds';
import type { View } from '../../src/assistant/generative/schema';
export const examples = {
  grafico: {
    tool: 'grafico',
    props: {
      titulo: 'A sombra ao longo do dia',
      resumo:
        'Compare cinco medidas ilustrativas da sombra de uma estaca. Selecione uma barra ou leia a tabela.',
      unidade: 'cm',
      dados: [
        { rotulo: '8h', valor: 96 },
        { rotulo: '10h', valor: 48 },
        { rotulo: '12h', valor: 18 },
        { rotulo: '14h', valor: 39 },
        { rotulo: '16h', valor: 78 },
      ],
    },
  },
  calculadora: {
    tool: 'calculadora',
    props: {
      titulo: 'Uma escala na palma da mão',
      resumo:
        'Cada centímetro no desenho representa 25 metros no terreno. Mude a medida e veja a distância recalculada.',
      a: 4,
      b: 25,
      operacao: 'multiplicar',
    },
  },
  painel: {
    tool: 'painel',
    props: {
      titulo: 'Caderno de observação',
      resumo:
        'Registre uma hipótese antes de abrir a pista. O que você escrever nesta ficha não vai para a IA.',
      components: [
        { id: 'root', component: 'Card', children: ['pergunta', 'hipotese', 'marca', 'pista'] },
        {
          id: 'pergunta',
          component: 'Text',
          text: 'Se uma estaca não muda de lugar, por que a sombra dela muda?',
        },
        { id: 'hipotese', component: 'TextField', label: 'Minha hipótese' },
        { id: 'marca', component: 'CheckBox', label: 'Comparei dois horários.' },
        {
          id: 'pista',
          component: 'Button',
          label: 'Alternar pista',
          reveal: 'Observe a direção de onde vem a luz em cada horário.',
        },
      ],
    },
  },
  divisao: {
    tool: 'divisao',
    props: {
      titulo: 'O jantar de sexta',
      resumo: 'A conta de R$ 168 entre quatro pessoas dá R$ 42 para cada uma, sem serviço.',
      total: 168,
      pessoas: 4,
      servico: 0,
    },
  },
  comparacao: {
    tool: 'comparacao',
    props: {
      titulo: 'Como chegar ao ensaio?',
      resumo: 'Compare as opções de transporte do exemplo.',
      opcoes: ['A pé', 'Ônibus', 'Bicicleta'],
      linhas: [
        { criterio: 'Custo', valores: ['Grátis', 'Passagem', 'Grátis'] },
        { criterio: 'Tempo estimado', valores: ['30 min', '15 min', '10 min'] },
      ],
    },
  },
  mapa: {
    tool: 'mapa',
    props: {
      titulo: 'Dois pontos no Nordeste',
      resumo: 'Localize Angicos e Natal e aproxime o mapa para explorar cada ponto.',
      pontos: [
        {
          nome: 'Angicos',
          latitude: -5.66,
          longitude: -36.6,
          descricao: 'Ponto no interior do Rio Grande do Norte.',
        },
        {
          nome: 'Natal',
          latitude: -5.79,
          longitude: -35.21,
          descricao: 'Ponto no litoral potiguar.',
        },
      ],
    },
  },
  diagrama: {
    tool: 'diagrama',
    props: {
      titulo: 'O caminho de uma canção',
      resumo: 'Explore as relações entre as três etapas do exemplo.',
      etapas: [
        { nome: 'Composição', descricao: 'Uma ideia ganha letra e melodia.' },
        { nome: 'Ensaio', descricao: 'O grupo testa o arranjo.' },
        { nome: 'Apresentação', descricao: 'O arranjo chega ao público.' },
      ],
      ligacoes: [
        { de: 1, para: 2 },
        { de: 2, para: 3 },
      ],
    },
  },
  quiz: {
    tool: 'quiz',
    props: {
      titulo: 'Você reconhece o ritmo?',
      resumo: 'Pratique com duas perguntas e confira cada explicação.',
      perguntas: [
        {
          enunciado: 'O que marca uma pulsação regular?',
          opcoes: ['O metrônomo', 'O volume'],
          correta: 1,
          explicacao: 'O metrônomo marca pulsos em intervalos regulares.',
        },
        {
          enunciado: 'E se o andamento dobra?',
          opcoes: ['O intervalo dobra', 'O intervalo cai pela metade'],
          correta: 2,
          explicacao: 'Cabem duas batidas no tempo de uma.',
        },
      ],
    },
  },
  aplicativo: {
    tool: 'aplicativo',
    props: {
      titulo: 'Dois descontos na etiqueta',
      resumo: 'Simule o preço final, aplicando cada desconto ao que restou.',
      app: 'desconto',
      valores: [200, 20, 10],
    },
  },
  miniapp: {
    tool: 'miniapp',
    props: {
      titulo: 'Relógio do ritmo',
      resumo:
        'Mova o controle de andamento e descubra quanto tempo cabe entre dois pulsos musicais.',
      html: '<p><strong>Entre dois pulsos</strong></p><label for="bpm">Andamento (batidas por minuto)</label><input type="range" id="bpm" min="40" max="160" value="80"><output aria-label="Intervalo entre pulsos">Preparando…</output>',
      css: 'input {width: 100%;} output {background-color: #e3efdd; font-weight: 600;}',
      js: 'function atualizar(acao, campos) { const bpm = Number(campos.bpm); return bpm + " bpm · " + (60 / bpm).toFixed(2).replace(".", ",") + " s entre os pulsos"; }',
    },
  },
} satisfies Record<ToolName, View>;
