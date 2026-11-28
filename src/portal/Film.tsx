import films from '../school/study-films.json' with { type: 'json' };
import { Icon } from '../components/Marks';
import { byResource, libraryHref } from './catalog';

export function Film({ chapter, standalone = false }: { chapter: string; standalone?: boolean }) {
  if (!Object.hasOwn(films, chapter)) return null;
  const film = films[chapter as keyof typeof films];
  return (
    <div className="study-film portal-film">
      {!standalone && <h4>{film.title}</h4>}
      <video
        controls
        playsInline
        preload="metadata"
        aria-label={film.title + ' · demonstração sem áudio'}
        poster={`/filmes/${chapter}.webp`}
        src={`/filmes/${chapter}.webm`}
      >
        <track
          kind="captions"
          srcLang="pt-BR"
          label="Português · descrição das cenas"
          src={`/filmes/${chapter}.vtt`}
        />
      </video>
      <p>Filme esquemático · 18 segundos · sem áudio.</p>
      <details>
        <summary>Ler a descrição das três cenas</summary>
        <ol>
          {film.steps.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
      </details>
    </div>
  );
}
export function FilmRoom({ chapter }: { chapter: string }) {
  const r = byResource.get('filme-' + chapter),
    book = byResource.get(chapter);
  return (
    <div className="film-room portal-ui">
      <a className="portal-inline" href={r ? libraryHref(r.area) : libraryHref()}>
        <Icon name="back" size={16} /> Voltar ao acervo
      </a>
      <header className="portal-title">
        <span className="portal-kicker">MEDIATECA PRISMA</span>
        <h1>{r?.title || 'Filme não encontrado'}</h1>
        {r && <p>{r.subject} · Demonstração visual com legendas em português.</p>}
      </header>
      {r && book && (
        <>
          <Film chapter={chapter} standalone />
          <div className="film-next">
            <Icon name="book" size={24} />
            <div>
              <small>DEPOIS DO FILME</small>
              <h2>{book.title}</h2>
            </div>
            <a className="portal-button" href={book.href}>
              Ler o caderno <Icon name="arrow" size={16} />
            </a>
          </div>
        </>
      )}
    </div>
  );
}
