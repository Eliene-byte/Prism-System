import type { LocalDocument } from './document';
import ValuesWorker from './values.worker?worker';
export async function readLocalFile(file: File, signal: AbortSignal): Promise<LocalDocument> {
  const ext = file.name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  if (!ext || !['txt', 'md', 'pdf', 'docx', 'csv', 'tsv', 'xlsx'].includes(ext))
    throw Error('Formato não aceito. Escolha PDF, DOCX, TXT, MD, CSV, TSV ou XLSX.');
  const office = ext === 'xlsx' || ext === 'docx';
  const cap = ext === 'pdf' ? 8 * 1024 * 1024 : office ? 2 * 1024 * 1024 : 512 * 1024;
  if (!file.size || file.size > cap)
    throw Error(
      `O arquivo está vazio ou ultrapassa ${ext === 'pdf' ? '8 MiB' : office ? '2 MiB' : '512 KiB'}.`,
    );
  signal.throwIfAborted();
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  if (ext === 'pdf') {
    if (!new TextDecoder().decode(bytes.subarray(0, 1024)).includes('%PDF-'))
      throw Error('Este arquivo não parece ser um PDF.');
    const { readPdf } = await import('./pdf');
    signal.throwIfAborted();
    return readPdf(bytes, signal);
  }
  const worker = new ValuesWorker({ name: 'Prisma · leitor de tabelas e texto' });
  let abort: () => void = () => {},
    timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<LocalDocument>((resolve, reject) => {
      abort = () => reject(new DOMException('Leitura cancelada.', 'AbortError'));
      signal.addEventListener('abort', abort, { once: true });
      timer = setTimeout(
        () => reject(Error('A leitura demorou demais. Divida o arquivo e tente novamente.')),
        10000,
      );
      worker.onerror = () => reject(Error('Não foi possível carregar o leitor neste navegador.'));
      worker.onmessage = ({ data }: { data: { doc: LocalDocument } | { error: string } }) =>
        'doc' in data ? resolve(data.doc) : reject(Error(data.error));
      worker.postMessage({ ext, bytes }, [bytes.buffer]);
    });
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
    worker.terminate();
  }
}
