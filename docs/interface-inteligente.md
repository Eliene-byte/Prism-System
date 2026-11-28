# Interface Inteligente do Chat Prisma

Abra `#/assistente` e converse normalmente. A IA decide **no mesmo envio** se vale mais explicar, pedir um dado ou construir algo que você possa manipular. Não é preciso escolher um instrumento, copiar código ou abrir outra tela. Se o provedor só comportar prosa, o chat continua em texto. O endereço antigo `#/assistente/bancada` apenas leva à conversa.

![Conta de jantar com número de pessoas e serviço ajustáveis dentro da resposta do Chat Prisma; exemplo com provedor simulado](assistente/interface.webp)

| Intenção da pessoa | O que pode aparecer na mensagem |
| --- | --- |
| “Quanto cabe a cada pessoa se outra vier jantar?” | Rateio em reais. Mude total, pessoas ou percentual do serviço. Se a divisão não for exata, a diferença de um centavo é distribuída, sem perder dinheiro no arredondamento. |
| “Como variam estas medidas? E se a terceira mudar?” | Barras e tabela editável, inclusive para valores negativos. **Editar valores** muda os dados locais; **Barras** mostra a escala recalculada. |
| “Quais as diferenças entre ir a pé, de ônibus e de bicicleta?” | Tabela lado a lado. Troque as opções e veja só os critérios em que diferem. |
| “Onde ficam estes lugares?” | Mapa com pontos selecionáveis, aproximação, coordenadas e descrição. É um planisfério esquemático do aparelho, não geolocalização, serviço de rotas ou mapa de ruas. |
| “Como uma canção sai da ideia e vai para o palco?” | Diagrama com etapas e setas. Tanto os nós quanto a legenda permitem explorar a descrição, origens e destinos de cada relação. |
| “Quero ver se já entendi pulsação.” | Quiz com devolutiva, próxima pergunta, resultado e recomeço. Não lança nota nem conta como entrega escolar. |
| “Preciso organizar minhas hipóteses.” | Formulário montado com campos, marcações e pistas. O preenchimento não vai para a IA. |
| “Cada centímetro vale 25 metros. E se eu mudar a medida?” | Calculadora com operandos e operação ajustáveis. Para fórmulas e interações próprias, a IA pode criar um miniapp. |
| “O que acontece com a posição de uma esfera quando inclino a corda?” | Simulação sob medida. A IA define controles e lógica de atualização; o resultado pode incluir um desenho calculado que acompanha o movimento do controle. |

Além desses instrumentos, há **[70 miniapps locais em sete temas](miniapps-prisma.md)**, como receita por porções, torres de Hanói e sequenciador visual. O botão opcional **Ideias com miniapps** apresenta perguntas, não um executor: escolher uma só preenche o campo de mensagem. O exemplo de resposta da sala permite experimentar o ateliê RGB sem envio.

São possibilidades, não atalhos que disparam por palavra-chave. Na conversa, a decisão e a configuração vêm da resposta do modelo. Nos 70 aplicativos locais, o comportamento é do Prisma; os parâmetros ausentes usam exemplos identificados. As respostas simuladas nos testes não são respostas automáticas do produto. O modelo pode errar: confira os dados e as hipóteses, especialmente coordenadas, gabaritos e fórmulas.

## Como a decisão chega à tela

1. O contexto da conversa continua limitado pelas permissões em **Contexto**. Só ao enviar a pergunta é consultado o catálogo público da [AI Horde](https://github.com/Haidra-Org/AI-Horde/blob/main/docs/how-to/send_chat_completions.md), reutilizado na sala por até 20 segundos. Nenhuma inferência separada classifica o pedido.
2. Se couberem no trabalhador, são oferecidas dez funções tipadas (`grafico`, `calculadora`, `divisao`, `comparacao`, `mapa`, `diagrama`, `quiz`, `painel`, `miniapp`, `aplicativo`) com parâmetros derivados dos mesmos esquemas Zod usados na leitura. Uma única função adicional, `aplicativo`, recebe o ID e parâmetros iniciais de um dos 70 programas; não há 70 descritores ou implementações no pedido. Se o catálogo inteiro não couber, tenta o conjunto anterior sem essa função. Não se força uma chamada. Quando só cabe `json_object`, a instrução é `{"texto":"…"}` ou `{"tool":"…","props":{…}}`. O roteador contabiliza o tamanho real dos descritores ou do guia JSON; reserva espaço de saída antes de incluir pares opcionais de histórico. Se nem a base obrigatória couber, não envia. Pode indicar até três modelos compatíveis **em um só POST**. Não combina ferramentas com JSON no mesmo pedido nem repete uma geração incerta.
3. SSE e respostas JSON completas são aceitos. Deltas de uma chamada nativa passam pelo adaptador local AG-UI; na espera, a projeção pode mostrar só a estrutura (contagens ou silhuetas), nunca os valores ou código parcial. Antes de publicar, o Prisma confere o modelo, o fim da escolha, o nome, o esquema e a sessão. Em SSE exige o encerramento e `[DONE]`. Um formato inválido, recusa, revogação ou cancelamento não monta a interface nem grava uma troca. Não há loop de agente.
4. Uma interface aceita já nasce na mensagem com um resumo em texto. Alterações ficam naquela instância. A continuidade autorizada usa perguntas e respostas textuais, não argumentos, código ou estado dos controles. Ler o arquivo revalida a definição; se o formato não for mais legível, resta o resumo. Abrir o leitor exporta o texto, não um aplicativo executável.
5. Pesquisa fundamentada, tentativa curta após corte e caderno em partes têm contratos próprios e não negociam interfaces. A oficina docente e a confirmação de ajustes do plano escolar também continuam separadas.

## Execução local, sem permissões extras

- Gráficos, contas, comparações, mapas, diagramas e quizzes usam componentes locais, dados limitados e controles de teclado. O mapa usa contornos de terra firme do [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) de domínio público, simplificados a partir de `world-atlas@2.0.2/land-110m` (aviso no SVG). Não busca tiles nem pede acesso ao GPS.
- A ficha usa o subconjunto A2UI v0.9 do Prisma: 2–16 componentes, árvore validada a partir de `root`, componentes e ações fechados. Não aceita caminhos de dados ou callbacks arbitrários. Ferramentas tipadas usam Vercel AI SDK; a projeção de espera e os componentes controlados originais usam assistant-ui; a ficha é montada por CopilotKit/A2UI.
- O miniapp de lógica própria (`miniapp`, diferente de `aplicativo`) contém um fragmento HTML, CSS simples e `function atualizar(acao, campos)`. HTML e CSS são analisados por listas de permissão antes de criar o iframe de origem opaca (`sandbox="allow-scripts"`, CSP sem rede). Dentro dele roda apenas a ponte fixa do Prisma, com inicialização JSON-RPC no formato MCP Apps. Nenhum script gerado entra no DOM. Não há cliente MCP remoto, câmera, conta, banco escolar ou API para navegar.
- A função gerada roda **em QuickJS/WASM num Worker**, sem APIs do navegador. Recebe apenas `inicio` ou o id da ação e os valores dos seus próprios campos. Há limites de entrada, memória, pilha e tempo de execução. Pode devolver texto ou `{texto,desenho}`. O desenho aceita apenas linhas, círculos e retângulos num plano de 200 × 100, com coordenadas numéricas, uma paleta fechada e até 32 formas. Resultados são validados como dados antes de desenhar: não se aceita SVG ou HTML do modelo como resultado.
- **Encerrar miniapp** termina a instância. Sair da conversa ou recarregar também a desmonta. O início automático está ligado à definição recém-aceita em memória, não a uma posição, data ou flag gravada no histórico. Uma cópia restaurada só executa se a pessoa decidir reabri-la. O pacote público instalado permite interagir com definições guardadas sem rede; gerar outra resposta exige conexão.

## Como conferir

Com Node 22 e o Chromium do Playwright instalados, rode `npm run build` e `npx playwright test tests/generative-ui.spec.ts tests/miniapps.spec.ts`. A suíte simula o provedor para escolher interfaces diferentes e prosa, usa renderizadores e a VM reais e testa cancelamento, recarga, substituição no armazenamento, janelas pequenas e descarte de resultados inválidos. Não mede a disponibilidade nem a qualidade de um modelo público real.
