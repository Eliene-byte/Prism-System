import { useState } from 'react';
import { formats } from './artifacts';
import { creationMessages, type Creation, type Strategy } from './creation';
import { SendReview } from './SendReview';
export default function CreationReview({
  sheet,
  close,
  send,
}: {
  sheet: Creation;
  close: () => void;
  send: (strategy: Strategy) => void;
}) {
  const [strategy, set] = useState<Strategy>('adaptive');
  return (
    <SendReview
      aiMode={sheet.aiMode}
      title="Criar este artefato por você?"
      messages={creationMessages(sheet, strategy === 'compact' ? 'compact' : 'standard')}
      onDismiss={close}
      onSend={() => send(strategy)}
      sendLabel={strategy === 'adaptive' ? 'Autorizar até 2 envios' : 'Autorizar este envio'}
    >
      <p className="ai-preview-text">{sheet.ask}</p>
      <p>
        <b>
          {sheet.format === 'auto' ? 'Escolha automática de formato' : formats[sheet.format].label}.
        </b>{' '}
        Só o pedido, o formato, as instruções de criação e a obra de base (se indicada) vão à IA.
        Nenhuma conversa ou ficha escolar acompanha o envio.
      </p>
      <label className="creation-strategy">
        Como concluir a peça
        <select value={strategy} onChange={(e) => set(e.target.value as Strategy)}>
          <option value="adaptive">Adaptativa · até dois envios</option>
          <option value="standard">Normal · um envio</option>
          <option value="compact">Compacta · um envio curto</option>
        </select>
      </label>
      {strategy === 'adaptive' ? (
        <>
          <p>
            Se o modelo atingir o limite de saída, terminar sem texto ou a cota gratuita recusar o
            limite solicitado, o Prisma pode pedir <b>uma</b> peça mais curta do zero. Não reenvia o
            trecho cortado. Fila ocupada, queda da conexão, filtro, cancelamento ou mudança de
            acesso não geram nova tentativa.
          </p>
          <details className="ai-inspect">
            <summary>Ver o possível envio compacto</summary>
            <pre>{JSON.stringify(creationMessages(sheet, 'compact'), null, 2)}</pre>
          </details>
        </>
      ) : (
        <p>
          Só será feito um pedido. A peça só é guardada se passar pela conferência de formato e
          conteúdo obrigatório.
        </p>
      )}
    </SendReview>
  );
}
