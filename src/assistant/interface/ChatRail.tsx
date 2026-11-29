import { PrismMark } from '../../components/Marks';
import { ChatIcon } from './ChatIcon';

// Compact navigation is an alternative to the full sidebar, not a set of
// inactive lookalikes. The full school navigation stays one keystroke away.
export function ChatRail({
  expand,
  create,
  search,
  ideas,
  workshop,
  organize,
  busy,
}: {
  expand: () => void;
  create: () => void;
  search: () => void;
  ideas: () => void;
  workshop?: () => void;
  organize?: () => void;
  busy: boolean;
}) {
  return (
    <nav className="room-mini-rail" aria-label="Navegação compacta do chat">
      <button
        id="chat-expand"
        type="button"
        title="Mostrar barra lateral"
        aria-label="Mostrar barra lateral"
        aria-expanded="false"
        aria-controls="chat-sidebar"
        onClick={expand}
      >
        <ChatIcon name="sidebar" />
      </button>
      <button
        type="button"
        title="Nova conversa"
        aria-label="Nova conversa"
        disabled={busy}
        onClick={create}
      >
        <ChatIcon name="compose" />
      </button>
      <button
        type="button"
        title="Buscar conversas"
        aria-label="Buscar conversas"
        aria-haspopup="dialog"
        disabled={busy}
        onClick={search}
      >
        <ChatIcon name="search" />
      </button>
      {organize && (
        <button
          type="button"
          title="Organizar conversas"
          aria-label="Organizar conversas"
          aria-haspopup="dialog"
          disabled={busy}
          onClick={organize}
        >
          <ChatIcon name="folders" />
        </button>
      )}
      {workshop ? (
        <button
          type="button"
          title="Criar por mim"
          aria-label="Criar por mim"
          disabled={busy}
          onClick={workshop}
        >
          <ChatIcon name="spark" />
        </button>
      ) : (
        <a
          href="#/prisma-online"
          aria-label="Material Prisma Online"
          title="Material Prisma Online"
        >
          <ChatIcon name="book" />
        </a>
      )}
      <hr aria-hidden="true" />
      <button
        type="button"
        title="Ideias com miniapps"
        aria-label="Ideias com miniapps"
        aria-haspopup="dialog"
        disabled={busy}
        onClick={ideas}
      >
        <ChatIcon name="grid" />
      </button>
      <a
        className="room-home"
        href="#/inicio"
        aria-label="Voltar à mesa de estudos"
        title="Voltar à mesa de estudos"
      >
        <PrismMark />
      </a>
    </nav>
  );
}
