import { useEffect, useRef, useState } from 'react';
import ChatDialog from '../interface/ChatDialog';
import { ChatIcon } from '../interface/ChatIcon';
import {
  acceptFiles,
  excerptLimit,
  localName,
  type Attachment,
  type LocalDocument,
} from './document';
import { readLocalFile } from './openFile';
import { TablePreview } from './TablePreview';
import './attachments.css';

export default function FileWorkbench({
  current,
  apply,
  close,
}: {
  current?: Attachment;
  apply: (a: Attachment) => void;
  close: () => void;
}) {
  const [source, setSource] = useState<LocalDocument | undefined>(current?.doc),
    [name, setName] = useState(current?.name || ''),
    [quote, edit] = useState(current?.text || ''),
    [active, pick] = useState(0),
    [busy, reading] = useState(false),
    [message, say] = useState('');
  const task = useRef<AbortController | null>(null),
    field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => () => task.current?.abort(), []);
  function prepare(s: string) {
    edit(s);
    say('Revise o trecho antes de anexar.');
    field.current?.focus();
  }
  async function load(files: ArrayLike<File>) {
    task.current?.abort();
    const ac = new AbortController();
    task.current = ac;
    setSource(undefined);
    pick(0);
    setName('');
    edit('');
    reading(false);
    say('');
    if (files.length !== 1) {
      say('Escolha um arquivo por vez.');
      return;
    }
    const f = files[0];
    reading(true);
    try {
      const doc = await readLocalFile(f, ac.signal);
      ac.signal.throwIfAborted();
      setSource(doc);
      setName(localName(f.name));
      say('Prévia pronta neste aparelho.');
    } catch (e) {
      if (!ac.signal.aborted)
        say(e instanceof Error ? e.message : 'Não foi possível ler o arquivo.');
    } finally {
      if (!ac.signal.aborted) reading(false);
    }
  }
  const text = quote.trim();
  return (
    <ChatDialog title="Anexar arquivo" className="source-workbench" onDismiss={close}>
      <div className="source-heading">
        <span className="source-kicker">
          <ChatIcon name="lock" size={14} /> Leitura no aparelho
        </span>
        <h2>{name || 'Trabalhar com um arquivo'}</h2>
        <p>
          {name
            ? source
              ? 'Confira a prévia, depois decida o que anexar.'
              : 'Revise o trecho já anexado ou escolha outro arquivo.'
            : 'Leia um documento ou explore uma tabela. Abrir o arquivo não o envia à IA.'}
        </p>
      </div>
      <div
        className="file-pick"
        data-compact={!!name || undefined}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void load(e.dataTransfer.files);
        }}
      >
        <label>
          <ChatIcon name="attach" />
          {name ? 'Trocar arquivo' : 'Escolher arquivo'}
          <input
            type="file"
            accept={acceptFiles}
            onChange={(e) => {
              const list = Array.from(e.target.files || []);
              e.target.value = '';
              if (list.length) void load(list);
            }}
          />
        </label>
        {!name && (
          <small>
            Ou solte um arquivo aqui. PDF até 8 MiB; DOCX e XLSX até 2 MiB; TXT, MD, CSV e TSV até
            512 KiB.
          </small>
        )}
      </div>
      {!source && !name && !busy && (
        <button
          className="source-example"
          type="button"
          onClick={() =>
            void load([
              new File(
                ['Semana;Chuva (mm)\nPrimeira;12,5\nSegunda;38\nTerceira;0\nQuarta;9,5'],
                'chuva-exemplo.csv',
                { type: 'text/csv' },
              ),
            ])
          }
        >
          Experimentar com uma tabela de exemplo
        </button>
      )}
      <p role="status" className={source && !busy ? 'sr-only' : 'source-status'}>
        {busy ? 'Lendo no aparelho…' : message}
      </p>
      {source && (
        <>
          <p>{source.info}</p>
          {source.kind === 'table' ? (
            <>
              {source.sheets.length > 1 && (
                <label>
                  Aba da planilha
                  <select value={active} onChange={(e) => pick(+e.target.value)}>
                    {source.sheets.map((sh, i) => (
                      <option key={i} value={i}>
                        {sh.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <TablePreview
                key={active + ':' + name}
                sheet={source.sheets[active]}
                point={source.format === 'xlsx'}
                select={prepare}
              />
            </>
          ) : (
            <>
              <label>
                Trecho do documento
                <select value={active} onChange={(e) => pick(+e.target.value)}>
                  {source.sections.map((s, i) => (
                    <option key={i} value={i}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <pre
                className="source-text"
                role="region"
                tabIndex={0}
                aria-label="Prévia local do texto"
              >
                {source.sections[active].text}
              </pre>
              <button
                className="source-secondary"
                type="button"
                onClick={() => prepare(source.sections[active].text)}
              >
                Usar trecho visível
              </button>
            </>
          )}
        </>
      )}
      {name && (
        <div className="source-review">
          <label htmlFor="attach-excerpt">Trecho a anexar</label>
          <textarea
            id="attach-excerpt"
            ref={field}
            rows={4}
            value={quote}
            placeholder="Escolha um trecho acima ou escreva um resumo."
            onChange={(e) => edit(e.target.value)}
            aria-describedby="excerpt-help"
          />
          <small>
            {text.length.toLocaleString('pt-BR')} / {excerptLimit.toLocaleString('pt-BR')}{' '}
            caracteres{text.length > excerptLimit ? ' · Encurte o trecho antes de anexar.' : ''}
          </small>
          <p id="excerpt-help">
            Ao enviar a pergunta, a AI Horde recebe este texto revisado, não o arquivo nem o nome
            dele. Remova dados pessoais. A web fica pausada. A resposta pode citar o trecho: fica
            nesta aba, mas não acompanha as próximas mensagens.
          </p>
        </div>
      )}
      {current && <small>Cancelar mantém o anexo anterior.</small>}
      <div className="source-actions">
        <button
          className="source-primary"
          type="button"
          disabled={busy || !name || !text || text.length > excerptLimit}
          onClick={() => apply({ name, text, doc: source })}
        >
          Anexar à próxima mensagem
        </button>
        <button type="button" onClick={close}>
          Cancelar
        </button>
      </div>
    </ChatDialog>
  );
}
