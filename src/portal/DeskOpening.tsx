import { getBook, getStage, orderedLessons } from '../content';
import { AreaDiagram } from './AreaDiagram';
import { Icon, type IconName } from '../components/Marks';
import type { ReadingState } from '../useReading';
import { roles, schoolHref, type User } from '../school/model';
import { areaIds, areas, catalog, libraryHref } from './catalog';

export function AreaShelf() {
  return (
    <section className="portal-areas" aria-labelledby="areas-title">
      <header className="portal-section-head">
        <div>
          <span className="portal-kicker">BIBLIOTECA DIGITAL</span>
          <h2 id="areas-title">Explore por área</h2>
        </div>
        <a className="portal-inline" href={libraryHref()}>
          Ver todo o acervo <Icon name="arrow" size={16} />
        </a>
      </header>
      <div className="area-grid">
        {areaIds.map((id, i) => {
          const a = areas[id];
          return (
            <a className={'area-tile area-' + id} key={id} href={libraryHref(id)}>
              <AreaDiagram area={id} />
              <div className="area-top">
                <span className="area-emblem">
                  <Icon name={a.icon} size={22} />
                </span>
                <span className="area-no" aria-hidden="true">
                  A / 0{i + 1}
                </span>
              </div>
              <h3>{a.label}</h3>
              <div className="area-meta">
                <span>{catalog.filter((r) => r.area === id).length} materiais</span>
                <Icon name="diagonal" size={15} />
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}
export function DeskOpening({ reading, user }: { reading: ReadingState; user: User | null }) {
  const independent = !user || user.noClass;
  const { profile, progress, lastLesson } = reading.shelf;
  const pool = orderedLessons.filter((l) => profile.stage === 'all' || profile.stage === l.stage);
  const open = pool.filter((l) => progress[l.id] && !progress[l.id].done);
  const lesson =
    open.find((l) => l.id === lastLesson) ||
    open[0] ||
    pool.find((l) => l.id === 'caminho-da-luz') ||
    pool[0];
  const book = getBook(lesson.id),
    item = catalog.find((r) => r.lesson === lesson.id && r.format === 'filme')!;
  const resume = !!progress[lesson.id] && !progress[lesson.id].done,
    optics = item.chapter === 'luz';
  const links: [IconName, string, string][] =
    !user || user.role === 'estudante'
      ? [
          ['calendar', 'Meu plano de estudos', 'ritmo'],
          ['compass', 'Estudo personalizado', 'estudo'],
          ['talk', 'Conversas da escola', 'conversas'],
        ]
      : user.role === 'familia'
        ? [
            ['calendar', 'Prazos da turma', 'agenda'],
            ['chart', 'Relatório da família', 'relatorios'],
          ]
        : [
            ['pencil', 'Planejar uma aula', 'planejar'],
            ['books', 'Banco de questões', 'banco'],
            user.role === 'docente'
              ? ['talk', 'Conversas da escola', 'conversas']
              : ['chart', 'Acompanhamento', 'relatorios'],
          ];
  return (
    <div className="portal-opening">
      <section
        className={'lesson-feature' + (optics ? ' optical' : ' engraved')}
        aria-label="Caderno recomendado para leitura"
      >
        {!optics && <img className="feature-engraving" src={'/images/' + book.art} alt="" />}
        <div className="feature-copy">
          <span className="feature-tag">
            <i />
            {resume ? 'RETOME A LEITURA' : 'CADERNO EM FOCO'}
          </span>
          <p className="feature-discipline">
            {book.discipline} <span>/</span> {getStage(lesson.stage).name}
          </p>
          <h2>{lesson.title}</h2>
          <p className="feature-desc">
            {optics
              ? 'Investigue o que acontece quando a luz branca atravessa um prisma.'
              : book.objective}
          </p>
          <div className="feature-actions">
            <a className="feature-primary" href={reading.resume(lesson.id)}>
              <Icon name="book" size={16} />
              {resume ? `Continuar na página ${progress[lesson.id].page + 1}` : 'Abrir caderno'}
            </a>
            <a href={item.href}>
              <Icon name="play" size={14} /> Ver filme
            </a>
          </div>
        </div>
        <span className="feature-folio" aria-hidden="true">
          PRISMA <i>/</i> VOL. {book.number}
        </span>
      </section>
      <section className="portal-access">
        <header>
          <span className="portal-symbol">
            <Icon name={independent ? 'sprout' : 'school'} size={21} />
          </span>
          <span className="portal-kicker">{independent ? 'POR CONTA PRÓPRIA' : 'COM A TURMA'}</span>
        </header>
        <h2>{independent ? 'Estudar sem turma' : 'Minha sala digital'}</h2>
        <p>
          {independent
            ? 'Leia, pratique e converse com a IA sem código de escola nem matrícula.'
            : `${roles[user.role]} · ${user.name}`}
        </p>
        {independent && (
          <a className="access-enter free-entry" href="#/estudo-livre">
            Começar estudo livre <Icon name="arrow" size={15} />
          </a>
        )}
        <nav aria-label="Atalhos da minha sala">
          {independent && <small className="portal-kicker">COM A TURMA</small>}
          {links.map(([icon, name, to]) => (
            <a href={schoolHref(to)} key={to}>
              <Icon name={icon} size={16} />
              {name}
              <Icon name="right" size={13} />
            </a>
          ))}
        </nav>
        <a className="access-enter" href={schoolHref()}>
          Minha escola <Icon name="arrow" size={15} />
        </a>
      </section>
    </div>
  );
}
