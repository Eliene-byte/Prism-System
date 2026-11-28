// Independent transfer tasks: a second situation, not a renumbered copy of the worked example.
// Models are didactic, not measurements of the actual municipalities or images.
import { q, pick, fmt, pct } from './folha.mjs';
import records from '../../shared/colecao/anuais/redacao.json' with { type: 'json' };
import memories from '../../shared/colecao/anuais/memoria.json' with { type: 'json' };
const adjectives = ['aberta', 'fechada', 'pintada', 'iluminada', 'ocupada', 'vazia'];
function words(c) {
  const { j, grade: g, chapter: k } = c,
    [title, , who, story, fact, mistake, limit, voice, word, syll] = pick(
      records,
      j * 5 + k + g * 2,
    ),
    hour = 8 + (j % 10),
    adj = pick(adjectives, j + k);
  if (g === 1) {
    const abc = Array.from(word);
    return j % 2
      ? q(
          `Que letra falta no cartão “${word.slice(0, -1)}_”? Procure a palavra inteira: ${word}.`,
          `É ${abc.at(-1).toUpperCase()}. Compare o começo e o fim de ${word}.`,
        )
      : q(
          `Olhe a palavra ${word.toUpperCase()}. Diga-a devagar. Quais pedaços você ouve?`,
          `${syll.split('-').join(' / ')}. Vale acompanhar com palmas ou só escutar.`,
        );
  }
  if (g === 2)
    return j % 2
      ? q(
          `O mural diz “A janela ficou ${adj}”. Se fossem duas, como ficaria a frase?`,
          `“As janelas ficaram ${adj}s.” Artigo, nome, verbo e palavra que descreve acompanham o plural.`,
        )
      : q(
          `Reescreva o bilhete “Estarei lá às ${hour} horas”. Acrescente um lugar para alguém que não conhece o combinado.`,
          `Uma possibilidade: “Estarei no espaço ${c.site} às ${hour} horas”. Ainda seria preciso combinar o dia.`,
        );
  const problems = [
    q(
      `Em “${who} guardou a ficha ao lado da pasta e a levou”, a palavra “a” permite duas leituras. Reescreva para levar apenas a pasta.`,
      `“${who} guardou a ficha ao lado da pasta e levou a pasta.” Repetir o nome evita uma retomada ambígua.`,
    ),
    q(
      `O registro diz: “Às ${hour} h, a sala estava ${adj}”. Trocar “às” por “desde as” manteria a informação?`,
      `Não. “Às ${hour} h” situa a observação num momento; “desde as ${hour} h” inicia um intervalo e exige evidência de duração.`,
    ),
    q(
      `Transforme a ordem “Anote a palavra ${word} na margem” num pedido, sem eliminar a ação nem o lugar.`,
      `“Você poderia anotar a palavra ${word} na margem?” Mudou a relação com o interlocutor, não a tarefa.`,
    ),
    q(
      `Na ficha ${title}, ${who} disse: “${voice}” O que se perderia se a edição retirasse as aspas e a identificação?`,
      `O leitor poderia tomar a fala da personagem como avaliação do redator. Reponha “segundo ${who}” numa paráfrase, ou mantenha palavra por palavra entre aspas.`,
    ),
    q(
      `Analise esta revisão de outra pauta: “O registro mostra: ${fact} Logo, ${mistake.charAt(0).toLowerCase() + mistake.slice(1)}” O conector garante a conclusão?`,
      `Não. “Logo” anuncia uma conclusão, mas não a demonstra. ${limit}`,
    ),
    q(
      `Compare “Talvez o relato ${title} esteja incompleto” e “O relato ${title} está incompleto”. Qual exige prova mais forte?`,
      `A segunda afirma sem ressalva. A primeira marca hipótese. A troca do advérbio e do modo verbal muda o compromisso de quem escreve.`,
    ),
    q(
      `Um editor troca “algumas pessoas leram ${title}” por “as pessoas leram ${title}”. A quem se estende a afirmação?`,
      `“Algumas” delimita um subconjunto; a nova frase pode soar como generalização. Conserva-se o quantificador se a fonte só atesta parte do público.`,
    ),
    q(
      `Em “${who} voltou a conferir o registro”, que acontecimento anterior é sugerido por “voltou a”?`,
      `A expressão pressupõe uma conferência anterior. Se a fonte só mostra uma conferência, escreva “${who} conferiu o registro”.`,
    ),
  ];
  const bank = g <= 4 ? [0, 1, 2, 3] : g <= 7 ? [0, 2, 3, 4, 5] : [1, 3, 4, 5, 6, 7];
  return problems[pick(bank, j + k + g)];
}
function numbers(c) {
  const { r, grade: g, chapter: k, j } = c,
    x = r(2, 9),
    y = r(2, 8),
    d = r(2, 5),
    v = x * y;
  const modes =
    g < 6
      ? [
          ['count', 'sum', 'sum', 'pattern', 'grid'],
          ['decimal', 'sum', 'product', 'length', 'graph'],
          ['decimal', 'product', 'remainder', 'area', 'graph'],
          ['remainder', 'frac', 'area', 'length', 'graph'],
          ['frac', 'percent', 'area', 'volume', 'stats'],
        ][g - 1]
      : [
          ['multiple', 'frac', 'length', 'area', 'stats'],
          ['signed', 'ratio', 'linear', 'cut', 'sample'],
          ['exponents', 'system', 'ratio', 'similar', 'sample'],
          ['exponents', 'linear', 'right', 'growth', 'stats'],
          ['linear', 'system', 'similar', 'progress', 'stats'],
          ['growth', 'progress', 'volume', 'conditional', 'trend'],
          ['exponents', 'residual', 'right', 'conditional', 'sample'],
        ][g - 6];
  const type = modes[k];
  switch (type) {
    case 'count':
    case 'sum':
      return q(
        `Num outro desenho há ${d} janelas. Desenhe mais ${(x % 3) + 1} e cubra uma. Quantas continuam visíveis?`,
        `São ${d + (x % 3) + 1} janelas desenhadas e ${d + (x % 3)} visíveis. Cobrir muda o que se vê, não o que existe.`,
      );
    case 'pattern':
      return q(
        `Invente uma faixa com ${d} pares de sol e lua. Se esconder a última lua, quantos sinais podem ser vistos?`,
        `${d} pares têm ${2 * d} sinais; ficam visíveis ${2 * d - 1}. O par final continua incompleto à vista.`,
      );
    case 'grid':
      return q(
        `Comece num ponto, dê ${d} passos à direita e ${d} à esquerda. Quantos passos deu e onde terminou?`,
        `Foram ${2 * d} passos; terminou no ponto de partida. Caminho percorrido não é o mesmo que distância entre início e fim.`,
      );
    case 'decimal':
      return q(
        `Uma caixa guarda ${x} dezenas e ${y} unidades. Entram ${10 - y + 1} unidades. Como reagrupar?`,
        `As unidades passam a 11. Troque dez por uma dezena: ${x + 1} dezenas e uma unidade.`,
      );
    case 'remainder':
    case 'multiple': {
      const a = 2 * d,
        b = 3 * d;
      return q(
        g < 6
          ? `Divida ${v + 1} peças em grupos de ${y}. Cabe tudo em grupos completos?`
          : `Dois sinais tocam juntos agora e se repetem a cada ${a} e ${b} minutos. Quando voltarão a coincidir?`,
        g < 6
          ? `${x} grupos e sobra 1, pois ${x} × ${y} = ${v}.`
          : `Em ${6 * d} min: é o primeiro múltiplo positivo comum. Para o primeiro sinal são três intervalos, para o segundo são dois.`,
      );
    }
    case 'product':
      return q(
        `Uma fileira de ${x} fichas se repete ${d} vezes. Se tirar uma ficha de cada fileira, subtraímos 1 ou ${d} do total?`,
        `Subtraímos ${d}, uma em cada fileira. Restam ${d * (x - 1)} de ${d * x}.`,
      );
    case 'frac':
      return q(
        `Compare 1/${d} de uma fita de ${d * x} cm com 1/${d + 1} de outra de ${(d + 1) * x} cm. Qual pedaço é maior?`,
        `São iguais: ambos medem ${x} cm. Comparar denominadores sem comparar os inteiros pode enganar.`,
      );
    case 'percent':
    case 'growth':
      return q(
        `Um valor de ${v * 10} pontos sobe 20% e depois cai 20%. Voltou ao início?`,
        `Não. Os fatores são 1,20 e 0,80; o produto é 0,96. O valor final é ${fmt(v * 9.6)}, 4% menor que o inicial.`,
      );
    case 'length':
      return q(
        `O início de uma faixa coincide com a marca de ${x} cm e o fim com ${x + y * d} cm. Se alguém multiplicar a marca final por 10, terá seu comprimento em mm?`,
        `Não. Primeiro subtraia: ${x + y * d} − ${x} = ${y * d} cm. Depois converta: ${y * d * 10} mm.`,
      );
    case 'graph':
      return q(
        `Duas colunas de um gráfico têm alturas ${x} e ${x + d} quadrinhos. Cada quadrinho representa ${d} votos. Quantos votos separam as colunas?`,
        `A diferença é de ${d} quadrinhos, não de ${d} votos. São ${d} × ${d} = ${d * d} votos.`,
      );
    case 'area':
    case 'cut':
      return q(
        `Um salão de ${x + 1} m por ${y + 1} m ganha uma faixa de 1 m de largura ao longo do lado de ${x + 1} m. A área e o perímetro aumentam pela mesma quantidade?`,
        `Entram ${x + 1} m² de área; o perímetro cresce só 2 m porque duas laterais se alongam em 1 m. As unidades também são diferentes.`,
      );
    case 'volume':
      return q(
        `Uma caixa tem base de ${v} cm². Subir o nível da água em ${d} cm exige quantos mL, se as paredes forem verticais?`,
        `${v} × ${d} = ${v * d} cm³, equivalentes a ${v * d} mL. A área da base precisa permanecer constante.`,
      );
    case 'stats':
      return q(
        `Compare as séries ${x}, ${x + y}, ${x + 2 * y} e ${x + y}, ${x + y}, ${x + y}. Uma média igual garante distribuições iguais?`,
        `Ambas têm média ${x + y}, mas a primeira tem amplitude ${2 * y} e a segunda tem amplitude zero.`,
      );
    case 'signed':
      return q(
        `Um saldo de −${v} recebe ${v + d} unidades. Use uma reta para mostrar o instante em que passa por zero.`,
        `As primeiras ${v} unidades anulam o saldo negativo. Restam +${d}. A variação foi +${v + d}, maior que o saldo final.`,
      );
    case 'ratio':
    case 'similar':
      return q(
        `Um desenho tem lados ${x} e ${y} cm. Na ampliação, o primeiro passou a ${x * d} cm. Que segundo lado conserva a forma?`,
        `${y * d} cm: o fator é ${d}. Somar ${x * (d - 1)} a cada lado não é a regra de semelhança.`,
      );
    case 'linear':
    case 'residual':
      return q(
        `Outra ficha propõe custo C = ${x} + ${y}n. Para n = ${d}, o caixa registrou ${x + y * d + 2}. A ficha explica exatamente o registro?`,
        `Prevê ${x + y * d}. A diferença observado − previsto é +2. Um único desvio não autoriza trocar o coeficiente de todas as vendas.`,
      );
    case 'exponents':
      return q(
        `Um mapa digital tem ${x} × 10^${d} pontos. Outro tem ${x} × 10^${d + 2}. A razão é 2, 20 ou 100?`,
        `É 100. Ao dividir as potências, subtraia os expoentes: 10^2. O fator ${x} cancela.`,
      );
    case 'system':
      return q(
        `A soma de dois comprimentos é ${2 * x + 2 * y} m e o maior supera o menor em ${2 * y} m. Quais são os comprimentos?`,
        `Retire a diferença da soma e divida por dois: o menor mede ${x} m, o maior ${x + 2 * y} m. Os dois dados são necessários.`,
      );
    case 'right':
      return q(
        `Uma diagonal de ${5 * d} cm cruza um retângulo cuja base mede ${4 * d} cm. Reconstrua a altura.`,
        `${5 * d}² − ${4 * d}² = ${9 * d * d}. A altura é ${3 * d} cm. Subtraem-se os quadrados, não os lados.`,
      );
    case 'progress':
    case 'trend':
      return q(
        `Do início ao passo ${d}, um índice passou de ${x} para ${x + v * d}. Isso basta para afirmar que cresceu ${v} a cada passo?`,
        `Essa é a variação média por passo: ${v * d}/${d} = ${v}. Sem os valores intermediários não se garante uma progressão aritmética.`,
      );
    case 'conditional':
    case 'sample':
      return q(
        `De ${v * 2} cartões, ${v} são marcados. Entre os marcados, só ${x} têm estrela. Sabendo que um cartão sorteado é marcado, qual fração tem estrela?`,
        `${x}/${v} = 1/${y}. O universo foi restringido aos marcados, por isso não se divide por ${2 * v}.`,
      );
    default:
      throw Error(type);
  }
}
function field(c, geo) {
  const { r, j, grade: g, chapter: k, site } = c,
    a = r(2, 9),
    b = r(2, 8),
    d = r(2, 5);
  if (g < 3) {
    return geo
      ? q(
          `No desenho de ${site}, marque ${d} casas entre duas árvores. Se virar a folha, muda a distância entre as árvores?`,
          `Não. Continua o mesmo intervalo de ${d} casas no papel. Vira o ponto de vista, não o caminho desenhado.`,
        )
      : q(
          `Há ${d} desenhos na primeira ficha da mesa e ${d + 1} na segunda. Cubra uma figura da segunda. As fichas ficaram iguais em tudo?`,
          `Elas têm a mesma quantidade visível (${d}), mas ainda podem mostrar coisas diferentes. Compare também uma forma ou posição.`,
        );
  }
  const spatial = [
    q(
      `Num croqui de ${site}, 1 quadrinho vale ${d} m. Uma rua ocupa ${a + b} quadrinhos e um desvio acrescenta ${b}. Calcule o percurso com desvio.`,
      `${a + 2 * b} quadrinhos × ${d} = ${(a + 2 * b) * d} m. Uma linha reta entre os extremos pode ser menor.`,
    ),
    q(
      `A carta inclui ${a} setores de ${b} quarteirões. O levantamento visitou só um quarteirão por setor. Qual parte do conjunto foi observada?`,
      `${a} de ${a * b}, ou 1/${b}. Passar por todos os setores não é visitar todos os quarteirões.`,
    ),
    q(
      `Dois trechos têm ${a} e ${2 * a} km. O mais longo é percorrido a uma rapidez ${d} vezes maior. Como comparar tempos sem olhar só o mapa?`,
      `Tempo é distância dividida pela rapidez. A razão tempo longo/tempo curto é 2/${d} = ${fmt(2 / d)}. Uma distância maior não implica automaticamente mais tempo.`,
    ),
    q(
      `Na legenda, cada símbolo representa ${a * 10} moradores. O bairro aparece com ${b} símbolos, mas o mapa não indica onde ficam as casas. Que informação se pode recuperar?`,
      `O total representado, ${a * b * 10} moradores. Os símbolos podem estar distribuídos por convenção; não identificam endereços nem famílias.`,
    ),
    q(
      `Dois postos no mesmo paralelo têm longitudes ${-40 - a}° e ${-40 - a - b}°. Qual está mais a oeste e por quantos graus?`,
      `O segundo: sua longitude é mais negativa. A diferença é ${b}°, não ${b} km. Converter em distância depende da latitude.`,
    ),
    q(
      `Um mapa agrega ${a} áreas com cobertura completa e uma área sem cobertura. Podemos calcular a porcentagem de moradores atendidos contando apenas as áreas?`,
      `Não. ${a} de ${a + 1} áreas não é uma fração de pessoas. É preciso ponderar pelas respectivas populações.`,
    ),
  ];
  const lab = [
    q(
      `Em ${site}, o ensaio A foi observado por ${a} min e o B por ${2 * a} min. Foram registradas ${a * b} e ${2 * a * b} ocorrências. O segundo teve maior frequência por minuto?`,
      `Não. Ambos dão ${b} ocorrências/min. O segundo teve mais tempo de observação. Repetições permitiriam estimar a variação.`,
    ),
    q(
      `Um aparelho em bancada deveria marcar zero antes do ensaio, mas marca +${d}. Uma leitura é ${a * b + d} unidades. Se o erro for um deslocamento constante, qual é a leitura corrigida?`,
      `${a * b + d} − ${d} = ${a * b} unidades. A correção só vale se o desvio se mantiver e a unidade for a mesma.`,
    ),
    q(
      `Num modelo, a previsão era ${a * b} unidades; a observação foi ${a * b + d}. O que o desvio prova e o que não prova?`,
      `Há diferença de +${d} unidades. Sozinho, o desvio não separa erro do aparelho, variação da amostra ou limitação da hipótese.`,
    ),
    q(
      `A ficha A reúne ${a} amostras observadas pela manhã; a B, ${a + b} à tarde em outro local. Podem atribuir qualquer diferença apenas ao horário?`,
      `Não. Mudaram ao menos local, horário e número de amostras. Compare os horários no mesmo local, com o mesmo critério de observação.`,
    ),
    q(
      `Um instrumento agrupa as leituras em intervalos de ${d} unidades. A ficha contém a classe de ${a * b} até menos de ${a * b + d}. Duas leituras nessa classe são necessariamente iguais?`,
      `Não. A resolução agrupa valores próximos. Conserve a largura de ${d} unidades na legenda e considere um instrumento mais fino se essa diferença for importante.`,
    ),
    q(
      `Uma ficha diz “zero”; outra diz “não observado”. Numa média com ${a} leituras válidas de soma ${a * b}, deveríamos contar a ficha ausente como mais uma leitura igual a zero?`,
      `Não. Com ${a} valores válidos a média é ${b}. Dividir por ${a + 1} inventaria uma medição. Declare como tratou a lacuna.`,
    ),
  ];
  const bank = geo ? spatial : lab;
  return bank[(j + k + (g >= 9 ? 2 : 0)) % (g < 6 ? 4 : 6)];
}
export function transfer(s, c) {
  const { r, j, chapter: k, grade: g } = c;
  if (s === 0) return words(c);
  if (s === 1) return numbers(c);
  if (s === 2 || s === 4) return field(c, s === 4);
  const [name, one, two, learn, limit] = pick(memories, j * 3 + k + g),
    base = r(1920, 1970),
    late = base + r(4, 27);
  if (g < 3)
    return q(
      `No arquivo de brincadeira “${name}”, ${one}. Faça uma pergunta a quem guardou essa pista.`,
      `Uma pergunta possível é “Quem fez esse registro?”. Olhar a ficha não permite adivinhar ${limit}.`,
    );
  const a = r(3, 13),
    b = r(2, 8);
  return pick(
    [
      q(
        `Em uma coleção fictícia, uma foto de ${base} foi copiada em ${late}. Qual data usaria para estudar o momento retratado e qual para estudar a circulação da cópia?`,
        `Use ${base} para a tomada da imagem e ${late} para a cópia. A diferença de ${late - base} anos não torna a cópia uma nova cena.`,
      ),
      q(
        `No arquivo local “${name}”, ${one}; depois, ${two}. Proponha um título que não finja conhecer os motivos.`,
        `Por exemplo, “${name}: dois registros em comparação”. Sabe-se que ${learn}; continua em aberto ${limit}.`,
      ),
      q(
        `Um catálogo de exercício tem ${a} documentos do conselho e ${b} cartas de moradores. O grupo com mais registros necessariamente teve mais influência?`,
        `Não. O total de ${a + b} itens depende do que foi produzido, selecionado e conservado. A distribuição no arquivo não mede poder por si só.`,
      ),
      q(
        `Um cartaz fictício de ${base} anuncia uma mudança para o ano seguinte. O primeiro registro de uso encontrado é de ${late}. Quando a mudança aconteceu?`,
        `O anúncio é uma intenção em ${base}. O registro prova uso em ${late}, mas não o primeiro uso de todos. Seria preciso procurar evidência entre os dois marcos.`,
      ),
      q(
        `Na ficha “${name}”, um estudante concluiu que sabe ${limit}. Teste a conclusão com os dois registros: ${one}; ${two}.`,
        `As fontes sustentam que ${learn}. Nenhuma das duas resolve sozinha a pergunta sobre ${limit}.`,
      ),
    ],
    j + k,
  );
}
