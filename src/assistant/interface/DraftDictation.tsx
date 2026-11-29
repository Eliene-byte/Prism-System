import { useEffect, useRef, useState } from 'react';
import ChatDialog from './ChatDialog';
import { ChatIcon } from './ChatIcon';

// On-device recognition is optional and not yet in all lib.dom versions. Do
// not fall back to network recognition, install a model or request the mic on mount.
type Recognition = {
  processLocally: boolean;
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  abort(): void;
  stop(): void;
  onresult:
    | ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void)
    | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};
type Recognizer = {
  new (): Recognition;
  available?(options: { langs: string[]; processLocally: true }): Promise<string>;
};
function engine() {
  const w = window as Window & {
    SpeechRecognition?: Recognizer;
    webkitSpeechRecognition?: Recognizer;
  };
  return window.isSecureContext ? (w.SpeechRecognition ?? w.webkitSpeechRecognition) : undefined;
}
const unavailable =
  'O ditado local em português não está disponível neste navegador. Você ainda pode usar o ditado do teclado no campo da mensagem.';
export function DraftDictation({
  close,
  insert,
  room,
}: {
  close: () => void;
  insert: (s: string) => void;
  room: number;
}) {
  const [words, write] = useState(''),
    [state, change] = useState<'ready' | 'checking' | 'listening' | 'unavailable'>('ready'),
    [note, say] = useState('');
  const active = useRef<Recognition | null>(null),
    attempt = useRef(0);
  function release() {
    ++attempt.current;
    const r = active.current;
    active.current = null;
    if (r) {
      r.onresult = r.onend = r.onerror = null;
      r.abort();
    }
  }
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) {
        release();
        change('ready');
        say('Ditado interrompido.');
      }
    };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      release();
    };
  }, []);
  async function start() {
    const Engine = engine();
    if (!Engine?.available || active.current || state !== 'ready') return;
    const id = ++attempt.current;
    change('checking');
    say('Verificando o ditado neste aparelho…');
    try {
      const status = await Engine.available({ langs: ['pt-BR'], processLocally: true });
      if (attempt.current !== id) return;
      if (status !== 'available') {
        change('unavailable');
        say(unavailable);
        return;
      }
      const r = new Engine();
      if (!('processLocally' in r)) {
        change('unavailable');
        say(unavailable);
        return;
      }
      r.lang = 'pt-BR';
      r.processLocally = true;
      r.continuous = false;
      r.interimResults = false;
      active.current = r;
      r.onresult = (e) => {
        if (attempt.current !== id) return;
        const value = Array.from(e.results)
          .filter((v) => v.isFinal)
          .map((v) => v[0].transcript)
          .join(' ')
          .trim();
        if (value) write(value);
      };
      r.onend = () => {
        if (attempt.current !== id) return;
        release();
        change('ready');
        say('Ditado encerrado. Confira o texto antes de inseri-lo.');
      };
      r.onerror = () => {
        if (attempt.current !== id) return;
        release();
        change('ready');
        say('Não foi possível usar o microfone. Você pode digitar a mensagem.');
      };
      change('listening');
      say('Ouvindo no aparelho…');
      r.start();
    } catch {
      if (attempt.current === id) {
        release();
        change('ready');
        say('O ditado não pôde ser iniciado. Nenhuma mensagem foi enviada.');
      }
    }
  }
  return (
    <ChatDialog title="Ditado da mensagem" className="chat-dictation" onDismiss={close}>
      <p>
        O microfone só é usado se você iniciar o ditado local. O áudio não acompanha a conversa;
        você confere o texto antes de enviar.
      </p>
      {engine()?.available && state !== 'unavailable' ? (
        <button
          type="button"
          className="dictate-start"
          disabled={state === 'checking'}
          onClick={() => (state === 'listening' ? active.current?.stop() : void start())}
        >
          <ChatIcon name={state === 'listening' ? 'stop' : 'mic'} />
          {state === 'listening' ? 'Parar de ouvir' : 'Iniciar ditado local'}
        </button>
      ) : (
        !note && <p>{unavailable}</p>
      )}
      <p role="status">{note}</p>
      {words && (
        <>
          <label>
            Texto ditado
            <textarea rows={3} value={words} onChange={(e) => write(e.target.value)} />
          </label>
          {words.trim().length > room && (
            <p>O texto não cabe no rascunho. Encurte-o antes de inserir.</p>
          )}
          <button
            className="dictate-start"
            type="button"
            disabled={
              state === 'listening' ||
              state === 'checking' ||
              !words.trim() ||
              words.trim().length > room
            }
            onClick={() => insert(words.trim())}
          >
            Inserir na mensagem
          </button>
        </>
      )}
      <button type="button" className="dictate-close" onClick={close}>
        Voltar à mensagem
      </button>
    </ChatDialog>
  );
}
