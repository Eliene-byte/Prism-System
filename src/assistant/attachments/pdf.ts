import { getDocument, PDFWorker } from 'pdfjs-dist';
import WorkerURL from 'pdfjs-dist/build/pdf.worker.min.mjs?worker&url';
import { sectionsOf, type LocalDocument, type Section } from './document';

// The caller owns a real worker, so a timeout can stop parsing, even while a
// page is busy. Only text content is requested: no canvas, scripts, annotations,
// password collection, attachments, remote fonts/CMaps or OCR.
export async function readPdf(bytes: Uint8Array, signal: AbortSignal): Promise<LocalDocument> {
  signal.throwIfAborted();
  const port = new Worker(WorkerURL, { type: 'module', name: 'Prisma · texto do PDF' });
  let worker: PDFWorker | undefined, task: ReturnType<typeof getDocument> | undefined;
  let refuse!: (e: Error) => void;
  const interrupted = new Promise<never>((_, reject) => {
    refuse = reject;
  });
  const abort = () => refuse(new DOMException('Leitura cancelada.', 'AbortError'));
  const failed = () => refuse(Error('O leitor de PDF não está disponível neste navegador.'));
  port.addEventListener('error', failed);
  signal.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(
    () => refuse(Error('A leitura excedeu 15 segundos. Use um PDF menor.')),
    15000,
  );
  try {
    worker = PDFWorker.create({ port });
    task = getDocument({
      data: bytes,
      worker,
      disableWorkerRendering: true,
      useWorkerFetch: false,
      disableFontFace: true,
      useSystemFonts: false,
      useWasm: false,
      enableXfa: false,
      verbosity: 0,
    });
    return await Promise.race([extract(task, signal), interrupted]);
  } catch (e) {
    if (e instanceof Error && e.name === 'PasswordException')
      throw Error('Este PDF exige senha. Use uma cópia autorizada que não esteja protegida.');
    if (e instanceof Error && ['InvalidPDFException', 'UnknownErrorException'].includes(e.name))
      throw Error('Não foi possível extrair o texto deste PDF.');
    throw e;
  } finally {
    // Let the transport release a normally parsed document before closing its
    // port; a broken or busy worker must never block cancellation/timeout.
    if (task) await Promise.race([task.destroy(), interrupted]).catch(() => {});
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
    port.removeEventListener('error', failed);
    worker?.destroy();
    port.terminate();
  }
}
async function extract(
  task: ReturnType<typeof getDocument>,
  signal: AbortSignal,
): Promise<LocalDocument> {
  const doc = await task.promise,
    pages = Math.min(doc.numPages, 30),
    sections: Section[] = [];
  let room = 60_000,
    scanned = 0;
  for (let i = 1; i <= pages && room > 0; i++) {
    signal.throwIfAborted();
    const page = await doc.getPage(i);
    const reader = page.streamTextContent().getReader();
    let text = '';
    try {
      while (room > 0) {
        const { value, done } = await reader.read();
        if (done) break;
        for (const item of value.items) {
          if (typeof item.str !== 'string') continue;
          const part = (item.str + (item.hasEOL ? '\n' : ' ')).slice(0, room);
          text += part;
          room -= part.length;
          if (!room) break;
        }
      }
    } finally {
      if (!room) void reader.cancel().catch(() => {});
      reader.releaseLock();
      page.cleanup();
    }
    sections.push(...sectionsOf(text, `Página ${i}`));
    scanned++;
  }
  if (!sections.length)
    throw Error(
      'Não foi encontrado texto selecionável nas páginas lidas. PDFs digitalizados precisam de OCR, que não é feito aqui.',
    );
  return {
    kind: 'text',
    sections,
    info: `Prévia de ${scanned} de ${doc.numPages} páginas. Até 30 páginas e 60.000 caracteres; não inclui imagens nem OCR.${room === 0 ? ' O limite de texto foi atingido.' : ''}`,
  };
}
