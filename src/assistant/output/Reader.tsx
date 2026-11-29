import { useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Dialog from '../../components/Dialog';
import { Icon } from '../../components/Marks';
import { SourceNotes } from '../SourceNotes';
import { Document, parseDocument } from './Document';
import { ContentDelivery } from './ContentDelivery';
import { LocalVoice } from './LocalVoice';
import { downloadMarkdown, type ReadingCopy } from './library';
import './reader.css';

export default function Reader({
  copy,
  close,
  sample = false,
}: {
  copy: ReadingCopy;
  close: () => void;
  sample?: boolean;
}) {
  const [index, select] = useState(copy.index),
    [literal, raw] = useState(copy.pages[copy.index].asContent === true),
    [notice, status] = useState('');
  const title = useRef<HTMLHeadingElement>(null),
    prefix = useId() + '-heading-';
  const t = copy.pages[index],
    number = t.folio?.part;
  const doc = useMemo(() => parseDocument(t.reply), [t.reply]);
  const first = doc.tree?.children[0],
    lead = first && doc.headings.get(first);
  const heading = lead?.label || t.folio?.titles.at(-1) || 'Resposta à sua pergunta';
  const words = doc.spoken.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  function change(i: number) {
    raw(false);
    status('');
    select(i);
    requestAnimationFrame(() => title.current?.focus());
  }
  function save(all: boolean) {
    try {
      downloadMarkdown(all ? copy.pages : [t]);
      status('Download do Markdown preparado.');
    } catch {
      status('O download não está disponível. Você ainda pode copiar o texto original.');
    }
  }
  return createPortal(
    <Dialog title="Leitor de respostas" className="worktable output-reader" onDismiss={close}>
      <div className="output-mast">
        <span>
          <Icon name="notes" size={17} />{' '}
          {sample ? 'EDIÇÃO DE EXEMPLO · SEM IA' : 'CADERNO DE LEITURA'}
        </span>
        <b>{number ? `FOLHA ${String(number).padStart(2, '0')}` : 'RESPOSTA'}</b>
      </div>
      <h2 ref={title} tabIndex={-1} id={lead ? prefix + lead.index : undefined}>
        {heading}
      </h2>
      <p className="output-byline">
        {sample ? 'Texto de demonstração' : 'Chat Prisma'} <i>·</i> {words} palavras <i>·</i> cerca
        de {Math.max(1, Math.ceil(words / 200))} min de leitura
      </p>
      {t.folio && (
        <div className="output-pagination" role="group" aria-label="Partes disponíveis">
          <button
            type="button"
            aria-label="Ler parte anterior"
            disabled={!index}
            onClick={() => change(index - 1)}
          >
            <Icon name="back" size={17} />
          </button>
          <label>
            <span>Ir para a parte</span>
            <select
              aria-label="Ir para a parte"
              value={index}
              onChange={(e) => change(Number(e.target.value))}
            >
              {copy.pages.map((p, i) => (
                <option key={i} value={i}>
                  {p.folio!.part} · {p.folio!.titles.at(-1)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            aria-label="Ler parte seguinte"
            disabled={index === copy.pages.length - 1}
            onClick={() => change(index + 1)}
          >
            <Icon name="arrow" size={17} />
          </button>
        </div>
      )}
      {number && copy.pages.length < copy.pages.at(-1)!.folio!.part && (
        <p className="output-gap">
          Partes já resumidas não aparecem como originais nem entram na exportação.
        </p>
      )}
      <div className="output-toolbar">
        <button type="button" aria-pressed={literal} onClick={() => raw(!literal)}>
          {literal ? 'Ver formatado' : 'Ver original'}
        </button>
        <LocalVoice key={index} text={doc.spoken} />
        {doc.headings.size > 1 && !literal && (
          <label>
            Seções{' '}
            <select
              aria-label="Ir para uma seção"
              value=""
              onChange={(e) => document.getElementById(prefix + e.target.value)?.focus()}
            >
              <option value="" disabled>
                Escolher seção…
              </option>
              {[...doc.headings.values()].map((h) => (
                <option key={h.index} value={h.index}>
                  {h.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <article className="output-sheet" aria-label="Texto da parte">
        {literal ? (
          <pre className="output-literal">{t.reply}</pre>
        ) : (
          <Document
            doc={doc}
            highlights={t.highlights}
            omitLead={!!lead}
            sources={t.readings?.sources}
            prefix={prefix}
          />
        )}
      </article>
      {t.readings && <SourceNotes pack={t.readings} />}
      {t.asContent && <ContentDelivery text={t.reply} ask={t.ask} downloadsOnly />}
      <footer className="output-export">
        <p>
          <b>Levar esta leitura</b>
          <br />O Markdown preserva o original, inclusive os endereços escritos pelo modelo. A
          impressão usa só a parte aberta.
        </p>
        <div>
          <button type="button" onClick={() => save(false)}>
            <Icon name="download" size={16} /> Baixar parte em Markdown
          </button>
          {copy.pages.length > 1 && (
            <button type="button" onClick={() => save(true)}>
              Baixar {copy.pages.length} partes disponíveis
            </button>
          )}
          <button type="button" onClick={() => window.print()}>
            Imprimir / salvar PDF
          </button>
          <button type="button" onClick={close}>
            Fechar leitor
          </button>
        </div>
        <small role="status">{notice}</small>
      </footer>
    </Dialog>,
    document.body,
  );
}
