import { app, n, whole, range, field, pick } from '../fields';
export const math = {
  fracoes: app(
    'Faixas de fração',
    'Pinte partes iguais e veja a fração reduzida.',
    range('numerador', 'Partes pintadas', 3, 0, 24),
    range('denominador', 'Partes em cada inteiro', 4, 1, 24),
  ),
  reta: app(
    'Janela da reta',
    'Explore y = ax + b entre −5 e 5. O marcador acompanha o x escolhido.',
    n('a', 'Inclinação a', 2, -100, 100),
    n('b', 'Intercepto b', 1, -100, 100),
    range('x', 'Ponto x', 2, -5, 5),
  ),
  parabola: app(
    'Laboratório da parábola',
    'Observe a curva de ax² + bx + c e descubra suas raízes reais.',
    n('a', 'Coeficiente a', 1, -100, 100),
    n('b', 'Coeficiente b', 0, -100, 100),
    n('c', 'Coeficiente c', -4, -100, 100),
  ),
  pitagoras: app(
    'Triângulo retângulo',
    'Altere os catetos para medir a hipotenusa e a área.',
    n('catetoA', 'Cateto A (cm)', 3, 0.01, 10000),
    n('catetoB', 'Cateto B (cm)', 4, 0.01, 10000),
  ),
  circulo: app(
    'Círculo por dentro',
    'Redimensione o raio para comparar comprimento da borda e área interna.',
    range('raioCm', 'Raio (cm)', 5, 1, 40),
  ),
  estatisticas: app(
    'Resumo de uma amostra',
    'Separe até 60 números por ponto e vírgula. A vírgula pode ser decimal.',
    field('lines', 'numeros', 'Amostra (separe com ;)', '2; 4; 4; 6; 9'),
  ),
  dados_soma: app(
    'Dois dados, uma soma',
    'Conte resultados equiprováveis de dois dados justos e independentes.',
    whole('facesA', 'Faces do dado A', 6, 2, 12),
    whole('facesB', 'Faces do dado B', 6, 2, 12),
    range('alvo', 'Soma desejada', 7, 2, 24),
  ),
  mdc_mmc: app(
    'Divisores em comum',
    'Siga as divisões de Euclides para encontrar MDC e MMC.',
    whole('a', 'Primeiro inteiro', 48, 1, 1000000),
    whole('b', 'Segundo inteiro', 18, 1, 1000000),
  ),
  progressao: app(
    'Sequências numéricas',
    'Compare somar uma razão (PA) com multiplicar por ela (PG).',
    pick('tipo', 'Sequência', 'PA', 'PG'),
    n('inicio', 'Primeiro termo', 2, -100, 100),
    n('razao', 'Razão', 3, -10, 10),
    range('termos', 'Número de termos', 6, 2, 12),
  ),
  bases: app(
    'Tradutor de bases',
    'Digite um inteiro sem sinal e confira a mesma quantidade em quatro bases.',
    field('text', 'inteiro', 'Dígitos na base de origem', '1010'),
    pick('base', 'Base de origem', '2', '8', '10', '16'),
  ),
};
