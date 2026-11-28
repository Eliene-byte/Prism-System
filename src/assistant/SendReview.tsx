import { aiModes, type AIMode } from './aiMode';
import type { ReactNode } from 'react';
import Dialog from '../components/Dialog';
import { Icon } from '../components/Marks';
import type { AIMessage } from './provider';
import './review.css';

export function SendReview({
  title,
  children,
  messages,
  aiMode,
  onDismiss,
  onSend,
  disabled = false,
  sendLabel = 'Autorizar este envio',
}: {
  title: string;
  children: ReactNode;
  messages: AIMessage[];
  aiMode: AIMode;
  onDismiss: () => void;
  onSend: () => void;
  disabled?: boolean;
  sendLabel?: string;
}) {
  return (
    <Dialog title="Conferir envio" className="ai-review" onDismiss={onDismiss}>
      <p className="ai-label">
        <Icon name="shield" size={15} /> COMPARTILHAMENTO OPCIONAL
      </p>
      <h2>{title}</h2>
      <p>
        A AI Horde é uma rede gratuita de computadores voluntários, sem chave nem conta. O provedor
        recebe seu endereço de internet. Não envie nomes, contatos, senhas ou material escolar
        sigiloso.
      </p>
      <p>
        Modo de IA: <b>{aiModes[aiMode].label}</b>.
      </p>
      {children}
      <details className="ai-inspect">
        <summary>Ver as mensagens exatas do envio</summary>
        <pre>{JSON.stringify(messages, null, 2)}</pre>
      </details>
      <div className="ai-review-actions">
        <button className="ai-secondary" onClick={onDismiss}>
          Voltar sem enviar
        </button>
        <button className="ai-primary" disabled={disabled} onClick={onSend}>
          {sendLabel} <Icon name="arrow" size={16} />
        </button>
      </div>
    </Dialog>
  );
}
