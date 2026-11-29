import type { View } from './generative/schema';
import { ViewCard } from './generative/ViewCard';
import type { ToolProgress } from './generative/stream';
import { aiModes } from './aiMode';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PrismMark } from '../components/Marks';
import { ChatIcon } from './interface/ChatIcon';
import type { Thread } from './chat';
import { MemoryShelf } from './memory/MemoryShelf';
import { topics } from './study';
import { ArtifactTile } from './ArtifactTile';
import { StudyLinks } from './StudyControls';
import { motionQuery } from './ReplyText';
import { approaches } from './inquiry';
import { WaitingSignal } from './WaitingSignal';
import type { ChatTurn } from './turn';
import { isLeaf, type Leaf } from './output/folio';
import { OutputBody } from './output/OutputBody';
import { SourceNotes } from './SourceNotes';
import type { Readings } from './research';

const PendingShape = lazy(() => import('./generative/PendingShape'));

function CopyReply({ text, readings }: { text: string; readings?: Readings }) {
  const [notice, setNotice] = useState('');
  async function copy() {
    try {
      const links = readings?.sources.map(
        (source, i) => `[${i + 1}] ${source.title}: ${source.url}`,
      );
      await navigator.clipboard.writeText(
        links?.length ? [text, 'Fontes:', ...links].join('\n') : text,
      );
      setNotice('Resposta copiada.');
    } catch {
      setNotice('Selecione o texto para copiar a resposta.');
    }
  }
  return (
    <>
      <button
        type="button"
        className="reply-copy"
        aria-label="Copiar resposta"
        title="Copiar resposta"
        onClick={copy}
      >
        <ChatIcon name={notice === 'Resposta copiada.' ? 'check' : 'copy'} />
      </button>
      <span className="reply-copy-feedback" role="status">
        {notice}
      </span>
    </>
  );
}

export function Transcript({
  thread,
  pending,
  shape,
  busy,
  arrival,
  liveMiniapp,
  pupil,
  openPiece,
  read,
  prepare,
}: {
  thread?: Thread;
  pending: string;
  shape?: ToolProgress;
  busy: string;
  arrival: string | null;
  liveMiniapp?: View;
  pupil: boolean;
  read: (t: ChatTurn) => void;
  prepare?: (t: Leaf) => void;
  openPiece: (i: number) => void;
}) {
  const transcript = useRef<HTMLElement>(null),
    current = useRef<HTMLElement>(null),
    waiting = useRef<HTMLDivElement>(null),
    follow = useRef(true);
  const prev = useRef<{ id?: string; pending: boolean } | null>(null);
  const [unseen, setUnseen] = useState(false);
  const count = thread?.turns.length ?? 0,
    folded = thread?.memory?.folded ?? 0,
    id = thread?.id,
    isPending = !!busy;
  function showReply(smooth: boolean, focus: boolean) {
    const reply = current.current;
    if (!reply) return;
    if (focus) reply.focus({ preventScroll: true });
    reply.scrollIntoView({
      block: 'start',
      behavior: smooth && window.matchMedia(motionQuery).matches ? 'smooth' : 'instant',
    });
  }
  useEffect(() => {
    // Normally only the transcript scrolls; in short landscape viewports its
    // parent scrolls instead. Don't pull a reader away from an earlier turn.
    const section = transcript.current!,
      body = section.parentElement!;
    const scroll = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || (el !== section && el !== body)) return;
      follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < 64;
      if (follow.current) setUnseen(false);
    };
    body.addEventListener('scroll', scroll, true);
    return () => body.removeEventListener('scroll', scroll, true);
  }, []);
  useLayoutEffect(() => {
    const old = prev.current;
    prev.current = { id, pending: isPending };
    if (isPending) {
      if (!old?.pending) {
        setUnseen(false);
        follow.current = true;
        waiting.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    } else if (old?.pending && arrival === `${id}:${folded + count - 1}`) {
      if (follow.current) {
        const focus = document.activeElement;
        showReply(
          true,
          !document.querySelector('dialog[open]') &&
            (focus === document.body ||
              focus === transcript.current ||
              !focus ||
              !focus.isConnected),
        );
      } else setUnseen(true);
    } else if (!old || id !== old.id) {
      setUnseen(false);
      follow.current = true;
      showReply(false, false);
    }
  }, [id, count, folded, isPending, arrival]);
  return (
    <>
      <h1 className="sr-only">Conversa atual</h1>
      <section
        className="chat-transcript"
        aria-label="Mensagens da conversa"
        tabIndex={0}
        ref={transcript}
      >
        <div className="chat-measure">
          {thread?.memory && <MemoryShelf key={thread.id} memory={thread.memory} read={read} />}
          {/* Keep the outgoing bubble in place as its pending row becomes a reply. */}
          {Array.from({ length: count + Number(isPending) }, (_, i) => {
            const t = thread?.turns[i],
              token = `${id}:${folded + i}`,
              fresh = arrival === token && !isPending;
            return (
              <section
                className="chat-exchange"
                aria-label={'Troca ' + (folded + i + 1)}
                key={folded + i}
              >
                <div className={'chat-user' + (t ? '' : ' is-outgoing')}>
                  <span className="sr-only">Você</span>
                  <p>{t ? t.ask : pending}</p>
                </div>
                {t ? (
                  <article
                    className={'chat-reply' + (fresh ? ' is-arriving' : '')}
                    tabIndex={-1}
                    ref={i === count - 1 ? current : undefined}
                  >
                    <h2 className="reply-signature">
                      <span className="reply-mark">
                        <PrismMark />
                      </span>{' '}
                      Assistente Prisma
                    </h2>
                    {t.kind === 'artefato' ? (
                      <ArtifactTile art={t.artifact} open={() => openPiece(i)} />
                    ) : (
                      <OutputBody key={token} turn={t} fresh={fresh} past={i < count - 1} />
                    )}
                    {t.kind !== 'artefato' && t.view && (
                      <ViewCard
                        key={token}
                        view={t.view}
                        autoStart={fresh && t.view === liveMiniapp}
                      />
                    )}
                    <div className="reply-tools">
                      {t.kind !== 'artefato' && (
                        <CopyReply key={token} text={t.reply} readings={t.readings} />
                      )}
                      {t.kind !== 'artefato' && (
                        <button
                          type="button"
                          className="output-action room-read"
                          aria-label="Abrir leitor"
                          title="Abrir leitor"
                          disabled={isPending}
                          onClick={() => read(t)}
                        >
                          <ChatIcon name="book" size={18} /> <span>Abrir leitor</span>
                        </button>
                      )}
                      {prepare && i === count - 1 && !isPending && isLeaf(t) && (
                        <button
                          type="button"
                          className="output-action continue"
                          onClick={() => prepare(t)}
                        >
                          Preparar próxima parte <ChatIcon name="arrow" size={15} />
                        </button>
                      )}
                      <small className="reply-source">
                        {t.kind !== 'artefato' && t.readings
                          ? 'Síntese com fontes · '
                          : t.kind !== 'artefato' && t.approach
                            ? `${approaches[t.approach][0]} · `
                            : ''}
                        {t.fromFile && 'Trecho de arquivo · '}IA · {aiModes[t.aiMode].label}
                      </small>
                    </div>
                    {t.kind !== 'artefato' && t.readings && <SourceNotes pack={t.readings} />}
                    {i === count - 1 &&
                      !isPending &&
                      t.kind !== 'artefato' &&
                      t.kind !== 'livre' && (
                        <StudyLinks
                          topic={topics.find((s) => s.id === t.topic)!}
                          level={t.level}
                          pupil={pupil}
                        />
                      )}
                  </article>
                ) : (
                  <>
                    <WaitingSignal anchor={waiting} message={busy} />
                    {shape && (
                      <Suspense fallback={null}>
                        <PendingShape shape={shape} />
                      </Suspense>
                    )}
                  </>
                )}
              </section>
            );
          })}
        </div>
        {unseen && (
          <button
            type="button"
            className="chat-jump"
            onClick={() => {
              follow.current = true;
              setUnseen(false);
              showReply(true, true);
            }}
          >
            <ChatIcon name="down" size={16} />
            Ir à nova resposta
          </button>
        )}
      </section>
    </>
  );
}
