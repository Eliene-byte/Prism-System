import { Icon } from '../components/Marks';
import { publishers, type Readings } from './research';

const day = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });
export function SourceNotes({ pack }: { pack: Readings }) {
  return (
    <section className="source-notes" aria-label="Fontes consultadas">
      <header>
        <span>
          <Icon name="books" size={15} /> Fontes consultadas
        </span>
        <time dateTime={pack.at}>{day.format(new Date(pack.at))}</time>
      </header>
      <ol>
        {pack.sources.map((s, i) => (
          <li key={s.url}>
            <span className="source-index" aria-hidden="true">
              {String(i + 1).padStart(2, '0')}
            </span>
            <div>
              <small>
                {publishers[s.site]}
                {s.published && ` · ${s.published}`}
              </small>
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.title}
                <Icon name="diagonal" size={13} />
                <span className="sr-only"> (abre em outra aba)</span>
              </a>
            </div>
          </li>
        ))}
      </ol>
      <details>
        <summary>Ver trechos consultados</summary>
        {pack.sources.map((s, i) => (
          <blockquote key={s.url}>
            <b>[{i + 1}]</b> {s.excerpt}
          </blockquote>
        ))}
      </details>
    </section>
  );
}
