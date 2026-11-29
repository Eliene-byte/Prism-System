import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/Marks';

// Browsers can offer network voices as the system default. Never fall back to
// one of those for a student's text. No playback until a deliberate click.
export function LocalVoice({ text }: { text: string }) {
  const synth = window.speechSynthesis;
  const [voice, setVoice] = useState<SpeechSynthesisVoice>(),
    [state, setState] = useState<'idle' | 'speaking' | 'paused' | 'error'>('idle');
  const epoch = useRef(0),
    active = useRef(false),
    current = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => {
    if (!synth || !('SpeechSynthesisUtterance' in window)) return;
    const load = () =>
      setVoice(synth.getVoices().find((v) => v.localService && /^pt(?:-|$)/i.test(v.lang)));
    load();
    synth.addEventListener('voiceschanged', load);
    return () => {
      synth.removeEventListener('voiceschanged', load);
    };
  }, [synth]);
  function stop() {
    epoch.current++;
    if (active.current) {
      active.current = false;
      synth.cancel();
    }
    current.current = null;
  }
  useEffect(() => {
    setState('idle');
    const leave = () => {
      stop();
      setState('idle');
    };
    const hide = () => {
      if (document.hidden) leave();
    };
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('pagehide', leave);
      document.removeEventListener('visibilitychange', hide);
      stop();
    };
  }, [text, synth]);
  function start() {
    if (!voice || !synth || !text.trim()) return;
    if (state === 'paused') {
      synth.resume();
      setState('speaking');
      return;
    }
    if (state === 'speaking') {
      synth.pause();
      setState('paused');
      return;
    }
    const chunks: string[] = [];
    for (const word of text.match(/\S{1,180}/gu) ?? []) {
      if (chunks.length && chunks[chunks.length - 1].length + word.length < 190)
        chunks[chunks.length - 1] += ' ' + word;
      else chunks.push(word);
    }
    const ticket = ++epoch.current;
    let i = 0;
    const advance = () => {
      if (epoch.current !== ticket) return;
      if (i === chunks.length) {
        active.current = false;
        current.current = null;
        setState('idle');
        return;
      }
      const installed = synth
        .getVoices()
        .find((v) => v.localService && v.voiceURI === voice.voiceURI && v.lang === voice.lang);
      if (!installed) {
        stop();
        setState('error');
        return;
      }
      const u = new SpeechSynthesisUtterance(chunks[i++]);
      current.current = u;
      u.voice = installed;
      u.lang = voice.lang;
      u.onend = advance;
      u.onerror = () => {
        if (ticket === epoch.current) {
          stop();
          setState('error');
        }
      };
      try {
        synth.speak(u);
      } catch {
        stop();
        setState('error');
      }
    };
    active.current = true;
    setState('speaking');
    advance();
  }
  if (!voice)
    return <small className="output-voice-note">Sem voz local em português neste navegador.</small>;
  return (
    <>
      <button type="button" onClick={start}>
        <Icon name={state === 'speaking' ? 'pause' : 'voice'} size={16} />
        {state === 'speaking'
          ? 'Pausar leitura'
          : state === 'paused'
            ? 'Retomar leitura'
            : 'Ouvir no aparelho'}
      </button>
      {(state === 'speaking' || state === 'paused') && (
        <button
          type="button"
          onClick={() => {
            stop();
            setState('idle');
          }}
        >
          Parar leitura
        </button>
      )}
      {state === 'error' && <span role="status">A voz local não pôde ler esta parte.</span>}
    </>
  );
}
