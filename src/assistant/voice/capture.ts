export const clipSeconds = 90;
export type Clip = { blob: Blob; seconds: number };

// One permission request per click. getUserMedia cannot be aborted; even a
// stream delivered after navigation/permission cancellation must be released.
export async function capture(
  signal: AbortSignal,
  finish: (clip: Clip) => void,
  fail: (message: string) => void,
) {
  if (
    !window.isSecureContext ||
    !navigator.mediaDevices?.getUserMedia ||
    typeof MediaRecorder === 'undefined'
  )
    throw Error(
      'Este navegador não oferece gravação. Abra o Prisma em HTTPS ou use o ditado do teclado.',
    );
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1 },
    video: false,
  });
  const tracks = stream.getTracks();
  let recorder: MediaRecorder | undefined, timer: ReturnType<typeof setTimeout> | undefined;
  const parts: Blob[] = [];
  let bytes = 0;
  function stop() {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    for (const t of tracks) if (t.readyState !== 'ended') t.stop();
  }
  function release() {
    clearTimeout(timer);
    signal.removeEventListener('abort', release);
    for (const t of tracks) t.removeEventListener('ended', stop);
    if (recorder) recorder.onstop = recorder.ondataavailable = recorder.onerror = null;
    stop();
    parts.length = 0;
  }
  try {
    signal.throwIfAborted();
    const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) =>
      MediaRecorder.isTypeSupported?.(t),
    );
    recorder = new MediaRecorder(stream, {
      ...(mimeType && { mimeType }),
      audioBitsPerSecond: 48000,
    });
    const since = performance.now(),
      type = recorder.mimeType;
    recorder.ondataavailable = ({ data }) => {
      bytes += data.size;
      if (bytes > 2 * 1024 * 1024) {
        release();
        fail('O áudio excedeu 2 MiB. Grave um trecho menor.');
      } else if (data.size) parts.push(data);
    };
    recorder.onerror = () => {
      release();
      fail('A gravação foi interrompida. Tente gravar outra vez.');
    };
    recorder.onstop = () => {
      const blob = new Blob(parts, { type: type || parts[0]?.type });
      release();
      if (blob.size)
        finish({ blob, seconds: Math.min(clipSeconds, (performance.now() - since) / 1000) });
      else fail('Nenhum áudio foi gravado. Confira o microfone e tente novamente.');
    };
    signal.addEventListener('abort', release, { once: true });
    tracks.forEach((t) => t.addEventListener('ended', stop));
    recorder.start(500);
    timer = setTimeout(stop, clipSeconds * 1000);
    return { stream, stop, since };
  } catch (e) {
    release();
    throw e;
  }
}
