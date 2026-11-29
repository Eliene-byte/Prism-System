import {
  useLayoutEffect,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import ChatDialog from './ChatDialog';
import { ChatIcon, type ChatGlyph } from './ChatIcon';

export type ToolPage =
  | 'ditado'
  | 'arquivo'
  | 'contexto'
  | 'saida'
  | 'ideias'
  | 'estudo'
  | 'sugestoes'
  | 'amostra'
  | 'ficha';
// Native modal focus/Escape/light dismiss, but visually attached to the +.
// In a conversation it opens upwards; in a new chat it uses the roomier side.
function useDock(anchor: RefObject<HTMLButtonElement | null>) {
  const [position, place] = useState<CSSProperties>();
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    function layout() {
      if (!anchor.current) return;
      const r = anchor.current.getBoundingClientRect(),
        top = (viewport?.offsetTop ?? 0) + 8,
        end = top + (viewport?.height ?? innerHeight) - 16,
        start = (viewport?.offsetLeft ?? 0) + 8,
        availableWidth = Math.max(
          0,
          (viewport?.width ?? document.documentElement.clientWidth) - 16,
        ),
        width = Math.min(292, availableWidth),
        left = Math.max(start, Math.min(r.left - 4, start + availableWidth - width)),
        above = r.top - top - 6,
        below = end - r.bottom - 6;
      place(
        Math.max(above, below) < 210
          ? { width, left, top, maxHeight: end - top }
          : below >= above
            ? { width, left, top: r.bottom + 6, maxHeight: below }
            : { width, left, bottom: innerHeight - r.top + 6, maxHeight: above },
      );
    }
    layout();
    window.addEventListener('resize', layout);
    viewport?.addEventListener('resize', layout);
    viewport?.addEventListener('scroll', layout);
    return () => {
      window.removeEventListener('resize', layout);
      viewport?.removeEventListener('resize', layout);
      viewport?.removeEventListener('scroll', layout);
    };
  }, [anchor]);
  return position;
}
function Row({
  icon,
  children,
  action,
  hint,
  disabled,
  pressed,
  detail,
}: {
  icon: ChatGlyph;
  children: ReactNode;
  action: () => void;
  hint?: string;
  disabled?: boolean;
  pressed?: boolean;
  detail?: string;
}) {
  return (
    <button
      type="button"
      className="chat-menu-row"
      onClick={action}
      title={hint}
      disabled={disabled}
      aria-pressed={pressed}
    >
      <ChatIcon name={icon} />
      <span>{children}</span>
      {detail && <small>{detail}</small>}
    </button>
  );
}
export function ChatTools({
  anchor,
  open,
  close,
  toggleWeb,
  pickFiles,
  full,
  mode,
  web,
  sources,
  file,
  study,
}: {
  anchor: RefObject<HTMLButtonElement | null>;
  open: (p: ToolPage) => void;
  close: () => void;
  toggleWeb: () => void;
  pickFiles: () => void;
  full: boolean;
  mode: 'direct' | 'content' | 'page';
  web: boolean;
  sources: number;
  file: boolean;
  study: boolean;
}) {
  const style = useDock(anchor),
    paused = file || mode !== 'direct',
    webState = file
      ? 'pausada com trecho de arquivo'
      : mode === 'page'
        ? 'pausada no caderno'
        : mode === 'content'
          ? 'pausada para gerar conteúdo'
          : web
            ? 'automática'
            : 'desligada';
  return (
    <ChatDialog
      title="Ferramentas da mensagem"
      className="chat-flyout"
      style={style}
      onDismiss={close}
    >
      <Row
        icon="attach"
        action={pickFiles}
        disabled={full}
        detail="Até 3"
        hint="PDF, DOCX, TXT, MD, CSV, TSV ou XLSX"
      >
        Adicionar arquivos
      </Row>
      <Row icon="grid" action={() => open('arquivo')} disabled={full}>
        Analisar um arquivo
      </Row>
      <Row
        icon="context"
        action={() => open('contexto')}
        detail={sources ? `${sources} ${sources === 1 ? 'fonte' : 'fontes'}` : undefined}
      >
        Contexto da mensagem
      </Row>
      {study && (
        <Row icon="compass" action={() => open('estudo')}>
          Ajustar estudo
        </Row>
      )}
      <Row
        icon="globe"
        action={toggleWeb}
        disabled={paused}
        pressed={!paused && web}
        hint={`Pesquisa na web: ${webState}`}
        detail={paused ? 'Pausada' : web ? 'Automática' : 'Desligada'}
      >
        Pesquisa na web
      </Row>
      <Row
        icon="file"
        action={() => open('saida')}
        detail={mode === 'content' ? 'Arquivo' : mode === 'page' ? 'Caderno' : 'Direta'}
      >
        Saída da mensagem
      </Row>
      <hr />
      <Row icon="grid" action={() => open('ideias')}>
        Ideias com miniapps
      </Row>
      <Row icon="lamp" action={() => open('sugestoes')}>
        Sugestões de perguntas
      </Row>
      <Row icon="play" action={() => open('amostra')}>
        Ver exemplo de resposta
      </Row>
      <Row icon="mic" action={() => open('ditado')}>
        Ditar pelo aparelho
      </Row>
      <Row icon="book" action={() => open('ficha')}>
        Estudar sem IA
      </Row>
    </ChatDialog>
  );
}
