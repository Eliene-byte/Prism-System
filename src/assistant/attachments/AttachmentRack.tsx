import { ChatIcon } from '../interface/ChatIcon';
import type { DraftFile } from './useDraftFiles';

export function AttachmentRack({
  files,
  review,
  remove,
}: {
  files: DraftFile[];
  review: (id: string) => void;
  remove: (id: string) => void;
}) {
  if (!files.length) return null;
  return (
    <div className="attachment-draft" role="group" aria-label="Arquivos desta mensagem">
      <ul>
        {files.map((f) => (
          <li key={f.id}>
            <div className="attach-card" data-error={f.status === 'error' || undefined}>
              <button
                type="button"
                disabled={f.status === 'reading' || f.status === 'error'}
                aria-haspopup="dialog"
                onClick={() => review(f.id)}
              >
                <b
                  className="attach-symbol"
                  data-kind={
                    /\.(csv|tsv|xlsx)$/i.test(f.name)
                      ? 'table'
                      : /\.pdf$/i.test(f.name)
                        ? 'pdf'
                        : 'text'
                  }
                >
                  <ChatIcon name="file" size={20} />
                </b>
                <span className="attach-label">
                  <span className="sr-only">Revisar trecho: </span>
                  <strong>{f.name}</strong>
                  <small>
                    {f.status === 'reading'
                      ? 'Lendo…'
                      : f.status === 'review'
                        ? 'Escolher trecho'
                        : f.status === 'error'
                          ? 'Não anexado'
                          : `Texto · ${f.text.length.toLocaleString('pt-BR')} caracteres`}
                  </small>
                </span>
              </button>
              <button
                type="button"
                className="attach-remove"
                aria-label={`Remover arquivo: ${f.name}`}
                title="Remover arquivo"
                onClick={() => remove(f.id)}
              >
                <ChatIcon name="close" size={16} />
              </button>
            </div>
            {f.error && (
              <small className="attach-error" role="alert">
                {f.error}
              </small>
            )}
          </li>
        ))}
      </ul>
      <small role="status">
        {files.some((f) => f.status === 'error')
          ? 'Remova o arquivo que não pôde ser lido para enviar.'
          : files.some((f) => f.status === 'reading')
            ? 'Lendo arquivos no aparelho…'
            : files.some((f) => f.status === 'review')
              ? 'Escolha o trecho nos cartões indicados antes de enviar.'
              : 'Pronto para enviar. Dos arquivos, só o texto selecionado vai à IA. Toque para revisar.'}
      </small>
    </div>
  );
}
