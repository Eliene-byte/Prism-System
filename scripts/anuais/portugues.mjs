import newsroom from '../../shared/colecao/anuais/redacao.json' with { type: 'json' };
import anthology from '../../shared/colecao/anuais/literatura.json' with { type: 'json' };
import { q, pick, sheet, table } from './folha.mjs';
const paths = [
  ['word', 'syll', 'note', 'sign', 'story'],
  ['rhyme', 'note', 'report', 'guide', 'story'],
  ['story', 'cohere', 'caption', 'quote', 'guide'],
  ['caption', 'cohere', 'quote', 'guide', 'argue'],
  ['verify', 'report', 'story', 'argue', 'revise'],
  ['story', 'cohere', 'report', 'guide', 'review'],
  ['story', 'connect', 'quote', 'guide', 'argue'],
  ['lit', 'report', 'cohere', 'argue', 'explain'],
  ['lit', 'verify', 'argue', 'revise', 'review'],
  ['lit', 'story', 'explain', 'argue', 'revise'],
  ['lit', 'review', 'explain', 'argue', 'quote'],
  ['lit', 'story', 'verify', 'argue', 'revise'],
];
const rhymes = [
  ['janela', 'panela', 'bola'],
  ['coração', 'balão', 'mesa'],
  ['canteiro', 'pandeiro', 'canto'],
  ['portão', 'limão', 'porta'],
  ['gatinho', 'caminho', 'gato'],
  ['cadeira', 'feira', 'caderno'],
];
export default function language(c) {
  const { grade: g, j } = c,
    k = paths[g - 1][c.chapter],
    [title, item, who, story, fact, mistake, limit, voice, word, syll] = pick(
      newsroom,
      j + g * 3 + c.chapter * 5,
    ),
    [otherTitle, , , , otherFact] = pick(newsroom, j + g * 3 + c.chapter * 5 + 1),
    local = c.site;
  const first = story.match(/^.*?[.!?](?:\s|$)/u)?.[0].trim() || story;
  const make = (kind, lead, text, tab, qs) =>
    sheet(title, lead, text, tab, [qs[j % qs.length], qs[(j + 1) % qs.length]], { kind });
  if (
    (k === 'lit' || (k === 'story' && g >= 6) || k === 'review') &&
    j % 3 !== 0 &&
    j < 18 &&
    g >= 6
  ) {
    const s = pick(anthology, Math.floor((j * 2) / 3) + g * 3 + c.chapter);
    return sheet(
      s.label.split(' · ')[1],
      'Leia o trecho como uma escolha de linguagem. A voz que fala no texto não é uma transcrição automática das opiniões do autor.',
      [s.text],
      undefined,
      [
        q(s.question, s.answer),
        q(
          j % 2
            ? 'Transforme sua resposta em anotação de margem: use uma expressão exata do trecho e uma frase sua.'
            : 'Como distinguir sua interpretação de uma citação ao fazer uma ficha?',
          j % 2
            ? `Uma anotação possível parte de “${s.text.split(/\s+/).slice(0, 4).join(' ')}…” e explica o gesto do narrador sem colocar a explicação entre aspas. ${s.answer}`
            : `Copie apenas as palavras do trecho entre aspas; escreva a explicação fora delas. A referência é ${s.label.split(' · ')[1]}, de Machado de Assis.`,
        ),
      ],
      { kind: 'Antologia comentada', source: { label: s.label, url: s.url } },
    );
  }
  if (k === 'word' || k === 'syll' || k === 'sign') {
    const units = syll.split('-');
    return make(
      k === 'sign' ? 'Placa para ler junto' : 'Oficina da palavra',
      k === 'syll'
        ? 'Vamos falar devagar. Uma palma pode acompanhar cada pedaço falado. Não precisa dizer o nome das letras.'
        : 'As palavras nos ajudam a encontrar coisas. Alguém pode ler ao seu lado e esperar você escolher.',
      `${first} A palavra do cartão é ${word.toUpperCase()}.`,
      table('Cartão de leitura', ['Palavra', 'Falando em pedaços'], [[word, units.join(' · ')]]),
      [
        q(
          'Qual é a primeira letra no cartão?',
          `É ${word[0].toUpperCase()}, no começo de ${word}. Procure-a de novo sem cobrir as outras letras.`,
        ),
        q(
          'Quantas palmas cabem nessa palavra?',
          `${units.length}: ${units.join(' / ')}. Palmas acompanham sílabas, não cada letra escrita.`,
        ),
        q(
          `Faça uma placa com a palavra ${word}. Para que ela pode servir?`,
          `Por exemplo, escreva ${word.toUpperCase()} e faça um desenho ao lado. Outra pessoa pode comparar a palavra com o cartão.`,
        ),
      ],
    );
  }
  if (k === 'rhyme') {
    const [a, b, z] = pick(rhymes, j);
    return make(
      'Roda de rimas',
      'Duas palavras podem rimar sem começar com a mesma letra. Escute do último som forte até o fim.',
      `No cartaz da roda há três palavras: ${a}, ${b} e ${z}. Leia brincando com a voz.`,
      table('Cesto de palavras', ['Primeira', 'Segunda', 'Terceira'], [[a, b, z]]),
      [
        q(
          'Quais terminam de maneira parecida?',
          `${a} e ${b}. Diga as duas devagar e escute o final.`,
        ),
        q(
          'Faça um verso que termine na segunda palavra.',
          `Vale uma invenção como “Fiz um desenho e no fim escrevi ${b}”. O importante é escutar a palavra no fim do verso.`,
        ),
      ],
    );
  }
  if (k === 'story' || k === 'lit') {
    return make(
      g < 4 ? 'Pequena narrativa' : 'Cena e ponto de vista',
      g < 4
        ? 'Uma história pode guardar uma surpresa. Ouça primeiro; depois volte à pista que fez a cena mudar.'
        : 'O narrador escolhe o que mostrar, em que ordem e a partir de qual posição. Recontar exige conservar o acontecimento sem imitar necessariamente a mesma voz.',
      story,
      null,
      [
        q('Que detalhe impede uma conclusão apressada?', `${fact} ${limit}`),
        q(
          `Reconte a cena como se ${who} estivesse falando. O que mudaria?`,
          `É possível começar com a fala inventada “${voice}”. Use “eu” para a personagem; o que aconteceu não precisa mudar.`,
        ),
        q(
          'Invente uma continuação e indique onde ela começa.',
          `Uma possibilidade é começar por “No dia seguinte…”. A continuação deve vir depois da cena, não substituir a informação de que ${fact.charAt(0).toLowerCase() + fact.slice(1)}`,
        ),
      ],
    );
  }
  if (k === 'note') {
    return make(
      'Oficina do bilhete',
      'Num convite, alguém chama outra pessoa para fazer algo. Lugar, dia e hora ajudam a mensagem a chegar inteira.',
      `“Venha ouvir a história ${title} comigo, no espaço “${local}”, às ${9 + j} horas. ${who}.” Este é o rascunho do convite para a roda.`,
      null,
      [
        q(
          'Quem assina o convite e para quê?',
          `${who} convida alguém para ouvir a história ${title}.`,
        ),
        q(
          'Quem recebeu o convite em outro dia saberá quando ir?',
          `Não. Falta o dia. Acrescente, por exemplo, “na próxima sexta, dia 12”, depois de conferir o calendário da roda.`,
        ),
        q(
          'Escreva uma resposta curta que peça a informação em falta.',
          `“${who}, quero ir à roda no espaço “${local}”. Que dia será?”`,
        ),
      ],
    );
  }
  if (k === 'connect' || k === 'cohere') {
    return make(
      'Liga entre frases',
      k === 'connect'
        ? 'Um conector orienta o leitor: “porém” introduz contraste; “por isso” sugere consequência. A troca pode mudar a relação entre duas ideias.'
        : 'Para retomar uma ideia, a expressão deve apontar para algo reconhecível. Se houver dois candidatos para o mesmo pronome, nomear o referente pode ser melhor.',
      [story, `Rascunho do mural: “${fact} Isso precisa aparecer na legenda”.`],
      null,
      [
        q(
          'Que informação a palavra “isso” retoma no rascunho?',
          `Retoma a afirmação inteira: ${fact} Não é apenas o nome de ${who}.`,
        ),
        q(
          'Escreva duas frases ligadas por contraste sem alterar o fato.',
          `Uma possibilidade: “O rascunho sugeria: ${mistake} Porém, a observação foi outra: ${fact}”`,
        ),
        q(
          'O que se perderia se o redator deixasse apenas “isso aconteceu”?',
          `O leitor não saberia o que foi observado. Reponha a informação e o contexto de ${title.toLowerCase()}.`,
        ),
      ],
    );
  }
  if (k === 'guide') {
    return make(
      'Escrever para outra pessoa conseguir fazer',
      'Uma instrução precisa de destinatário, objeto e ordem. “Faça assim” só funciona se o leitor puder ver o gesto de quem explica.',
      [
        story,
        `A turma quer arquivar essa cena. No rascunho, as ordens ficaram fora de ordem: “Guarde a ficha. Escreva o que aconteceu. Pegue uma ficha vazia”.`,
      ],
      table('Dados para a ficha', ['Pessoa na cena', 'Assunto'], [[who, title]]),
      [
        q(
          'Como reorganizar as três ações?',
          `Pegue a ficha; escreva o ocorrido (${fact}); só então guarde a ficha.`,
        ),
        q(
          'Substitua “guarde isso ali” por uma instrução que não dependa de um gesto.',
          `“Guarde a ficha ${title} na pasta de relatos da turma.” Agora o objeto e o destino têm nome.`,
        ),
        q(
          'Por que “explique por que aconteceu” pode ser uma ordem impossível com os dados disponíveis?',
          `${limit} A ficha pode separar o observado daquilo que ainda precisa ser investigado.`,
        ),
      ],
    );
  }
  if (k === 'quote') {
    return make(
      'Voz da fonte e voz da redação',
      'Na fala direta, reproduzimos as palavras da fonte. Na indireta, podemos recontar o sentido, mas não transformar uma hipótese da pessoa em certeza da redação.',
      [story, `Entrevista fictícia. ${who}: “${voice}”`],
      null,
      [
        q(
          'Qual trecho poderia entrar entre aspas como fala direta?',
          `“${voice}” Atribua a fala a ${who}, sem atribuir a ela as frases do narrador.`,
        ),
        q(
          'Que pergunta de seguimento ajudaria a verificar a história?',
          `Por exemplo: “${who}, o que você observou de fato?” Um ponto já documentado na narrativa: ${fact}`,
        ),
        q(
          'Separe uma informação verificável de uma interpretação.',
          `Informação: ${fact} Cuidado ao interpretar: ${limit}`,
        ),
      ],
    );
  }
  if (k === 'caption' || k === 'report' || k === 'explain') {
    return make(
      k === 'caption'
        ? 'Legenda de exposição'
        : k === 'report'
          ? 'Redação em pauta'
          : 'Divulgação e evidência',
      k === 'caption'
        ? 'Uma boa legenda situa o que se vê e acrescenta uma informação que a imagem, sozinha, não mostra.'
        : k === 'report'
          ? 'A abertura da notícia precisa dizer o que se sabe. O título pode chamar atenção sem prometer uma conclusão que a apuração não sustenta.'
          : 'Divulgar é tornar um raciocínio compreensível sem apagar as condições em que ele vale. Exemplo e explicação não substituem a fonte.',
      [story, `Registro da pauta: cena fictícia em ${local}. Depoimento de ${who}: “${voice}”`],
      null,
      [
        q(
          'Escolha uma informação para abrir o texto sem exagero.',
          `“${fact}” É uma abertura verificável na cena. O título poderia ser “${title}”.`,
        ),
        q(
          'A frase seguinte serviria como manchete fiel? “' + mistake + '”',
          `Não. ${limit} O que o registro sustenta é: ${fact}`,
        ),
        q(
          'Escreva uma legenda para alguém que não estava lá.',
          `Uma possibilidade: “${local} · registro de ${who}. ${fact}” Não invente data ou autoria de fotografia que o texto não dá.`,
        ),
      ],
    );
  }
  if (k === 'argue' || k === 'verify') {
    return make(
      k === 'argue' ? 'Oficina de argumentação' : 'Mesa de checagem',
      k === 'argue'
        ? 'Um argumento articula tese, evidência e justificativa. Uma objeção bem formulada limita o que se pode defender sem apagar a parte válida.'
        : 'Uma fonte pode acertar uma observação e ainda propor uma explicação fraca. Examine cada afirmação separadamente.',
      [story, `Uma segunda voz resumiu a cena assim: “${mistake}”`],
      table('Caderno de apuração', ['Registro atribuído', 'Ponto a examinar'], [[who, fact]]),
      [
        q(
          'Qual salto existe entre o registro e a segunda versão?',
          `${limit} A segunda versão afirma mais do que a cena autoriza.`,
        ),
        q(
          'Redija uma resposta à segunda voz com uma evidência.',
          `“Há um detalhe importante: ${fact} Por isso a conclusão ‘${mistake}’ não se sustenta sem outra fonte.”`,
        ),
        q(
          'Como deixar a discordância sobre a ideia, não sobre a pessoa?',
          `Use “o registro não basta para afirmar isso” e explique o limite: ${limit} Não é necessário desqualificar quem falou.`,
        ),
      ],
    );
  }
  return make(
    k === 'review' ? 'Mesa de resenhas' : 'Edição de uma síntese',
    k === 'review'
      ? 'Resenhar não é só recontar. Apresente a obra, descreva um recurso e mostre por que ele produz um efeito no leitor.'
      : 'Revisar não é apenas corrigir letras. Uma troca curta pode inventar um agente, ampliar o alcance de uma frase ou apagar uma condição.',
    [story, `Na pasta há outro relato, “${otherTitle}”: ${otherFact}`],
    null,
    [
      q(
        'Resuma o primeiro texto sem misturar os dois relatos.',
        `“${title}” acompanha ${who}. ${fact} A frase sobre ${otherTitle.toLowerCase()} pertence a outra ficha.`,
      ),
      q(
        'Mostre o efeito de trocar a observação pela frase “' + mistake + '”.',
        `${limit} A troca mudaria o sentido, mesmo que a nova frase estivesse escrita sem erro de ortografia.`,
      ),
      q(
        'Escreva uma apreciação que cite um detalhe.',
        `Uma leitura possível: “O relato funciona porque transforma uma observação pequena em dúvida: ${fact}” Outras leituras precisam apontar uma pista do texto.`,
      ),
    ],
  );
}
