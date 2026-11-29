import type { AppId } from './catalog';
// Only used by the optional list of writing ideas. Selecting one copies text;
// it is never a hidden hint to the model or a client-side intent classifier.
export const prompts = {
  desconto:
    'Um tênis de R$ 200 tem 20% de desconto e depois mais 10%. Posso testar outras etiquetas?',
  preco_por_quilo:
    'Um pacote de 300 g custa R$ 9 e outro de 500 g custa R$ 14. Qual compensa se os preços mudarem?',
  juros_compostos:
    'Começo com R$ 1.000 e deposito R$ 100 ao fim de cada mês. Quero explorar o saldo em 12 meses a 1% ao mês.',
  orcamento:
    'Recebo R$ 3.000. Quero ajustar o que destino a despesas fixas, gastos variáveis e reserva.',
  meta_poupanca:
    'Tenho R$ 600 e quero juntar R$ 3.000. Quanto tempo levo guardando R$ 200 por mês? E com outro aporte?',
  parcelamento:
    'Compare R$ 950 à vista com dez parcelas de R$ 100. Quero variar o preço da parcela.',
  ponto_equilibrio:
    'Tenho R$ 600 de custos fixos e gasto R$ 8 por peça. Quantas peças preciso vender a R$ 20 para cobrir os custos?',
  cambio_manual:
    'Quero converter 50 dólares usando uma taxa que eu mesmo informo, começando em R$ 5 por dólar.',
  poder_compra:
    'Suponha inflação constante de 5% por cinco anos. Quanto cai o poder de compra de R$ 1.000? Quero experimentar outras taxas.',
  frete_gratis:
    'Meu carrinho tem R$ 85. O frete custa R$ 20, mas é grátis a partir de R$ 100. Vale completar o mínimo?',
  fracoes:
    'Quero pintar três quartos de uma faixa e variar o número de partes para entender frações.',
  reta: 'Mostre como y = 2x + 1 muda ao ajustar a inclinação e escolher um ponto na reta.',
  parabola: 'Quero variar os coeficientes de y = x² − 4 e acompanhar as raízes no gráfico.',
  pitagoras:
    'Um triângulo retângulo tem catetos de 3 e 4 cm. Como muda a hipotenusa se eu alongar um lado?',
  circulo: 'Como mudam a área e a borda do círculo ao aumentar o raio de 5 cm?',
  estatisticas:
    'Quero comparar média, mediana e amplitude na amostra 2; 4; 4; 6; 9 e testar outros valores.',
  dados_soma:
    'Ao jogar dois dados, por que a soma 7 é mais comum que a soma 2? Quero mudar as faces.',
  mdc_mmc:
    'Posso acompanhar as divisões de Euclides para 48 e 18 e depois comparar outros dois inteiros?',
  progressao: 'Quero comparar somar 3 e multiplicar por 3 a partir de 2, ao longo de seis termos.',
  bases: 'Converta o binário 1010 e me deixe experimentar outras bases.',
  gangorra:
    'Como equilibro uma gangorra com 30 kg de um lado e 40 do outro mudando a distância ao apoio?',
  onda: 'Faça uma onda cuja amplitude, comprimento e fase eu possa mudar.',
  refracao:
    'Quero ver o que acontece com um raio de luz que passa do ar para o vidro ao mudar o ângulo.',
  eco: 'Um eco volta depois de 200 ms. Posso variar o atraso e a temperatura do ar para estimar a distância?',
  mistura_agua:
    'Se misturo um litro de água a 20 °C com um a 60 °C, como a quantidade de cada um muda a temperatura?',
  flutuacao: 'Um objeto de 80 g ocupa 100 cm³. Ele flutua em água doce? Quero alterar a massa.',
  fase_lunar: 'Quero avançar os dias a partir de uma Lua nova e ver a parte iluminada.',
  cisterna:
    'Quanto recolho num telhado de 50 m² com chuva de 20 mm e cisterna de 1.000 L? Quero simular perdas.',
  energia_solar:
    'Com 10 m² de painéis e cinco horas de sol pleno, como a eficiência muda a energia diária?',
  sombra_solar: 'Quero variar a elevação do Sol e medir a sombra de uma haste de um metro.',
  porcoes:
    'Minha receita para 4 porções usa 200 g de arroz e 300 ml de água. Ajuste os ingredientes para 6 porções e deixe eu variar.',
  cafe: 'Para 300 ml de água e uma proporção de 1 para 15, como ajusto a quantidade de café?',
  tinta:
    'Tenho 40 m² de parede, 5 m² de vãos e duas demãos. Quantas latas de 3,6 L preciso se o rendimento variar?',
  piso: 'Para um piso de 4 por 3 metros, como a margem de recorte altera o número de caixas de 2 m²?',
  aparelho:
    'Um aparelho de 80 W fica ligado cinco horas por dia. Posso ajustar o período e a tarifa por kWh?',
  mochila:
    'Quero marcar o que vai na mochila e ver o peso contra um limite de 3 kg. Use itens de exemplo.',
  custo_viagem:
    'Uma viagem de 300 km tem R$ 20 em pedágios. Quero comparar o custo mudando o preço do combustível e o consumo.',
  chegada:
    'Saio às 08:30 para percorrer 240 km a 80 km/h. Como muda a chegada com meia hora de paradas?',
  fusos: 'São 21 horas na origem UTC−3. Que horas são em UTC+1 e como fica se eu trocar os fusos?',
  canteiro:
    'Quantas mudas cabem em células de 30 cm num canteiro de 180 por 100 cm? Quero ajustar o espaçamento.',
  contador_texto:
    'Quero colar um trecho, contar palavras e estimar a duração da leitura no meu ritmo.',
  frequencia:
    'Quais palavras se repetem neste trecho? “A luz muda. A sombra cresce e a luz volta.” Quero experimentar outro texto.',
  ordenar_lista:
    'Organize caju, banana, acerola e banana em ordem alfabética. Quero poder eliminar repetições.',
  diferenca_textos:
    'Me deixe comparar duas versões de um texto, vendo o que entrou e saiu em cada linha.',
  cartoes: 'Faça cartões de pergunta e resposta para eu praticar os nomes dos planetas.',
  lacunas: 'Quero completar lacunas sobre a rosa dos ventos e conferir o que escrevi.',
  sequenciar: 'Quero praticar a ordem dos passos para produzir um cartaz, movendo cada etapa.',
  acrostico:
    'Estou escrevendo um acróstico com SOL. Posso digitar três versos e conferir as iniciais?',
  plano_leitura:
    'Já li 60 de 180 páginas. Como divido o restante em dez dias sem deixar páginas de fora?',
  revisoes: 'Quero planejar revisões em 1, 3, 7 e 14 dias a partir de uma data de estudo editável.',
  mistura_rgb:
    'Quero misturar vermelho, verde e azul com controles e ler o valor hexadecimal da cor.',
  contraste:
    'Será que texto verde-escuro sobre fundo claro é legível? Quero testar as duas cores e a razão de contraste.',
  paleta: 'A partir de um matiz verde, quero testar uma tríade e uma paleta complementar.',
  recorte:
    'Minha imagem tem 1.200 por 900 pixels. Mostre a janela do maior recorte central de 16:9 e deixe eu mudar a proporção.',
  tipografia:
    'Quero experimentar uma escala de títulos a partir de 16 px, com razão 1,25, usando uma frase minha.',
  pixel_art:
    'Quero desenhar um coração em pixel art numa grade de oito por oito usando o teclado ou o toque.',
  ritmo_grade:
    'Quero montar uma batida de oito passos, ligar e desligar notas e acompanhar o cursor sem som.',
  escala_musical:
    'Quero transpor uma escala maior e comparar suas notas com a menor natural num teclado.',
  storyboard:
    'Organize a abertura de um filme sobre a praça em três cenas que eu possa editar e folhear.',
  roseta: 'Quero desenhar uma roseta com oito pétalas e mudar a largura, a quantidade e a rotação.',
  foco_pomodoro:
    'Preciso de um relógio de foco com 25 minutos de trabalho e cinco de pausa, que eu possa pausar.',
  kanban:
    'Quero mover as tarefas de escolher um tema, esboçar e revisar um cartaz entre a fazer, em curso e feito.',
  agenda_blocos:
    'Começo às 09:00. Quero distribuir 20 minutos de leitura, 30 de prática e 10 de revisão com pausas entre eles.',
  prioridades:
    'Quero marcar urgência e importância nas minhas tarefas e ver em que quadrante cada uma fica.',
  habitos:
    'Quero acompanhar os dias da semana em que leio, desenho e pratico violão, sem mandar os registros para ninguém.',
  rodizio:
    'Somos cinco pessoas, A, B, C, D e E. Quero alternar as duplas sem repetir pares e conferir quem folga.',
  votacao:
    'Quero contar votos locais em música, desenho e teatro para escolher uma atividade da turma.',
  jogo_velha: 'Podemos jogar três em linha? Somos duas pessoas usando o mesmo aparelho.',
  memoria_pares: 'Quero um jogo de memória para encontrar quatro pares de símbolos.',
  torres_hanoi: 'Quero resolver as torres de Hanói com três discos e contar meus movimentos.',
} satisfies Record<AppId, string>;
