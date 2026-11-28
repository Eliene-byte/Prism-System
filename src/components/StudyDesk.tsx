import { useState } from 'react';
import { getBook, getLesson, getStage, orderedLessons, type Lesson } from '../content';
import { areaHref, pathHref, preferredStage, type StageFilter } from '../navigation';
import type { ReadingState } from '../useReading';
import type { AtlasState } from '../learning/useAtlas';
import { planFor, answered } from '../learning/engine';
import { Icon } from './Marks';
import { AskAssistantLink } from './AskAssistantLink';
import { ExperimentPlate } from './ExperimentPlate';
import { schoolHref, type User } from '../school/model';

export function BookCard({ lesson, reading }: { lesson: Lesson; reading: ReadingState }) {
  const design = getBook(lesson.id),
    stage = getStage(lesson.stage),
    saved = reading.shelf.saved.includes(lesson.id),
    status = reading.shelf.progress[lesson.id];
  return (
    <article className={`book-card tone-${design.tone}`}>
      <a
        className="book-link"
        href={reading.resume(lesson.id)}
        title={`${status?.done ? 'Reler' : status ? 'Continuar' : 'Abrir'} ${lesson.title} — ${design.discipline}, ${stage.name}`}
      >
        <div className={`book-cover art-${lesson.image}`}>
          <span className="book-spine" />
          <span className="cover-folio">Caderno {design.number}</span>
          <span className="cover-subject">{design.discipline}</span>
          <img
            className="cover-engraving"
            src={`/images/${design.art}`}
            alt=""
            width="320"
            height="220"
            loading="lazy"
          />
        </div>
        <div className="book-info">
          <span className="school-stage">{stage.name}</span>
          <h3>{lesson.title}</h3>
          <span className="book-facts">
            <span>
              <Icon name="clock" size={12} />
              {lesson.minutes} min
            </span>
            {status?.done ? (
              <span className="completed-text">
                <Icon name="check" size={12} /> Concluído
              </span>
            ) : status ? (
              <span>Página {status.page + 1} de 3</span>
            ) : (
              <span>3 páginas</span>
            )}
          </span>
        </div>
      </a>
      <button
        className={`bookmark-button ${saved ? 'is-saved' : ''}`}
        title={saved ? 'Remover dos salvos' : 'Salvar caderno'}
        aria-label={`${saved ? 'Remover dos salvos' : 'Salvar caderno'}: ${lesson.title}`}
        aria-pressed={saved}
        onClick={() => reading.toggleSaved(lesson.id)}
      >
        <Icon name="bookmark" size={16} />
      </button>
    </article>
  );
}

function AtlasEntry({ reading, atlas }: { reading: ReadingState; atlas: AtlasState }) {
  const stage = preferredStage('all', atlas.state.current, reading.shelf.profile.stage),
    j = atlas.state.journeys[stage],
    stop = planFor(j, stage, atlas.today)[0];
  return (
    <div className="desk-path">
      <Icon name="compass" size={24} />
      <div>
        <h2>Por conta própria</h2>
        <a className="desk-path-title atlas-entry" href={pathHref(stage)}>
          Meu percurso
        </a>
        <p>
          {stop
            ? stop.status === 'agendado'
              ? 'Consulte as revisões agendadas no Atlas.'
              : `Próxima parada: ${stop.skill.title}.`
            : j
              ? `Retome a sondagem: ${answered(j, stage)} de 3 respostas.`
              : 'Responda a três perguntas para escolher o que praticar no Atlas.'}
        </p>
        <div className="desk-related">
          <a href="#/prisma-online">Prisma Online · O que cabe em um pixel?</a>
          <a href="#/trilha">Planejar trilha com IA</a>
          <a href="#/trilha/tarefas">Lista de tarefas</a>
        </div>
      </div>
    </div>
  );
}
export function Desk({
  user,
  reading,
  atlas,
  onNote,
}: {
  reading: ReadingState;
  atlas: AtlasState;
  onNote: () => void;
  user: User | null;
}) {
  const [stage, setStage] = useState<StageFilter>(reading.shelf.profile.stage);
  const list = orderedLessons.filter((lesson) => stage === 'all' || lesson.stage === stage);
  const hasProgress = orderedLessons.filter(
    (lesson) => reading.shelf.progress[lesson.id] && !reading.shelf.progress[lesson.id].done,
  );
  const queue = hasProgress.length
    ? [...hasProgress]
        .sort(
          (a, b) =>
            Number(b.id === reading.shelf.lastLesson) - Number(a.id === reading.shelf.lastLesson),
        )
        .slice(0, 3)
    : [getLesson('terra-em-movimento'), getLesson('mundo-das-folhas')];
  const day = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
  }).format(new Date());
  return (
    <div className="desk landing">
      <header className="page-heading desk-heading">
        <div>
          <h1 id="page-title">Mesa de estudos.</h1>
          {reading.shelf.profile.name && <p>Olá, {reading.shelf.profile.name}!</p>}
        </div>
        <div className="desk-heading-actions">
          <span className="desk-date">{day}</span>
          <AskAssistantLink />
          {user?.role === 'docente' && (
            <a className="btn btn-outline" href="#/assistente/criar">
              Criar no estúdio
            </a>
          )}
        </div>
      </header>
      <ExperimentPlate reading={reading} />
      <nav className="desk-paths" aria-label="Escolher como estudar">
        <div className="desk-path">
          <Icon name="school" size={24} />
          <div>
            <h2>Com a turma</h2>
            {!user || user.role === 'estudante' ? (
              <>
                <a className="desk-path-title" href={schoolHref('estudo')}>
                  Estudo personalizado
                </a>
                <p>Use as listas devolvidas pela escola para escolher o próximo treino.</p>
                <div className="desk-related">
                  <a href={areaHref('escola')}>Minha escola</a>
                  <a href={schoolHref('ritmo')}>Meu plano de estudos</a>
                  <a href={schoolHref('conversas')}>Conversas da escola</a>
                </div>
              </>
            ) : (
              <>
                <a className="desk-path-title" href={areaHref('escola')}>
                  Minha escola
                </a>
                <p>Consulte as atividades e devolutivas da sua turma.</p>
                {user.role === 'docente' && (
                  <div className="desk-related">
                    <a href={schoolHref('conversas')}>Conversas da escola</a>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        <AtlasEntry reading={reading} atlas={atlas} />
      </nav>
      <section className="home-shelf" aria-labelledby="shelf-title">
        <div className="section-header">
          <h2 id="shelf-title">Meus cadernos</h2>
          <a className="desk-link" href={areaHref('cadernos', stage)}>
            Ver estante completa
          </a>
        </div>
        <div className="shelf-filterbar">
          <div className="stage-pills" role="group" aria-label="Etapas da estante">
            {[
              { id: 'all', name: 'Todas as etapas' },
              { id: 'infantil', name: 'Infantil' },
              { id: 'iniciais', name: 'Fundamental I' },
              { id: 'finais', name: 'Fundamental II' },
              { id: 'medio', name: 'Ensino Médio' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={stage === s.id}
                onClick={() => setStage(s.id as StageFilter)}
              >
                {s.name}
              </button>
            ))}
          </div>
          <span className="available-count">
            {list.length > 4
              ? `4 de ${list.length} cadernos`
              : `${list.length} ${list.length === 1 ? 'caderno' : 'cadernos'}`}
          </span>
        </div>
        <div className="book-grid home-book-grid">
          {list.slice(0, 4).map((lesson) => (
            <BookCard key={lesson.id} lesson={lesson} reading={reading} />
          ))}
        </div>
      </section>
      <div className="desk-reading-tools">
        <section>
          <h2>{hasProgress.length ? 'Continue de onde parou' : 'Para começar a ler'}</h2>
          <div className="route-list">
            {queue.map((lesson) => (
              <a href={reading.resume(lesson.id)} key={lesson.id}>
                <Icon name="book" size={18} />
                <span>
                  <strong>{lesson.title}</strong>
                  <small>
                    {reading.shelf.progress[lesson.id]
                      ? `Página ${reading.shelf.progress[lesson.id].page + 1} de 3`
                      : getStage(lesson.stage).name}
                  </small>
                </span>
              </a>
            ))}
          </div>
        </section>
        <aside>
          <h2>Minha pergunta de leitura</h2>
          <p>O que você quer descobrir? Anote a pergunta e volte a ela depois de ler.</p>
          <button className="desk-link" onClick={onNote}>
            <Icon name="pencil" size={15} />
            Anotar uma pergunta
          </button>
        </aside>
      </div>
    </div>
  );
}
