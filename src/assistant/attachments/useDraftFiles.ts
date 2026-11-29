import { useEffect, useRef, useState } from 'react';
import { localName, maxFiles, type Attachment } from './document';

export type DraftFile = Attachment & {
  id: string;
  status: 'reading' | 'review' | 'ready' | 'error';
  error?: string;
};
export function useDraftFiles() {
  const [files, render] = useState<DraftFile[]>([]);
  const current = useRef(files),
    jobs = useRef(new Map<string, AbortController>());
  function update(next: DraftFile[]) {
    current.current = next;
    render(next);
  }
  function replace(id: string, value: Partial<DraftFile>) {
    update(current.current.map((f) => (f.id === id ? { ...f, ...value } : f)));
  }
  function clear() {
    jobs.current.forEach((ac) => ac.abort());
    jobs.current.clear();
    update([]);
  }
  useEffect(() => {
    const active = jobs.current;
    return () => {
      active.forEach((ac) => ac.abort());
      active.clear();
    };
  }, []);
  function remove(id: string) {
    jobs.current.get(id)?.abort();
    jobs.current.delete(id);
    update(current.current.filter((f) => f.id !== id));
  }
  function apply(a: Attachment, id?: string) {
    if (id) replace(id, { ...a, status: 'ready' });
    else if (current.current.length < maxFiles)
      update([...current.current, { ...a, id: crypto.randomUUID(), status: 'ready' }]);
  }
  function add(batch: File[]) {
    if (batch.length + current.current.length > maxFiles)
      return `Use até ${maxFiles} arquivos por mensagem. Nenhum arquivo desta seleção foi adicionado.`;
    for (const file of batch) {
      const id = crypto.randomUUID(),
        name = localName(file.name),
        ac = new AbortController();
      jobs.current.set(id, ac);
      update([...current.current, { id, name, text: '', status: 'reading' }]);
      void (async () => {
        try {
          const { readLocalFile } = await import('./openFile');
          const doc = await readLocalFile(file, ac.signal);
          if (ac.signal.aborted) return;
          // Small plain text can be attached in one gesture. For pages, long
          // texts and spreadsheets, the user chooses the relevant projection.
          const whole =
            /\.(txt|md)$/i.test(name) && doc.kind === 'text' && doc.sections.length === 1;
          replace(id, {
            doc,
            text: doc.kind === 'text' ? doc.sections[0].text : '',
            status: whole ? 'ready' : 'review',
          });
        } catch (e) {
          if (!ac.signal.aborted)
            replace(id, {
              status: 'error',
              error: e instanceof Error ? e.message : 'Não foi possível ler este arquivo.',
            });
        } finally {
          jobs.current.delete(id);
        }
      })();
    }
    return '';
  }
  return { files, add, apply, clear, remove, blocked: files.some((f) => f.status !== 'ready') };
}
