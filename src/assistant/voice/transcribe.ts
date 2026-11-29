import type { ClientMessage, ServerMessage } from '@lichess-org/vosk-browser/dist/vosk.interfaces';
import workerUrl from '@lichess-org/vosk-browser/dist/vosk.worker.js?url';
import wasmUrl from '@lichess-org/vosk-browser/dist/vosk.wasm?url';
import { clipSeconds } from './capture';

// Only static public assets are fetched. PCM travels by postMessage to a
// disposable same-origin worker. The recognition model, not speech, is cached.
export async function transcribe(blob: Blob, signal: AbortSignal, loaded: () => void) {
  signal.throwIfAborted();
  const rate = 16000;
  const context = new OfflineAudioContext(1, 1, rate);
  const audio = await context.decodeAudioData(await blob.arrayBuffer());
  signal.throwIfAborted();
  if (audio.duration > clipSeconds + 2) throw Error('Gravação longa demais.');
  const pcm = audio.getChannelData(0);
  const worker = new Worker(workerUrl, { type: 'module', name: 'Prisma · transcrição local' });
  const post = (msg: ClientMessage, transfer: Transferable[] = []) =>
    worker.postMessage(msg, transfer);
  const id = 'clipe';
  let abort = () => {},
    timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      abort = () => reject(new DOMException('Transcrição cancelada.', 'AbortError'));
      const failed = () =>
        reject(
          Error(
            'O pacote de voz não pôde ser usado. Confira a conexão, tente novamente ou escreva o que disse.',
          ),
        );
      signal.addEventListener('abort', abort, { once: true });
      timer = setTimeout(
        () => reject(Error('A transcrição demorou demais. Tente um trecho mais curto.')),
        120000,
      );
      worker.onerror = failed;
      const phrases: string[] = [];
      let next = 0,
        flushing = false;
      function feed() {
        if (next >= pcm.length) {
          flushing = true;
          post({ action: 'retrieveFinalResult', recognizerId: id });
        } else {
          const data = pcm.subarray(next, next + rate).map((s) => s * 32768);
          next += data.length;
          post({ action: 'audioChunk', recognizerId: id, sampleRate: rate, data }, [data.buffer]);
        }
      }
      worker.onmessage = ({ data }: MessageEvent<ServerMessage | undefined>) => {
        if (!data) return; // acknowledgement when creating the recognizer
        if (data.event === 'error' || (data.event === 'load' && !data.result)) return failed();
        if (data.event === 'load') {
          loaded();
          post({ action: 'create', recognizerId: id, sampleRate: rate });
          feed();
        } else if (data.recognizerId === id) {
          if (data.event === 'result' && data.result.text.trim())
            phrases.push(data.result.text.trim());
          if (flushing) resolve(phrases.join(' '));
          else feed();
        }
      };
      post({ action: 'set', key: 'logLevel', value: -2 });
      post({
        action: 'load',
        wasmUrl: new URL(wasmUrl, location.href).href,
        modelUrl: '/fala/vosk-model-small-pt-0.3.tar.gz',
      });
    });
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
    worker.terminate();
  }
}
