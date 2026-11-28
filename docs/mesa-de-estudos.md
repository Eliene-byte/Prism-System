# Uma investigação antes do menu

> Registro da mesa e das bancadas originais. A entrada atual, o mural por perfil e as novas capturas estão no [Portal escolar](portal-escolar.md).

**Para experimentar:** na Mesa de estudos, avance **Girar a Terra** até **6 h**. Macapá passa da face iluminada para a sombra. As setas ao lado de **Aula 1 de 3** trocam de investigação; **Estudar agora** abre a leitura correspondente.

![Mesa de estudos em tela larga: a pergunta sobre Macapá fica ao lado do disco polar. O controle de giro, as duas formas de estudar e a estante vêm abaixo.](mesa/mesa.webp)

## Plano e escolha

O estudante chega para descobrir o que estudar ou continuar uma leitura. Na mesa há material público que ele pode explorar sozinho. Já no diagnóstico escolar, ele precisa reconhecer **qual devolutiva da sua turma** justifica a próxima atividade. A direção cobre essas duas entradas, não o motor de recomendação.

```text
A · Duas capas                        B · Uma prancha de investigação
┌─────────────────┬────────────┐      ┌─────────────────┬─────────────────┐
│ Capa de uma aula│ Capa do    │      │ Pergunta e      │ Objeto que se   │
│ Botão de leitura│ Atlas      │      │ leitura         │ pode investigar │
└─────────────────┴────────────┘      ├─────────────────┴─────────────────┤
[escola] [plano] [conversa]           │ Controle          O que mudou     │
                                      └───────────────────────────────────┘
Estante                               Com a turma         Por conta própria
                                      Estante
```

**Crítica antes da implementação:** A ajuda a escolher uma capa, mas continuaria funcionando para um catálogo de qualquer assunto. B só funciona se houver um fenômeno que o estudante possa testar. Por isso a ilustração estática da Terra deu lugar ao disco giratório, e os destinos saíram da abertura. No diagnóstico, a mesma decisão foi trocar o destaque numérico por uma habilidade, seu motivo e uma lista que o estudante pode abrir para conferir.

**Alinhamento:** a pergunta, o controle e a estante partem da margem esquerda. Em tela larga, o desenho ocupa a metade direita e o resultado aparece na faixa dos controles. Em tela estreita, a ordem é pergunta → desenho → controle e observação → leitura. A navegação não tampa o desenho e não é preciso arrastar a página para o lado.

| Cor | Papel na interface |
| --- | --- |
| Papel `#F7F9F8` | Fundo de leitura e de navegação |
| Grafite `#20334D` | Texto principal |
| Anil `#2E4786` | Prancha, ações e foco de teclado |
| Azul de acetato `#D8E8F1` | Base clara dos controles e da amostra escolar |
| Violeta `#686695` | Separação da observação e medida de desempenho |
| Amarelo-luz `#F0BF54` | Sol, cidade marcada e detalhe investigado |

Na mesa, **Newsreader** dá voz à pergunta; **DM Sans** serve instruções, nomes e controles. A pergunta varia de cerca de 34 a 68 px, com entrelinha curta; as instruções usam 15–17 px, entrelinha de 1,5 e largura de até 44 caracteres em tela larga. Nos cadernos e na escola, permanece **Atkinson Hyperlegible Next**. O corpo da leitura continua em 18 px. As cores das capas dos cadernos identificam os materiais existentes; não são estados de avaliação.

## O que muda quando o estudante age

- **Terra:** o polo Norte é o centro; o equador é a borda. Em um modelo de equinócio, cada hora de tempo solar corresponde a 15° de giro. Mapa e cidade giram juntos; a iluminação permanece fixa. Não é uma previsão de horários civis de nascer e pôr do sol.
- **Horta:** de 6 × 3 m para 9 × 2 m, a área continua em 18 m² e a cerca passa de 18 para 22 m. O estudante vê os mesmos dezoito quadrados, não apenas a troca de um número.
- **Folha:** a lupa amplia três vezes a mesma linha que está dentro do círculo, na nervura ou na borda. Não há uma segunda ilustração fingindo ser o detalhe da primeira.

Essas ações não valem nota nem marcam uma leitura como concluída. Não há rotação automática. O controle de giro funciona por toque, mouse e teclado; a observação também é expressa em palavras. O mapa é local: a costa vem do [Natural Earth, escala 1:110 milhões](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson), de domínio público. `scripts/polar-disc.py` documenta e reproduz a projeção; não é usado durante a navegação.

## Revisão na interface construída

Em 320 px, a primeira versão punha o botão de leitura antes do objeto e o nome da cidade cruzava um raio de luz. A leitura foi para depois do controle e o nome ganhou uma chamada fora do feixe. A escala passou a mostrar as horas e o aro tem um traço para cada uma. Na folha, a lupa foi recentrada sobre o contorno. As capturas em tablet revelaram ainda uma falha de pintura do mapa: a costa agora é desenhada como vetor no próprio disco, em vez de uma imagem SVG dentro de outra.

![Tela de 320 px após seis horas de giro: Macapá chega ao limite da sombra e o controle de teclado tem foco visível.](mesa/giro-no-celular.webp)

No diagnóstico da demonstração, **Lia** recebe *Comparar superfícies* e **Caio** recebe *Medir o contorno*. A indicação vem do relatório de cada estudante. A tela mantém a distinção entre listas entregues e pontos liberados, oferece treino livre se faltarem evidências e não reescreve trilhas já geradas.

![Recorte do diagnóstico da Lia: Formas e medidas, habilidade Comparar superfícies, motivo, link para Contornos no papel quadriculado e medidas separadas de participação e desempenho.](mesa/diagnostico.webp)

**Verificação:** `npm test` exercita o mapa inclusive sem rede, as três investigações, o destino da leitura, os filtros, a retomada e a recuperação de uma consulta escolar que falhou, além das regressões escolares e de aprendizagem. A revisão visual usa telas de 320 a 1440 px. A verificação automática de contraste e semântica complementa a inspeção das capturas; não substitui uma avaliação com estudantes e tecnologias assistivas.
