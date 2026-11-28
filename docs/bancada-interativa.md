# Bancada interativa do Chat Prisma

**Para experimentar agora:** abra `#/assistente/bancada`. Os instrumentos de demonstração e seus dados são locais. No gráfico da sombra, selecione **12h**: a medida ilustrativa é **18 cm**. Mude para **Tabela** para ler todas as medidas. Nada disso gera uma solicitação à AI Horde. **Preparar pedido no chat** preenche uma pergunta editável, não a envia. Com o pacote **Guardar material sem internet** já instalado, os exemplos também abrem offline, inclusive o miniapp; para gerar novas respostas é preciso conexão.

![Bancada interativa, com gráfico de sombras, tabela alternativa e acesso aos quatro instrumentos](assistente/bancada.webp)

| Tipo de resposta | O que a IA fornece | O que você pode fazer |
| --- | --- | --- |
| Controlada | Argumentos para `grafico` ou `calculadora`. | Selecionar uma barra, ler a tabela ou recalcular dois números com uma das quatro operações. O cálculo é local, não outra inferência. |
| Declarativa | `painel`: uma lista `components` no formato A2UI v0.9, do catálogo do Prisma. | Preencher campos, marcar itens e revelar pistas. A IA escolhe os componentes, a ordem e os textos. |
| Aberta, com isolamento | `miniapp`: fragmento HTML, CSS e uma função JavaScript. | Iniciar, interagir e encerrar uma experiência inline. No exemplo musical, 80 batidas/min correspondem a 0,75 s entre pulsos. |

## Do pedido à mensagem

1. A pessoa escolhe o instrumento na bancada ou o descreve no chat. **Formato** mostra o que será solicitado; o × desativa a interface para aquela mensagem. Perguntas comuns não habilitam interpretação de JSON/código. Pesquisa fundamentada e tentativa curta usam texto. As permissões e a revisão de **Contexto** são as mesmas do [Chat Prisma](assistente-prisma.md).
2. Só ao enviar, o cliente escolhe pelo [catálogo da Horde](https://github.com/Haidra-Org/AI-Horde/blob/main/docs/how-to/send_chat_completions.md). Prefere modelos que declarem `tools` e comportem o esquema. Oferece **uma** função por pedido, sem forçar `tool_choice`. Se necessário, seleciona modelos com `response_format: json_object` e pede os argumentos em JSON; na ausência de ambos, pede prosa. Não mistura as capacidades de trabalhadores incompatíveis, não dispara gerações em paralelo e não reenvia uma submissão incerta. O modelo pode responder em texto, inclusive para pedir dados que faltam.
3. No transporte SSE, os eventos de uma ferramenta são traduzidos localmente para **AG-UI** `TOOL_CALL_START`, `TOOL_CALL_ARGS`, `TOOL_CALL_END`. O cliente aceita a chamada inteira ou argumentos fragmentados para o mesmo índice. Na espera, a projeção das props parciais mostra **só estrutura**: número limitado de espaços e silhuetas do catálogo, nunca texto privado, resultados parciais ou código ativo. A Horde costuma acumular a saída de ferramentas antes de transmiti-la: nem todo modelo produz uma prévia progressiva. O corpo JSON não-SSE também é aceito.
4. O **modelo servido**, o encerramento da escolha, os argumentos, o catálogo e o acesso são conferidos antes de publicar. Em SSE, `[DONE]` é obrigatório. Uma chamada inesperada, estrutura inválida, recusa, corte ou perda de sessão não executa nada nem substitui o rascunho. Não há um ciclo autônomo chamando mais ferramentas. O efeito de aparecimento e **Mostrar tudo** continuam disponíveis na prosa aceita.
5. Cada troca salva apenas seu resumo e a definição validada da interface, além dos metadados habituais da conversa nesta aba/perfil. Leituras antigas passam novamente pelo validador; um formato obsoleto conserva o texto. A continuidade autorizada inclui **pergunta e resposta em texto**, não props, JS ou estado dos controles. Excluir a conversa exclui também suas interfaces locais; isso não desfaz um envio já feito à IA.

## Contratos e integrações

- **[Vercel AI SDK](https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces)**: ferramentas tipadas com `tool`, `asSchema` para gerar os parâmetros de função e `parsePartialJson` para a prévia. `src/assistant/generative/{tools,schema}.ts` define e valida os quatro contratos. Por exemplo, os argumentos de uma calculadora podem ser `{"titulo":"Escala do mapa","resumo":"Multiplique centímetros por 25 para obter metros.","a":4,"b":25,"operacao":"multiplicar"}`. O navegador conserva seu transporte Horde para seleção de trabalhador, conferência de acesso e cancelamento; **não** usa um gateway pago nem uma segunda pilha `useChat`/`streamText` por trás dele.
- **[assistant-ui](https://github.com/assistant-ui/assistant-ui)**: `@assistant-ui/generative-ui/react` fornece `renderGenerativeUI`. O registro mapeia os argumentos aceitos para componentes React do Prisma. A prévia tem `streamProperties: true` sobre a projeção estrutural. Nenhuma biblioteca aberta de componentes, imagens ou ações da web é exposta ao modelo.
- **[CopilotKit / A2UI](https://docs.copilotkit.ai/concepts/generative-ui-overview)**: cada ficha tem seu próprio `A2UIProvider` e `A2UIRenderer`, com `createCatalog` fechado. O host cria a superfície e envia `updateComponents` após validar a árvore. O catálogo aceita `Card` (`children`), `Text` (`text`), `TextField` e `CheckBox` (`label`), e `Button` (`label`, `reveal`). São 2–16 nós, raiz `root`, IDs únicos e alcançáveis, sem ciclos. O formato declarativo escolhido é um **subconjunto de A2UI v0.9**, não um segundo interpretador de Open-JSON-UI. Não importa catálogos, expressões, ações externas ou JSON arbitrário. O adaptador AG-UI é local; não há endpoint para agentes remotos.
- **[MCP Apps](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx)**: o host e a view usam o subconjunto de inicialização JSON-RPC `ui/initialize` → `ui/notifications/initialized` → `ui/notifications/tool-input`. A abertura local só informa o título. Interações e resultados usam duas notificações locais. **Não é um cliente MCP genérico**: não instala servidores externos, não busca `ui://` remotos nem abre URLs enviadas pelo modelo.

### O que o miniapp pode fazer

O HTML aceito contém texto, agrupamentos, rótulos, botões, inputs de texto/número/faixa e **um** `output`. O fragmento é analisado sem DOM (`parse5`); elementos, atributos e regras CSS passam por listas de permissão antes de entrar no `srcdoc`. O iframe usa `sandbox="allow-scripts"` **sem** `allow-same-origin`, CSP restritiva e apenas uma ponte fixa do Prisma. Não recebe cookies, ficha escolar, histórico ou API para navegar. Nenhum JavaScript gerado é interpolado nessa página.

A função `atualizar(acao, campos)` roda separadamente em **QuickJS/WASM dentro de um Worker**, sem DOM, rede, armazenamento, importação de módulos ou funções do host. Recebe `"inicio"` ou o ID do controle e um objeto com os valores dos inputs do próprio miniapp; retorna **uma string** para o `output`, nunca HTML. Há limites de tamanho, memória, pilha e tempo por execução, e um prazo externo para interromper o Worker. **Encerrar miniapp**, fechar a amostra ou sair da conversa desmonta a instância. Reabrir exige um novo clique.

## Verificação reproduzível

Com Node 22, dependências e Chromium do Playwright instalados:

```sh
npm run build
npx playwright test tests/generative-ui.spec.ts
```

A suíte usa respostas de provedor simuladas, o renderizador A2UI real e o Worker/WASM real do miniapp. Cobre os quatro instrumentos, tela de 320 px, fallback de texto, JSON inválido, transporte cortado, conta revogada, cancelamento, restauração sem reexecução e entradas que excedem o limite do sandbox. Isso não mede a disponibilidade ou a qualidade dos voluntários da rede pública.
