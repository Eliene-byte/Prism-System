import { useEffect, useRef } from 'react';

// The display is a rolling envelope of real microphone levels, not a second
// recording. Never connect the microphone to the speakers.
export function LevelWave({ stream }: { stream: MediaStream }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvas.current || !window.AudioContext) return;
    const ctx = canvas.current.getContext('2d');
    if (!ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const color = getComputedStyle(canvas.current).color;
    let audio: AudioContext | undefined, timer: ReturnType<typeof setInterval> | undefined;
    try {
      audio = new AudioContext();
      const meter = audio.createAnalyser(),
        values = new Uint8Array(256),
        bars = Array(72).fill(0) as number[];
      meter.fftSize = values.length;
      audio.createMediaStreamSource(stream).connect(meter);
      if (audio.state === 'suspended') void audio.resume().catch(() => {});
      const draw = () => {
        meter.getByteTimeDomainData(values);
        bars.shift();
        bars.push(values.reduce((max, x) => Math.max(max, Math.abs(x - 128)), 0) / 128);
        ctx.clearRect(0, 0, 288, 40);
        ctx.fillStyle = color;
        bars.forEach((b, i) => {
          const h = reduced.matches ? 2 : Math.min(38, 2 + Math.sqrt(b) * 40);
          ctx.fillRect(4 * i, (40 - h) / 2, 2, h);
        });
      };
      draw();
      timer = setInterval(draw, 85);
    } catch {
      /* Recording still works without a level display. */
    }
    return () => {
      clearInterval(timer);
      if (audio) void audio.close().catch(() => {});
    };
  }, [stream]);
  return <canvas width="288" height="40" ref={canvas} className="clip-wave" aria-hidden="true" />;
}
