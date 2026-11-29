import { useMemo, useState, type ReactNode } from 'react';
import { Icon } from '../../components/Marks';
import { contentFiles, type ContentFile } from './content';
import { downloadText } from './download';
import './delivery.css';

// One source of truth: all views and downloads are derived from the accepted
// reply, including after a reload. No generated HTML, href or filename is mounted.
export function ContentDelivery({
  text,
  ask,
  children,
  downloadsOnly = false,
}: {
  text: string;
  ask: string;
  children?: ReactNode;
  downloadsOnly?: boolean;
}) {
  const { files, standalone } = useMemo(() => contentFiles(text, ask), [text, ask]);
  const [notice, setNotice] = useState('');
  const options = standalone ? files : [...files, { name: 'resposta-completa.txt', text }];
  const single = standalone ? files[0] : undefined;
  async function copy(file: ContentFile) {
    try {
      await navigator.clipboard.writeText(file.text);
      setNotice('Conteúdo do arquivo copiado.');
    } catch {
      setNotice('Selecione o conteúdo do arquivo para copiar.');
    }
  }
  function save(file: ContentFile) {
    try {
      downloadText(file.text, file.name);
      setNotice(`Download de ${file.name} preparado.`);
    } catch {
      setNotice('Não foi possível baixar. Use Copiar resposta ou selecione o conteúdo.');
    }
  }
  return (
    <>
      {!downloadsOnly && !single && children}
      <div className="content-delivery">
        <div className="delivery-heading">
          <Icon name="file" size={20} />
          <span>
            <small>Conteúdo da resposta</small>
            <b>{single?.name || (files.length ? 'Arquivos e texto' : 'Texto para baixar')}</b>
          </span>
        </div>
        <div className="delivery-downloads">
          {options.map((file) => (
            <button type="button" key={file.name} onClick={() => save(file)}>
              <Icon name="download" size={15} /> Baixar {file.name}
            </button>
          ))}
          {single && (
            <button type="button" aria-label="Copiar arquivo" onClick={() => void copy(single)}>
              <Icon name="copy" size={15} /> Copiar
            </button>
          )}
        </div>
        {!downloadsOnly && single && (
          <pre tabIndex={0} role="region" aria-label="Conteúdo do arquivo">
            <code>{single.text}</code>
          </pre>
        )}
        {files.length > 0 && (
          <small className="delivery-hint">
            Código e dados não são executados aqui. Revise o arquivo antes de abri-lo.
          </small>
        )}
        <small role="status">{notice}</small>
      </div>
    </>
  );
}
