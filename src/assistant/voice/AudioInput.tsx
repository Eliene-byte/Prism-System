import { useCallback, useEffect, useRef, useState } from 'react';
import { ChatIcon } from '../interface/ChatIcon';
import { capture, clipSeconds, type Clip } from './capture';
import { LevelWave } from './LevelWave';

type State =
  | { kind: 'idle' | 'permission' | 'failed' }
  | { kind: 'record'; take: Awaited<ReturnType<typeof capture>> }
  | { kind: 'review'; clip: Clip; url: string };
const clock = (n: number) => `${Math.floor(n / 60)}:${String(Math.floor(n) % 60).padStart(2, '0')}`;
export function AudioInput({
  disabled,
  room,
  onActive,
  insert,
  focus,
  dictate,
}: {
  disabled: boolean;
  room: number;
  onActive: (b: boolean) => void;
  insert: (s: string) => void;
  focus: () => void;
  dictate: () => void;
}) {
  const [state, change] = useState<State>({ kind: 'idle' }),
    [note, say] = useState(''),
    [words, write] = useState(''),
    [working, work] = useState(false),
    [seconds, tick] = useState(0);
  const session = useRef<AbortController | null>(null),
    player = useRef<HTMLAudioElement>(null),
    cancelButton = useRef<HTMLButtonElement>(null);
  const active = state.kind !== 'idle';
  const discard = useCallback(() => {
    session.current?.abort();
    session.current = null;
    change({ kind: 'idle' });
    work(false);
    write('');
    tick(0);
    say('');
    onActive(false);
  }, [onActive]);
  useEffect(() => () => session.current?.abort(), []);
  useEffect(() => {
    if (!active) return;
    if (disabled) {
      discard();
      return;
    }
    cancelButton.current?.focus({ preventScroll: true });
    const hidden = () => {
      if (document.hidden) discard();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        discard();
        focus();
      }
    };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', discard);
    window.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', discard);
      window.removeEventListener('keydown', escape);
    };
  }, [active, disabled, discard, focus]);
  useEffect(() => {
    if (state.kind === 'review') {
      const el = player.current;
      return () => {
        el?.pause();
        el?.removeAttribute('src');
        el?.load();
      };
    }
    if (state.kind !== 'record') return;
    const timer = setInterval(
      () => tick(Math.min(clipSeconds, (performance.now() - state.take.since) / 1000)),
      250,
    );
    return () => clearInterval(timer);
  }, [state]);
  async function start() {
    if (session.current || disabled) return;
    const ac = new AbortController();
    session.current = ac;
    onActive(true);
    change({ kind: 'permission' });
    say('Permita o microfone para gravar.');
    const fail = (msg: string) => {
      if (!ac.signal.aborted) {
        change({ kind: 'failed' });
        say(msg);
      }
    };
    try {
      const take = await capture(
        ac.signal,
        (clip) => {
          if (ac.signal.aborted) return;
          const url = URL.createObjectURL(clip.blob);
          ac.signal.addEventListener('abort', () => URL.revokeObjectURL(url), { once: true });
          change({ kind: 'review', clip, url });
          say('Ouça a gravação ou transforme a fala em texto.');
        },
        fail,
      );
      if (!ac.signal.aborted) {
        change({ kind: 'record', take });
        say('Gravando no aparelho.');
      }
    } catch (e) {
      fail(
        e instanceof DOMException
          ? e.name === 'NotAllowedError'
            ? 'O microfone foi bloqueado. Permita o acesso no navegador ou digite sua mensagem.'
            : 'Não foi possível abrir o microfone. Confira se ele está conectado e disponível.'
          : e instanceof Error
            ? e.message
            : 'Não foi possível iniciar a gravação.',
      );
    }
  }
  async function recognize() {
    const ac = session.current;
    if (working || state.kind !== 'review' || !ac) return;
    work(true);
    say('Preparando o português neste aparelho…');
    try {
      const { transcribe } = await import('./transcribe');
      const result = await transcribe(state.clip.blob, ac.signal, () =>
        say('Transcrevendo no aparelho…'),
      );
      if (ac.signal.aborted) return;
      if (result) write(result);
      say(
        result
          ? 'Confira as palavras antes de usar o texto.'
          : 'Não reconheci palavras. Ouça de novo e escreva a transcrição.',
      );
    } catch (e) {
      if (!ac.signal.aborted)
        say(
          e instanceof Error &&
            !(e instanceof DOMException) &&
            !(e instanceof TypeError) &&
            !(e instanceof ReferenceError)
            ? e.message
            : 'Não foi possível transcrever este áudio. Você pode escrever o que disse.',
        );
    } finally {
      if (!ac.signal.aborted) work(false);
    }
  }
  if (!active)
    return (
      <button
        type="button"
        className="room-mic"
        aria-label="Gravar áudio"
        title="Gravar áudio"
        disabled={disabled}
        onClick={() => void start()}
      >
        <ChatIcon name="mic" size={21} />
      </button>
    );
  return (
    <div className="clip-controls" role="group" aria-label="Gravação da mensagem">
      <div className="clip-bar">
        <button
          type="button"
          ref={cancelButton}
          className="clip-circle"
          aria-label="Descartar gravação"
          title="Descartar gravação"
          onClick={() => {
            discard();
            focus();
          }}
        >
          <ChatIcon name="close" />
        </button>
        {state.kind === 'record' ? (
          <>
            <span className="clip-clock">
              <i />
              {clock(seconds)}
            </span>
            <LevelWave stream={state.take.stream} />
            <button
              type="button"
              className="clip-circle confirm"
              aria-label="Concluir gravação"
              title="Concluir gravação"
              onClick={state.take.stop}
            >
              <ChatIcon name="check" />
            </button>
          </>
        ) : state.kind === 'review' ? (
          <>
            <ChatIcon name="voice" />
            <strong>Seu áudio</strong>
            <span className="clip-clock">{clock(state.clip.seconds)}</span>
          </>
        ) : (
          <strong>Microfone</strong>
        )}
      </div>
      <span role="status" className={state.kind === 'record' ? 'sr-only' : 'clip-status'}>
        {note}
      </span>
      {state.kind === 'record' && <small>Até 1 min 30 s · só neste aparelho</small>}
      {state.kind === 'review' && (
        <>
          <audio
            ref={player}
            controls
            preload="metadata"
            src={state.url}
            aria-label="Ouvir gravação"
          />
          <label className="clip-transcript">
            Transcrição
            <textarea
              rows={2}
              value={words}
              disabled={working}
              placeholder="Transcreva no aparelho ou escreva o que disse…"
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <small>
            {words.trim().length > room
              ? 'Encurte a transcrição para caber na mensagem.'
              : 'Só o texto vai para a mensagem. Transcrever baixa o pacote de português (cerca de 34 MiB no primeiro uso).'}
          </small>
          <div className="clip-actions">
            <button type="button" disabled={working} onClick={() => void recognize()}>
              {working ? 'Transcrevendo…' : 'Transcrever áudio'}
            </button>
            <button
              type="button"
              className="clip-use"
              disabled={working || !words.trim() || words.trim().length > room}
              onClick={() => {
                const s = words.trim();
                discard();
                insert(s);
              }}
            >
              Usar texto
            </button>
          </div>
        </>
      )}
      {state.kind === 'failed' && window.top !== window && (
        <a className="clip-alt" href={location.href} target="_blank" rel="noopener noreferrer">
          Abrir o chat em outra aba para permitir o microfone
        </a>
      )}
      {state.kind === 'failed' && (
        <button
          className="clip-alt"
          type="button"
          onClick={() => {
            discard();
            dictate();
          }}
        >
          Usar ditado do aparelho
        </button>
      )}
    </div>
  );
}
