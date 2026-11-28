import { Icon } from '../components/Marks';
import type { Thread } from './chat';

export type HistorySurface = 'rail' | 'drawer';
export type DeleteRequest = { id: string; from: HistorySurface | 'conversation' };
function threadTitle(t: Thread) {
  const ask = t.turns[0].ask.trim().replace(/\s+/g, ' ');
  return ask.length > 72 ? ask.slice(0, 71).trimEnd() + '…' : ask;
}
export const historyButtonId = (
  surface: HistorySurface,
  action: 'new' | 'open' | 'delete',
  id = '',
) => `chat-${surface}-${action}${id ? '-' + id : ''}`;

export function ThreadList({
  threads,
  activeId,
  busy,
  surface,
  open,
  remove,
}: {
  threads: Thread[];
  activeId: string | null;
  busy: boolean;
  surface: HistorySurface;
  open: (id: string) => void;
  remove: (request: DeleteRequest) => void;
}) {
  return (
    <nav aria-label="Conversas com o assistente" className="chat-threads">
      {threads.map((t) => {
        const name = threadTitle(t);
        return (
          <div key={t.id} className="chat-thread-row">
            <button
              type="button"
              id={historyButtonId(surface, 'open', t.id)}
              className="chat-thread-open"
              disabled={busy}
              aria-current={activeId === t.id ? 'true' : undefined}
              onClick={() => open(t.id)}
              title={name}
            >
              <Icon name={t.turns.at(-1)?.kind === 'artefato' ? 'layers' : 'talk'} size={15} />
              <span>{name}</span>
            </button>
            <button
              type="button"
              id={historyButtonId(surface, 'delete', t.id)}
              className="chat-thread-delete"
              disabled={busy}
              aria-haspopup="dialog"
              aria-label={`Excluir conversa: ${name}`}
              title={busy ? 'Aguarde ou cancele a resposta antes de excluir' : 'Excluir conversa'}
              onClick={() => remove({ id: t.id, from: surface })}
            >
              <Icon name="trash" size={16} />
            </button>
          </div>
        );
      })}
    </nav>
  );
}

export function DeleteThreadPrompt({
  thread,
  busy,
  cancel,
  confirm,
}: {
  thread?: Thread;
  busy: boolean;
  cancel: () => void;
  confirm: () => void;
}) {
  if (!thread)
    return (
      <>
        <h2 id="chat-delete-summary">Esta conversa já não está no histórico.</h2>
        <button type="button" data-dialog-focus className="ai-secondary" onClick={cancel}>
          Voltar
        </button>
      </>
    );
  const count = thread.turns.length;
  return (
    <>
      <h2>Excluir esta conversa?</h2>
      <div id="chat-delete-summary">
        <div className="chat-delete-target">
          <Icon name="talk" size={18} />
          <div>
            <strong>{threadTitle(thread)}</strong>
            <small>{count === 1 ? '1 troca' : `${count} trocas`} · Histórico desta aba</small>
          </div>
        </div>
        <p>
          As mensagens serão apagadas do histórico deste perfil nesta aba. Não é possível desfazer
          nem recolher o que já foi enviado à IA.
        </p>
        {thread.turns.some((t) => t.kind === 'artefato') && (
          <p>
            As obras e versões desta conversa também sairão de <b>Minhas criações</b>.
          </p>
        )}
      </div>
      <div className="ai-review-actions">
        <button type="button" data-dialog-focus className="ai-secondary" onClick={cancel}>
          Manter conversa
        </button>
        <button type="button" className="ai-primary" disabled={busy} onClick={confirm}>
          <Icon name="trash" size={15} /> Excluir conversa
        </button>
      </div>
    </>
  );
}
