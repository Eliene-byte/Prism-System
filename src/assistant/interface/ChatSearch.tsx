import { pinnedFirst } from '../memory/organization';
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
  const [query, search] = useState(''),
    [project, filter] = useState('');
  const projects = Array.from(new Set(threads.flatMap((t) => (t.project ? [t.project] : []))));
  const index = useMemo(
    () =>
      pinnedFirst(threads).map((t) => ({
        id: t.id,
        title: threadTitle(t),
        project: t.project,
        terms: fold([threadTitle(t), t.project || '', ...t.turns.map((v) => v.ask)].join('\n')),
      })),
    [threads],
  );
  const found = index.filter(
    (t) => (!project || t.project === project) && t.terms.includes(fold(query.trim())),
  );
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
      {projects.length > 0 && (
        <label className="project-filter">
          Filtrar por projeto
          <select value={project} onChange={(e) => filter(e.target.value)}>
            <option value="">Todos os projetos</option>
            {projects.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="chat-search-count" role="status">
        {query.trim() || project
          ? `${found.length} ${found.length === 1 ? 'resultado' : 'resultados'}`
          : 'Conversas desta aba'}
      </p>
      <div className="chat-search-list">
        {found.map((t) => (
          <button key={t.id} type="button" className="chat-menu-row" onClick={() => open(t.id)}>
            <ChatIcon name="talk" />
            <span>{t.title}</span>
            {t.project && <small>{t.project}</small>}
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
