import { ViewCard } from './generative/ViewCard';
import type { View } from './generative/schema';
import { useState } from 'react';
import Dialog from '../components/Dialog';
import { Icon, PrismMark } from '../components/Marks';
import { WaitingSignal } from './WaitingSignal';
import { ReplyText } from './ReplyText';
import { locateHighlights } from './highlights';

const passage =
  'Na tela, cada pixel combina **vermelho, verde e azul**. Os três números do RGB indicam a intensidade de cada canal.\n\nNo pires da nossa fotografia, a leitura é (186, 48, 18). O vermelho predomina. Ao isolar o verde na lupa, a leitura passa a (0, 48, 0). A foto original continua igual.';
const highlights = locateHighlights(passage, [
  '::grifo ideia: vermelho, verde e azul',
  '::grifo exemplo: (186, 48, 18)',
]);
// Same component as a received response. This explicitly local example neither
// impersonates the model nor creates a turn in the conversation history.
const rgb: View = {
  tool: 'aplicativo',
  props: {
    app: 'mistura_rgb',
    titulo: 'A cor do pires',
    resumo: 'Explore os três canais de luz da amostra.',
    valores: [186, 48, 18],
  },
};
export function ReplySample({ close }: { close: () => void }) {
  const [take, replay] = useState(0),
    [waiting, setWaiting] = useState(false);
  return (
    <Dialog title="Exemplo de resposta" className="ink-sample" onDismiss={close}>
      <p className="studio-overline">
        <i aria-hidden="true" />
        AMOSTRA DE LEITURA · SEM IA
      </p>
      <h2>Como três números descrevem uma cor?</h2>
      {waiting ? (
        <WaitingSignal example message="Prévia local. Nenhum pedido foi enviado à AI Horde." />
      ) : (
        <article className="chat-reply" tabIndex={-1} aria-label="Resposta de exemplo">
          <h3 className="reply-signature">
            <span className="reply-mark">
              <PrismMark />
            </span>{' '}
            Assistente Prisma
          </h3>
          <ReplyText key={take} text={passage} highlights={highlights} reveal />
          <ViewCard view={rgb} />
        </article>
      )}
      <div className="sample-actions">
        <button type="button" className="ai-secondary" onClick={() => setWaiting(!waiting)}>
          <Icon name={waiting ? 'talk' : 'clock'} size={15} />
          {waiting ? 'Ver resposta' : 'Ver exemplo de espera'}
        </button>
        {!waiting && (
          <button
            type="button"
            className="ai-secondary sample-replay"
            onClick={() => replay((n) => n + 1)}
          >
            <Icon name="replay" size={15} />
            Rever efeito
          </button>
        )}
        <a href="#/prisma-online" className="text-link">
          Explorar a foto <Icon name="arrow" size={14} />
        </a>
      </div>
      <p className="sample-note">
        As cores distinguem a ideia-chave do exemplo. Esta amostra do Prisma Online não envia uma
        pergunta nem entra no histórico.
      </p>
    </Dialog>
  );
}
