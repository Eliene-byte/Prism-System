import { expect, type Locator } from '@playwright/test';
import type { AppId } from '../../src/assistant/generative/apps/catalog';
type Use = (app: Locator) => Promise<unknown>;
export const button = (a: Locator, name: string) => a.getByRole('button', { name, exact: true });
const fill =
  (label: string, value: string): Use =>
  (a) =>
    a.getByLabel(label, { exact: true }).fill(value);
const press =
  (label: string, key: string): Use =>
  (a) =>
    a.getByLabel(label, { exact: true }).press(key);
const choose =
  (label: string, value: string): Use =>
  (a) =>
    a.getByLabel(label, { exact: true }).selectOption(value);
const click =
  (name: string): Use =>
  (a) =>
    button(a, name).click();
const use = (before: string, act: Use, after: string) => ({ before, act, after });
// Expected results are independent worked examples, not snapshots generated from
// the implementations. Each case operates an actual labeled control in a reply.
export const cases = {
  desconto: use('R$ 144,00', fill('Preço inicial (R$)', '100'), 'R$ 72,00'),
  preco_por_quilo: use('Pacote B', fill('Pacote A (R$)', '6'), 'Pacote A'),
  juros_compostos: use('R$ 2.395,08', fill('Juros ao mês (%)', '0'), 'R$ 2.200,00'),
  orcamento: use('R$ 500,00', fill('Renda (R$)', '4000'), 'R$ 1.500,00'),
  meta_poupanca: use('12 meses', fill('Por mês (R$)', '0'), 'Sem aporte'),
  parcelamento: use('À vista', fill('Valor da parcela (R$)', '90'), 'Parcelado'),
  ponto_equilibrio: use('50 unidades', fill('Preço de venda (R$)', '7'), 'Não há equilíbrio'),
  cambio_manual: use('R$ 250,00', fill('Tarifa sobre o valor (%)', '8'), 'R$ 270,00'),
  poder_compra: use('R$ 783,53', fill('Inflação ao ano (%)', '0'), 'R$ 1.000,00'),
  frete_gratis: use('R$ 15,00', fill('Carrinho (R$)', '105'), 'R$ 0,00'),
  fracoes: use('3/4', press('Partes pintadas', 'Home'), '0/1'),
  reta: use('y = 5', press('Ponto x', 'End'), 'y = 11'),
  parabola: use('-2 e 2', fill('Coeficiente c', '1'), 'Nenhuma'),
  pitagoras: use('5 cm', fill('Cateto A (cm)', '7.5'), '8,5 cm'),
  circulo: use('78,54 cm²', press('Raio (cm)', 'Home'), '3,14 cm²'),
  estatisticas: use('5', fill('Amostra (separe com ;)', '1,5; 4,5'), '3'),
  dados_soma: use('16,67%', press('Soma desejada', 'End'), '0%'),
  mdc_mmc: use('6 e 144', fill('Primeiro inteiro', '36'), '18 e 36'),
  progressao: use('17', choose('Sequência', 'PG'), '486'),
  bases: use('10', choose('Base de origem', '16'), '4112'),
  gangorra: use('Em equilíbrio', fill('Massa direita (kg)', '60'), 'Desce à direita'),
  onda: use('4', fill('Comprimento de onda (m)', '5'), '2'),
  refracao: use('25,37°', fill('Índice do meio de origem', '2.5'), 'Reflexão interna total'),
  eco: use('34,34 m', fill('Atraso do eco (ms)', '1000'), '171,71 m'),
  mistura_agua: use('40 °C', fill('Água A (L)', '3'), '30 °C'),
  flutuacao: use('Flutua', fill('Massa (g)', '100'), 'Equilíbrio neutro'),
  fase_lunar: use('45,9%', press('Dias desde a Lua nova', 'Home'), '0%'),
  cisterna: use('800 L', fill('Capacidade (L)', '500'), '500 L'),
  energia_solar: use('10 kWh', fill('Área de painéis (m²)', '5'), '5 kWh'),
  sombra_solar: use('1 m', fill('Altura da haste (m)', '2'), '2 m'),
  porcoes: use(
    '1,5 ×',
    async (a) => {
      await fill('Porções desejadas', '8')(a);
      await expect(a.getByRole('row', { name: 'arroz 400 g' })).toBeVisible();
    },
    '2 ×',
  ),
  cafe: use('20 g', fill('Água (ml, aproximadamente g)', '450'), '30 g'),
  tinta: use('2', fill('Demãos', '4'), '4'),
  piso: use('7', fill('Comprimento do piso (m)', '3'), '5'),
  aparelho: use('R$ 10,80', fill('Potência (W)', '100'), 'R$ 13,50'),
  mochila: use(
    '2,02 kg',
    async (a) => {
      await a.getByLabel('Garrafa · 750 g').uncheck();
      await fill('Limite (kg)', '1')(a);
      await expect(a).toContainText('Acima do limite: 0,27 kg');
    },
    '1,27 kg',
  ),
  custo_viagem: use('R$ 170,00', fill('Distância total (km)', '600'), 'R$ 320,00'),
  chegada: use('12:00', fill('Hora de partida', '23:00'), '02:30 (+1 d)'),
  fusos: use('01:00 (+1 d)', fill('UTC do destino (h)', '-6'), '18:00'),
  canteiro: use('18', fill('Lado de cada célula (cm)', '50'), '6'),
  contador_texto: use('8', fill('Trecho', 'Água limpa.'), '2'),
  frequencia: use('luz', fill('Texto para analisar', 'Sol e sol ao meio-dia.'), 'sol'),
  ordenar_lista: use(
    '4',
    async (a) => {
      await choose('Repetições', 'Remover')(a);
      await expect(a.locator('li')).toHaveText(['Acerola', 'Banana', 'Caju']);
    },
    '3',
  ),
  diferenca_textos: use(
    '1 inserção · 1 remoção',
    fill('Versão revisada', 'Cheguei.\nO dia amanhece.\nA rua acorda.'),
    '1 inserção · 0 remoções',
  ),
  cartoes: use('Qual estrela ilumina a Terra?', click('Virar cartão'), 'Sol'),
  lacunas: use(
    '0 de 2 preenchidas',
    async (a) => {
      await fill('Lacuna 1', 'LESTE')(a);
      await fill('Lacuna 2', 'Oeste')(a);
      await click('Conferir lacunas')(a);
    },
    '2 de 2 corretas',
  ),
  sequenciar: use(
    '0 de 3 no lugar',
    async (a) => {
      await click('Subir Esboçar a ideia')(a);
      await click('Subir Esboçar a ideia')(a);
    },
    'Sequência completa',
  ),
  acrostico: use('3 de 3', fill('Um verso por linha', 'Surge\nVoa\nOuve'), '1 de 3'),
  plano_leitura: use('120', fill('Já lidas', '179'), '1'),
  revisoes: use('02/12/2026', fill('Dias após o estudo (separe com ;)', '7; 14'), '08/12/2026'),
  mistura_rgb: use('#4C8468', press('Vermelho', 'End'), '#FF8468'),
  contraste: use('8,82:1', fill('Cor do texto', '#f5f3e8'), '1:1'),
  paleta: use(
    'Tríade',
    async (a) => {
      await choose('Harmonia', 'Complementar')(a);
      await expect(a.locator('.pa-palette b')).toHaveCount(2);
      await expect(a.locator('.pa-palette small')).toHaveText(['150°', '330°']);
    },
    'Complementar',
  ),
  recorte: use('1200 × 675', choose('Proporção', '1:1'), '900 × 900'),
  tipografia: use('31,3 px', fill('Razão da escala', '1.5'), '54 px'),
  pixel_art: use(
    '0 de 64',
    async (a) => {
      const first = button(a, 'Linha 1, coluna 1: vazia');
      await first.focus();
      await first.press('ArrowRight');
      const second = button(a, 'Linha 1, coluna 2: vazia');
      await expect(second).toBeFocused();
      await second.press('Enter');
      await expect(button(a, 'Linha 1, coluna 2: Musgo')).toBeVisible();
    },
    '1 de 64',
  ),
  ritmo_grade: use(
    '4 de 8',
    async (a) => {
      await click('Passo 2')(a);
      await press('Andamento (bpm)', 'Home')(a);
      await click('Percorrer ritmo')(a);
      await expect(a.locator('[data-cursor="true"]')).toHaveCount(1);
      await click('Pausar ritmo')(a);
    },
    '5 de 8',
  ),
  escala_musical: use(
    'Dó · Ré · Mi · Fá · Sol · Lá · Si',
    choose('Modo', 'Menor natural'),
    'Dó · Ré · Ré♯ · Fá · Sol · Sol♯ · Lá♯',
  ),
  storyboard: use(
    '1 de 3',
    async (a) => {
      await click('Próxima cena')(a);
      await expect(a.locator('.pa-story')).toContainText('Detalhe de uma folha');
    },
    '2 de 3',
  ),
  roseta: use(
    '45°',
    async (a) => {
      await press('Número de pétalas', 'Home')(a);
      await expect(a.locator('ellipse')).toHaveCount(3);
    },
    '120°',
  ),
  foco_pomodoro: use(
    'Foco',
    async (a) => {
      await a.page().clock.install();
      await click('Iniciar relógio')(a);
      await a.page().clock.fastForward(6100);
      await expect(a.getByRole('timer')).toHaveText(/24:5[34]/);
      await click('Pausar relógio')(a);
      const stopped = await a.getByRole('timer').textContent();
      await a.page().clock.fastForward(3600000);
      await expect(a.getByRole('timer')).toHaveText(stopped!);
      await click('Ir para pausa')(a);
      await expect(a.getByRole('timer')).toHaveText('05:00');
    },
    'Pausa',
  ),
  kanban: use(
    '0 de 3',
    async (a) => {
      await click('Escolher o tema: mover para Em curso')(a);
      await click('Escolher o tema: mover para Feito')(a);
    },
    '1 de 3',
  ),
  agenda_blocos: use('10:10', fill('Pausa entre blocos (min)', '0'), '10:00'),
  prioridades: use(
    '0 de 3',
    async (a) => {
      await a.getByLabel('Revisar o projeto: Urgente').check();
      await a.getByLabel('Revisar o projeto: Importante').check();
      await expect(a.getByRole('row', { name: 'Fazer agora Revisar o projeto' })).toBeVisible();
    },
    '1 de 3',
  ),
  habitos: use('0 de 21', click('Ler um conto: Seg'), '1 de 21'),
  rodizio: use(
    '1 de 5',
    async (a) => {
      const pairs = new Set<string>(),
        byes = new Set<string>();
      for (let r = 0; r < 5; r++) {
        const rows = await a
          .locator('tbody tr')
          .evaluateAll((els) => els.map((el) => [...el.children].map((c) => c.textContent!)));
        for (const row of rows) {
          if (row.includes('Folga')) byes.add(row.find((s) => s !== 'Folga')!);
          else pairs.add(row.sort().join('/'));
        }
        if (r < 4) await click('Próxima rodada')(a);
      }
      expect(pairs.size).toBe(10);
      expect(byes.size).toBe(5);
    },
    '5 de 5',
  ),
  votacao: use('Sem votos', click('Somar voto: Teatro'), 'Teatro'),
  jogo_velha: use(
    'Vez de X',
    async (a) => {
      for (const i of [1, 4, 2, 5, 3]) await click(`Casa ${i}: livre`)(a);
      await expect(a.locator('[data-win="true"]')).toHaveCount(3);
    },
    'Vitória de X',
  ),
  memoria_pares: use(
    '0 de 4',
    async (a) => {
      const slots = a.locator('.pa-memory button'),
        seen = new Map<string, number[]>();
      for (let i = 0; i < 8; i += 2) {
        for (const j of [i, i + 1]) {
          await slots.nth(j).click();
          const s = await slots.nth(j).textContent();
          seen.set(s!, [...(seen.get(s!) || []), j]);
        }
        const close = button(a, 'Ocultar e tentar outro par');
        if (await close.count()) await close.click();
      }
      expect(seen.size).toBe(4);
      for (const ids of seen.values()) {
        if (await slots.nth(ids[0]).isEnabled()) {
          await slots.nth(ids[0]).click();
          await slots.nth(ids[1]).click();
        }
      }
    },
    '4 de 4',
  ),
  torres_hanoi: use(
    '0',
    async (a) => {
      const tower = (n: string) => a.getByRole('button', { name: new RegExp(`^Torre ${n}:`) });
      for (const [x, y] of ['AC', 'AB', 'CB', 'AC', 'BA', 'BC', 'AC']) {
        await tower(x).click();
        await tower(y).click();
      }
      await expect(a).toContainText('Torre concluída');
    },
    '7',
  ),
} satisfies Record<AppId, ReturnType<typeof use>>;
