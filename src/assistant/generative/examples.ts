import type { ToolName } from './kinds';
import type { View } from './schema';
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
