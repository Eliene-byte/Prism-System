import { useState } from 'react';
import { Icon } from '../../components/Marks';
import { ViewCard } from '../generative/ViewCard';
import { OutputBody } from '../output/OutputBody';
import { ReplyText } from '../ReplyText';
import type { ChatTurn } from '../turn';
import { SourceNotes } from '../SourceNotes';
import { firstPageTurn, openPage, pageSize, type Memory } from './archive';
import './memory.css';

type OpenReader = { read?: (t: ChatTurn) => void };
function Blocks({ m, read }: { m: Memory } & OpenReader) {
  const [selected, select] = useState<number>();
  const blocks = m.spans.length + m.pages.length;
  if (!blocks) return <p>Não há blocos legíveis nesta cópia da conversa.</p>;
  const i = Math.min(selected ?? blocks - 1, blocks - 1),
    span = m.spans[i];
  const start = span ? span.from : firstPageTurn(m) + (i - m.spans.length) * pageSize;
  const originals = span ? null : openPage(m.pages[i - m.spans.length]);
  const notes =
    span?.notes ?? originals?.map((t, j) => ({ n: start + j, ask: t.ask, reply: t.reply }));
  return (
    <div className="memory-block">
      <div className="memory-pager">
        <button
          type="button"
          aria-label="Bloco anterior"
          disabled={i === 0}
          onClick={() => select(i - 1)}
        >
          <Icon name="back" size={16} />
        </button>
        <span role="status">
          <b>
            Trocas {start}–{span?.to ?? start + pageSize - 1}
          </b>
          <small>{span ? 'Seleção de trechos' : 'Mensagens originais'}</small>
        </span>
        <button
          type="button"
          aria-label="Bloco seguinte"
          disabled={i === blocks - 1}
          onClick={() => select(i + 1)}
        >
          <Icon name="arrow" size={16} />
        </button>
      </div>
      {i === 0 && start > 1 && <p>As trocas anteriores à {start} já não estão disponíveis.</p>}
      {notes ? (
        notes.map((p, j) => {
          const t = originals?.[j];
          return (
            <section key={p.n} className="memory-entry" aria-label={'Troca arquivada ' + p.n}>
              <h3>Troca {p.n}</h3>
              <p>
                <b>Você · </b>
                {p.ask}
              </p>
              <b>Prisma</b>
              {t && (t.asContent || t.highlights) ? (
                <OutputBody turn={t} fresh={false} past={false} />
              ) : (
                <ReplyText text={p.reply} reveal={false} sources={t?.readings?.sources} />
              )}
              {read && t && (
                <button type="button" className="output-action" onClick={() => read(t)}>
                  Abrir leitor
                </button>
              )}
              {t?.view && <ViewCard view={t.view} />}
              {t?.readings && <SourceNotes pack={t.readings} />}
            </section>
          );
        })
      ) : (
        <p>Não foi possível ler este bloco. Ele não será usado como memória.</p>
      )}
    </div>
  );
}
export function MemoryShelf({ memory, read }: { memory: Memory } & OpenReader) {
  const [open, setOpen] = useState(false);
  return (
    <details className="chat-memory" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <span className="memory-mark">
          <Icon name="books" size={19} />
        </span>
        <span>
          <b>Memória da conversa</b>
          <small>{memory.folded} trocas anteriores nesta aba</small>
        </span>
        <Icon name="down" size={16} />
      </summary>
      {open && (
        <>
          <p>
            Os blocos mais recentes guardam as mensagens completas. Quando falta espaço, os mais
            antigos passam a guardar só trechos. Abrir um bloco não envia nada à IA.
          </p>
          <Blocks m={memory} read={read} />
        </>
      )}
    </details>
  );
}
