import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Marks';
export const guidance = {
  'boas-vindas':
    'Olá! Vamos brincar de descobrir? Você pode apontar, tocar ou pedir ajuda a quem está com você. Aqui não tem pressa. Vamos experimentar juntos, no seu tempo.',
  parear:
    'Vamos procurar uma figura igual. Olhe a figura grande. Agora procure, entre as outras, a que tem a mesma forma. Você pode apontar, e alguém pode tocar por você.',
  contar:
    'Vamos contar juntos? Toque em cada figura uma vez. Veja quantas ficaram marcadas. Depois escolha o número que conta esse grupo.',
  padrao:
    'Um caminho de figuras! Um pedacinho se repete. Siga as figuras com o dedo. O que vem no lugar vazio? Escolha uma peça para completar o caminho.',
  ritmo:
    'Vamos fazer um eco! Toque em ouvir a sequência. Acompanhe os símbolos que se acendem. Depois, toque nos mesmos símbolos, na mesma ordem. Você pode ouvir de novo quando quiser.',
  tente:
    'Vamos olhar de outro jeito? Volte à pista e experimente outra vez. Pode chamar alguém para pensar com você.',
  conseguiu: 'Você encontrou! Mostre como pensou. Quando quiser, vamos descobrir a próxima rodada.',
};
export type Clip = keyof typeof guidance;
// No autoplay, mic, browser TTS or network provider. The visible prompt works without audio.
export function Voice({ clip, label }: { clip: Clip; label: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false),
    [error, setError] = useState(false);
  useEffect(() => {
    const el = audio.current;
    return () => el?.pause();
  }, [clip]);
  return (
    <div className="voice-box">
      <button
        type="button"
        className="ed-button light"
        aria-pressed={playing}
        onClick={async () => {
          const a = audio.current;
          if (!a) return;
          if (!a.paused) {
            a.pause();
            return;
          }
          setError(false);
          try {
            await a.play();
          } catch {
            setError(true);
          }
        }}
      >
        <Icon name={playing ? 'pause' : 'voice'} />
        {playing ? 'Pausar voz' : label}
      </button>
      <audio
        ref={audio}
        preload="none"
        src={'/vozes/' + clip + '.mp3'}
        onPlay={() => {
          document.querySelectorAll<HTMLAudioElement>('audio.ed-audio').forEach((a) => {
            if (a !== audio.current) a.pause();
          });
          setPlaying(true);
        }}
        className="ed-audio"
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setError(true)}
      />
      {error && <small role="status">Não foi possível tocar a voz. {guidance[clip]}</small>}
    </div>
  );
}
