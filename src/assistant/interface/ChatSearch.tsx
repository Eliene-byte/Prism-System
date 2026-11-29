import { useMemo, useState } from 'react';
import ChatDialog from './ChatDialog';
import { threadTitle, type Thread } from '../memory/archive';
import { ChatIcon } from './ChatIcon';
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
// Search the titles and recent questions already in this profile's tab. No
// opening compressed pages, external search, persistence or inference here.
export function ChatSearch({
  threads,
  open,
  close,
}: {
  threads: Thread[];
  open: (id: string) => void;
  close: () => void;
}) {
  const [query, search] = useState('');
  const index = useMemo(
    () =>
      threads.map((t) => ({
        id: t.id,
        title: threadTitle(t),
        terms: fold([threadTitle(t), ...t.turns.map((v) => v.ask)].join('\n')),
      })),
    [threads],
  );
  const found = index.filter((t) => t.terms.includes(fold(query.trim())));
  return (
    <ChatDialog title="Buscar conversas" className="chat-search-dialog" onDismiss={close}>
      <label className="chat-search-field">
        <ChatIcon name="search" />
        <input
          type="search"
          data-dialog-focus
          aria-label="Buscar por título ou pergunta recente"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Título ou pergunta recente"
          maxLength={160}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            // Some browsers consume the first Escape to clear a search input.
            // Here it closes the palette and returns to the invoking control.
            if (e.key === 'Escape') {
              e.preventDefault();
              close();
            } else if (e.key === 'Enter' && found.length) {
              e.preventDefault();
              open(found[0].id);
            }
          }}
        />
      </label>
      <p className="chat-search-count" role="status">
        {query.trim()
          ? `${found.length} ${found.length === 1 ? 'resultado' : 'resultados'}`
          : 'Conversas desta aba'}
      </p>
      <div className="chat-search-list">
        {found.map((t) => (
          <button key={t.id} type="button" className="chat-menu-row" onClick={() => open(t.id)}>
            <ChatIcon name="talk" />
            <span>{t.title}</span>
          </button>
        ))}
      </div>
      {!found.length && (
        <p className="chat-search-empty">
          {index.length
            ? 'Nenhuma conversa encontrada. Tente outra palavra.'
            : 'Suas conversas aparecerão aqui depois da primeira resposta.'}
        </p>
      )}
    </ChatDialog>
  );
}
