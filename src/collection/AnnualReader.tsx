import { diagramAlt, diagramSVG, type Diagram } from '../../shared/colecao/anuais/esquemas.mjs';
import { useEffect, useState, useId } from 'react';
import { locate, plan } from '../../shared/colecao/anuais/plano.mjs';
import { Icon } from '../components/Marks';
import { navigate } from '../navigation';
import { bookHref, coverSrc, type Edition } from './catalog';
import type { EditionStudy } from './useEdition';
import { storySVG, signAlt } from '../../shared/colecao/anuais/figuras.mjs';
import plates from '../../shared/colecao/pranchas.json' with { type: 'json' };
import { SaveResponse } from './Notebook';
import { Voice } from './Voice';
type Task = { question: string; answer: string };
type Folio = {
  figure?: Diagram;
  n: number;
  kind: string;
  origin?: string;
  title: string;
  lead: string;
  text: string[];
  table?: { caption: string; columns: string[]; rows: string[][] };
  tasks: Task[];
  worked?: Task;
  invite?: string;
  signs?: string[];
  plate?: string;
  look?: string;
  sources?: { label: string; url: string }[];
  extension?: Task;
  project?: { title: string; steps: string[] };
};
type Volume = { id: string; total: number; pages: Folio[] };
export const folioHref = (id: string, n: number) => bookHref(id, 'pagina/' + n);
export function Jump({ id, current }: { id: string; current?: number }) {
  const total = plan(id).total,
    help = useId();
  const [value, setValue] = useState(''),
    [error, setError] = useState('');
  return (
    <form
      className="page-jump"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const n = Number(value.trim());
        if (!/^\d+$/.test(value.trim()) || !locate(id, n)) {
          setError(`Escolha uma página de 1 a ${total}.`);
          return;
        }
        setValue('');
        setError('');
        navigate(folioHref(id, n));
      }}
    >
      <label>
        Ir à página{' '}
        <input
          aria-describedby={help}
          inputMode="numeric"
          type="text"
          autoComplete="off"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError('');
          }}
          placeholder={current ? String(current) : 'Nº'}
        />
      </label>
      <button type="submit" className="ed-button light">
        Ir
      </button>
      <small id={help} role="status">
        {error || `de ${total}`}
      </small>
    </form>
  );
}
export function AnnualProgress({ e, study }: { e: Edition; study: EditionStudy }) {
  const m = study.mark(e.id),
    count = plan(e.id).count;
  return (
    <div className="ed-progress annual-progress">
      <span>
        <b>{m.completed.length}</b> de {count} capítulos concluídos
        {m.page ? ` · última página: ${m.page}` : ''}
        {m.project ? ' · projeto registrado' : ''}
      </span>
      <progress
        max={count}
        value={m.completed.length}
        aria-label={'Capítulos do livro de ' + e.label}
      />
    </div>
  );
}
export function AnnualIndex({ e, study }: { e: Edition; study: EditionStudy }) {
  const outline = plan(e.id),
    m = study.mark(e.id),
    early = e.stage === 'infantil';
  return (
    <section className="annual-index ed-index">
      <div className="ed-section-head">
        <div>
          <span className="ed-eyebrow">MAPA DO VOLUME / {outline.total} PÁGINAS</span>
          <h2>{early ? 'Nossas histórias' : 'Sumário por matéria'}</h2>
        </div>
      </div>
      {!early && (
        <p className="index-guide">
          Abra uma matéria para escolher o capítulo. A numeração é a mesma no PDF.
        </p>
      )}
      {outline.areas.map((a) => {
        const list = (
          <ol>
            {a.chapters.map((ch) => (
              <li key={ch.serial}>
                <a href={folioHref(e.id, ch.first)}>
                  <span className="chapter-n">{String(ch.index).padStart(2, '0')}</span>
                  <span>
                    <small>
                      Páginas {ch.first}–{ch.last}
                    </small>
                    <strong>{ch.title}</strong>
                  </span>
                  {m.completed.includes(ch.serial) ? (
                    <span className="ed-complete" aria-label="Concluído">
                      <Icon name="check" />
                    </span>
                  ) : (
                    <Icon name="right" size={15} />
                  )}
                </a>
              </li>
            ))}
          </ol>
        );
        return early ? (
          <div key={a.name}>{list}</div>
        ) : (
          <details
            className="subject-index"
            key={a.name}
            open={a.first <= (m.page || 1) && (m.page || 1) <= a.last}
          >
            <summary>
              <span>{a.name}</span>
              <small>
                p. {a.first}–{a.last}
              </small>
            </summary>
            {list}
          </details>
        );
      })}
      <Jump id={e.id} />
    </section>
  );
}
// Only public text is shared between reader instances. Personal notes stay in useEdition.
let recent: Volume | undefined;
export default function AnnualReader({
  e,
  n,
  study,
}: {
  e: Edition;
  n: number;
  study: EditionStudy;
}) {
  const [data, setData] = useState<Volume | undefined>(() =>
      recent?.id === e.id ? recent : undefined,
    ),
    [error, setError] = useState(false),
    [tryNo, retry] = useState(0);
  const { area, chapter } = locate(e.id, n)!,
    outline = plan(e.id),
    early = e.stage === 'infantil',
    done = study.mark(e.id).completed.includes(chapter.serial);
  useEffect(() => {
    if (recent?.id === e.id) {
      setData(recent);
      return;
    }
    const ctr = new AbortController();
    let active = true;
    setError(false);
    fetch('/leitura/' + e.id + '.json', { signal: ctr.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const b = (await r.json()) as Volume;
        if (b.id !== e.id || b.total !== outline.total || b.pages?.length !== outline.total)
          throw Error();
        if (active) {
          recent = b;
          setData(b);
        }
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      ctr.abort();
    };
  }, [e.id, outline.total, tryNo]);
  const p = data?.id === e.id ? data.pages[n - 1] : undefined;
  useEffect(() => {
    if (p?.n === n) study.readPage(e.id, n);
  }, [e.id, n, p]);
  if (!p)
    return (
      <section className="edition-ui">
        <a className="ed-back" href={bookHref(e.id)}>
          Voltar ao sumário
        </a>
        {error ? (
          <>
            <h1>Não foi possível abrir esta página.</h1>
            <p>Verifique a conexão ou o pacote de estudo sem internet.</p>
            <button className="ed-button" onClick={() => retry((i) => i + 1)}>
              Tentar novamente
            </button>
          </>
        ) : (
          <p role="status">
            Abrindo {e.label} · página {n}…
          </p>
        )}
      </section>
    );
  const plate = plates[p.plate as keyof typeof plates];
  return (
    <div className={'edition-ui annual-reader edition-' + e.stage}>
      <nav className="ed-topline" aria-label="Navegação do livro">
        <a href={bookHref(e.id)}>
          <Icon name="back" size={15} />
          Sumário do livro
        </a>
        <span>
          {e.label} <i />
          {e.title}
        </span>
      </nav>
      <div className="folio-layout">
        <article className="folio-paper" key={n}>
          <header className="folio-head">
            <span className="ed-eyebrow">
              <i />
              {area.name} / CAPÍTULO {String(chapter.index).padStart(2, '0')}
            </span>
            <span className="folio-counter">
              Página <b>{n}</b> de {outline.total}
            </span>
          </header>
          <p className="folio-chapter">{chapter.title}</p>
          <span className="folio-kind">{p.kind}</span>
          {p.origin && <small className="folio-origin">{p.origin}</small>}
          <h1>{p.title}</h1>
          <p className="folio-lead">{p.lead}</p>
          {p.signs && (
            <div className="folio-signs">
              <img
                src={'data:image/svg+xml,' + encodeURIComponent(storySVG(p.signs))}
                alt={'Desenho: ' + signAlt(p.signs)}
              />
            </div>
          )}
          {p.plate && plate && (
            <figure className="folio-image">
              <img
                src={coverSrc(p.plate)}
                alt={plate.alt}
                width={plate.width}
                height={plate.height}
              />
              <figcaption>
                {plate.title} · {plate.credit} · <a href={plate.file}>Arquivo</a> ·{' '}
                <a href={plate.licenseUrl}>{plate.license}</a>. {plate.change}
              </figcaption>
              {p.look && <p>{p.look}</p>}
            </figure>
          )}
          {p.text.map((v, i) => (
            <p className="folio-text" key={i}>
              {v}
            </p>
          ))}
          {p.figure && (
            <figure className="folio-diagram">
              <img
                src={'data:image/svg+xml,' + encodeURIComponent(diagramSVG(p.figure))}
                alt={diagramAlt(p.figure)}
              />
              <figcaption>{diagramAlt(p.figure)}</figcaption>
            </figure>
          )}
          {p.table && (
            <table className="folio-data">
              <caption>{p.table.caption}</caption>
              <thead>
                <tr>
                  {p.table.columns.map((v, i) => (
                    <th scope="col" key={i}>
                      {v}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {p.table.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((v, h) => (
                      <td key={h}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {p.invite && (
            <section className="folio-worked">
              <h2>Brinquem juntos</h2>
              <p>{p.invite}</p>
            </section>
          )}
          {p.worked && (
            <section className="folio-worked">
              <h2>Exemplo comentado</h2>
              <p>
                <b>{p.worked.question}</b>
              </p>
              <p>{p.worked.answer}</p>
            </section>
          )}
          {p.tasks.length > 0 && (
            <section className="folio-tasks">
              <h2>Agora é com você</h2>
              <ol>
                {p.tasks.map((t, i) => (
                  <li key={i}>{t.question}</li>
                ))}
              </ol>
              <details className="ed-disclosure">
                <summary>Conferir o raciocínio</summary>
                {p.tasks.map((t, i) => (
                  <p key={i}>
                    <b>{i + 1}.</b> {t.answer}
                  </p>
                ))}
              </details>
            </section>
          )}
          {p.extension && (
            <section className="folio-extend">
              <h2>Outra investigação</h2>
              <p>{p.extension.question}</p>
              <details className="ed-disclosure">
                <summary>Conferir a investigação</summary>
                <p>{p.extension.answer}</p>
              </details>
            </section>
          )}
          {p.project && (
            <section className="folio-project">
              <span className="ed-eyebrow">PROJETO DO VOLUME</span>
              <h2>{p.project.title}</h2>
              <ol>
                {p.project.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              <a className="ed-text" href={bookHref(e.id, 'projeto')}>
                Abrir meu registro de projeto <Icon name="arrow" size={14} />
              </a>
            </section>
          )}
          {p.sources && (
            <div className="folio-sources">
              {p.sources.map((s) => (
                <a key={s.url} href={s.url}>
                  {s.label}
                </a>
              ))}
            </div>
          )}
          {!early && (
            <details className="ed-disclosure">
              <summary>Meu caderno desta página</summary>
              <SaveResponse
                e={e}
                study={study}
                section={'p:' + n}
                label={e.stage === 'medio' ? 'Minha justificativa' : 'Meu registro'}
              />
            </details>
          )}
          <nav className="turn-folio" aria-label="Virar página">
            {n > 1 ? (
              <a className="ed-button light" href={folioHref(e.id, n - 1)}>
                <Icon name="back" size={16} />
                Página anterior
              </a>
            ) : (
              <a className="ed-button light" href={bookHref(e.id)}>
                Sumário
              </a>
            )}
            {n < outline.total ? (
              <a className="ed-button" href={folioHref(e.id, n + 1)}>
                Próxima página <Icon name="arrow" size={16} />
              </a>
            ) : (
              <a className="ed-button" href={bookHref(e.id, 'projeto')}>
                Ir ao projeto final <Icon name="arrow" size={16} />
              </a>
            )}
          </nav>
        </article>
        <aside className="folio-rail">
          <span className="ed-eyebrow">MARCADOR DE LEITURA</span>
          <h2>{early ? 'Nossa história' : area.name}</h2>
          <p>
            Capítulo {chapter.index} · {chapter.title}
            <br />
            Páginas {chapter.first}–{chapter.last}
          </p>
          <Jump key={n} id={e.id} current={n} />
          <AnnualProgress e={e} study={study} />
          <button
            type="button"
            className="ed-button light"
            aria-pressed={done}
            onClick={() => study.toggleAnnual(e.id, n)}
          >
            <Icon name="check" size={16} />
            {done ? 'Capítulo concluído · desmarcar' : 'Marcar capítulo como concluído'}
          </button>
          <a className="ed-text" href={'/livros/' + e.id + '.pdf#page=' + n}>
            Ver esta página no PDF <Icon name="diagonal" size={14} />
          </a>
          {early && (
            <>
              <Voice clip="boas-vindas" label="Ouvir acolhida" />
              <a className="ed-text" href={bookHref(e.id, 'brincar')}>
                Ir brincar <Icon name="arrow" size={14} />
              </a>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
