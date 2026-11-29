import { ClassReading, chapterText } from '../school/ClassReading';
import type { User } from '../school/model';
import { useEffect, useState } from 'react';
import { getBook, getStage, matchesLesson, orderedLessons, stages, type Lesson } from '../content';
import {
  areaHref,
  labHref,
  pathHref,
  lessonHref,
  navigate,
  partLabels,
  type StageFilter,
} from '../navigation';
import { labs } from '../learning/experiments';
import type { AtlasState } from '../learning/useAtlas';
import type { ReadingState } from '../useReading';
import { Geometry, Icon, type IconName } from './Marks';
import { BookCard } from './StudyDesk';

export function PageHeading({
  kicker,
  title,
  description,
  children,
}: {
  kicker: string;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <div className="section-eyebrow">
          <span />
          {kicker}
        </div>
        <h1 id="page-title">
          {title}
          <span className="title-period">.</span>
        </h1>
        <p>{description}</p>
      </div>
      {children}
    </header>
  );
}
export function StageSelect({
  stage,
  onChange,
}: {
  stage: StageFilter;
  onChange: (value: StageFilter) => void;
}) {
  return (
    <label className="select-field">
      <span className="sr-only">Etapa de ensino</span>
      <select value={stage} onChange={(e) => onChange(e.target.value as StageFilter)}>
        <option value="all">Todas as etapas</option>
        {stages.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      <Icon name="down" size={14} />
    </label>
  );
}
export function EmptyState({
  icon,
  title,
  text,
  children,
}: {
  icon: IconName;
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={28} />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
    </div>
  );
}
export function Library({
  reading,
  stage,
  savedOnly,
}: {
  reading: ReadingState;
  stage: StageFilter;
  savedOnly: boolean;
}) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('all');
  const all = orderedLessons.filter(
    (l) =>
      (stage === 'all' || stage === l.stage) && (!savedOnly || reading.shelf.saved.includes(l.id)),
  );
  const matches = (l: Lesson, filter: string) =>
    filter === 'all' ||
    (filter === 'done'
      ? !!reading.shelf.progress[l.id]?.done
      : !!reading.shelf.progress[l.id] && !reading.shelf.progress[l.id].done);
  const items = all.filter((l) => matches(l, tab) && matchesLesson(l, query));
  const changeStage = (value: StageFilter) =>
    navigate(areaHref(savedOnly ? 'salvos' : 'cadernos', value));
  const reset = () => {
    setTab('all');
    setQuery('');
    changeStage('all');
  };
  return (
    <div className="catalogue">
      <PageHeading
        kicker={savedOnly ? 'MEUS MARCADORES' : 'ESTANTE DIGITAL'}
        title={savedOnly ? 'Cadernos salvos' : 'Meus cadernos'}
        description={
          savedOnly
            ? 'Os cadernos que você marcou para encontrar de novo.'
            : 'Escolha uma disciplina, abra o caderno e estude no seu ritmo.'
        }
      />
      <div className="catalogue-tools">
        <label className="search-field">
          <Icon name="search" size={17} />
          <span className="sr-only">Buscar cadernos</span>
          <input
            type="search"
            value={query}
            placeholder="Buscar por aula ou disciplina"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <StageSelect stage={stage} onChange={changeStage} />
      </div>
      <div className="results-bar">
        <div className="status-tabs" aria-label="Situação dos cadernos">
          {[
            { id: 'all', title: 'Todos' },
            { id: 'started', title: 'Em andamento' },
            { id: 'done', title: 'Concluídos' },
          ].map((t) => (
            <button key={t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
              {t.title}
              <span>{all.filter((l) => matches(l, t.id)).length}</span>
            </button>
          ))}
        </div>
        <span className="available-count" aria-live="polite">
          {items.length} {items.length === 1 ? 'caderno' : 'cadernos'}
        </span>
      </div>
      {items.length ? (
        <div className="book-grid catalogue-grid">
          {items.map((lesson) => (
            <BookCard key={lesson.id} reading={reading} lesson={lesson} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={savedOnly ? 'bookmark' : 'books'}
          title={
            savedOnly && !reading.shelf.saved.length
              ? 'Sua estante de favoritos começa aqui.'
              : 'Nenhum caderno nesta seleção.'
          }
          text={
            savedOnly && !reading.shelf.saved.length
              ? 'Use o marcador na capa de um caderno para guardá-lo aqui.'
              : 'Experimente outra etapa, situação ou palavra na busca.'
          }
        >
          {savedOnly && !reading.shelf.saved.length ? (
            <a className="btn btn-green" href={areaHref('cadernos')}>
              Explorar cadernos <Icon name="arrow" />
            </a>
          ) : (
            <button className="btn btn-outline" onClick={reset}>
              Limpar filtros
            </button>
          )}
        </EmptyState>
      )}
    </div>
  );
}

export function Activities({ reading, stage }: { reading: ReadingState; stage: StageFilter }) {
  const [filter, setFilter] = useState('all');
  const all = orderedLessons.filter((l) => stage === 'all' || l.stage === stage);
  const complete = all.filter((l) => reading.shelf.progress[l.id]?.done).length;
  const items = all.filter(
    (l) =>
      filter === 'all' ||
      (filter === 'done'
        ? reading.shelf.progress[l.id]?.done
        : !reading.shelf.progress[l.id]?.done),
  );
  return (
    <div>
      <PageHeading
        kicker="PRÁTICA E REVISÃO"
        title="Atividades"
        description="Teste uma ideia, confira a explicação e volte à leitura sempre que precisar."
      />
      <section className="practice-summary">
        <span className="summary-icon">
          <Icon name="practice" size={27} />
        </span>
        <div>
          <h2>Meu percurso de prática</h2>
          <p>
            {complete} de {all.length} atividades concluídas
            {stage !== 'all' ? ` · ${getStage(stage).name}` : ''}
          </p>
        </div>
        <progress max={all.length || 1} value={complete} aria-label="Atividades concluídas" />
      </section>
      <div className="results-bar">
        <div className="status-tabs" aria-label="Situação das atividades">
          {[
            ['all', 'Todas'],
            ['pending', 'A fazer'],
            ['done', 'Concluídas'],
          ].map(([id, label]) => (
            <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {label}
            </button>
          ))}
        </div>
        <StageSelect stage={stage} onChange={(s) => navigate(areaHref('atividades', s))} />
      </div>
      <div className="practice-list">
        {items.map((lesson) => {
          const b = getBook(lesson.id),
            done = reading.shelf.progress[lesson.id]?.done;
          return (
            <article className={`practice-row tone-${b.tone}`} key={lesson.id}>
              <span className="practice-index">{b.number}</span>
              <div className="practice-copy">
                <span className="school-stage">
                  <i />
                  {b.discipline} · {getStage(lesson.stage).name}
                </span>
                <h2>{lesson.title}</h2>
                <p>{lesson.question}</p>
              </div>
              <a className="btn btn-outline" href={lessonHref(lesson.id, 2)}>
                {done ? 'Revisar' : 'Resolver'}
                <Icon name={done ? 'check' : 'arrow'} size={16} />
              </a>
            </article>
          );
        })}
      </div>
      {!items.length && (
        <EmptyState
          icon="practice"
          title={
            filter === 'done'
              ? 'Sua primeira atividade espera por você.'
              : 'Tudo em dia nesta etapa!'
          }
          text={
            filter === 'done'
              ? 'Ao verificar uma resposta correta, conclua a atividade para registrá-la aqui.'
              : 'Você já concluiu as atividades desta seleção.'
          }
        >
          <button className="btn btn-outline" onClick={() => setFilter('all')}>
            Ver todas as atividades
          </button>
        </EmptyState>
      )}
    </div>
  );
}

export function Reader({
  user,
  lesson,
  atlas,
  part,
  reading,
  onNote,
}: {
  user: User | null;
  lesson: Lesson;
  atlas: AtlasState;
  part: number;
  reading: ReadingState;
  onNote: () => void;
}) {
  const [choice, setChoice] = useState<number | null>(null),
    [checked, setChecked] = useState(false),
    [finished, setFinished] = useState(false);
  const { setProgress } = reading;
  useEffect(() => {
    setFinished(false);
    setProgress(lesson.id, part);
  }, [lesson.id, part, setProgress]);
  const design = getBook(lesson.id),
    stage = getStage(lesson.stage),
    saved = reading.shelf.saved.includes(lesson.id),
    correct = checked && choice === lesson.correct;
  const lab = Object.entries(labs).find(([, l]) => l.lesson === lesson.id);
  const verify = () => {
    if (choice === null) return;
    // A legacy completion has no attempt history. Reopening it must not invent first-try evidence.
    if (!reading.shelf.progress[lesson.id]?.done || atlas.state.bookChecks[lesson.id])
      atlas.dispatch({
        type: 'book',
        lesson: lesson.id,
        answer: choice,
        day: atlas.today,
      });
    setChecked(true);
  };
  const page = (n: number) => {
    setFinished(false);
    navigate(lessonHref(lesson.id, n));
  };
  const end = () => {
    setProgress(lesson.id, 2, true);
    setFinished(true);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  return (
    <div className={`reader tone-${design.tone}`}>
      <div className="reader-toolbar">
        <a href={areaHref('cadernos')} className="text-link">
          <Icon name="back" size={16} /> Minha estante
        </a>
        <div>
          <button
            className={`tool-btn ${saved ? 'is-saved' : ''}`}
            aria-pressed={saved}
            onClick={() => reading.toggleSaved(lesson.id)}
          >
            <Icon name={saved ? 'saved' : 'bookmark'} size={16} />
            {saved ? 'Salvo' : 'Salvar'}
          </button>
          <button className="tool-btn" onClick={onNote}>
            <Icon name="pencil" size={16} /> Anotar
          </button>
        </div>
      </div>
      <article className="notebook-sheet">
        <div className="sheet-holes" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        {finished ? (
          <div className="completed-page">
            <span className="completion-seal">
              <Icon name="check" size={35} />
            </span>
            <span className="section-eyebrow">REGISTRO DE APRENDIZAGEM</span>
            <h1 id="page-title">Caderno concluído!</h1>
            <p>
              Você concluiu <strong>{lesson.title}</strong> e registrou a atividade no seu percurso
              de estudos.
            </p>
            <button className="btn btn-green" onClick={onNote}>
              <Icon name="pencil" size={16} /> Anotar o que aprendi
            </button>
            <a className="btn btn-outline" href={pathHref(lesson.stage)}>
              <Icon name="compass" size={16} /> Explorar meu percurso
            </a>
            <a className="text-link" href={areaHref('cadernos')}>
              Voltar à estante <Icon name="arrow" size={15} />
            </a>
            <button
              className="text-link"
              onClick={() => {
                setChoice(null);
                setChecked(false);
                page(0);
              }}
            >
              Reler este caderno
            </button>
          </div>
        ) : (
          <>
            <div className="sheet-heading">
              <div className="folio-line">
                <span>
                  CADERNO {design.number} <i /> {design.discipline}
                </span>
                <span>{stage.name}</span>
              </div>
              <h1 id="page-title">{lesson.title}</h1>
              <div className="sheet-meta">
                <span>
                  <Icon name="clock" size={14} />
                  {lesson.minutes} min
                </span>
                <span>
                  <Icon name="book" size={15} />3 páginas de estudo
                </span>
              </div>
            </div>
            <nav className="page-tabs" aria-label="Etapas do caderno">
              {partLabels.map((label, i) => (
                <a
                  key={label}
                  href={lessonHref(lesson.id, i)}
                  aria-current={part === i ? 'step' : undefined}
                >
                  <small>0{i + 1}</small>
                  {label}
                </a>
              ))}
            </nav>
            {part === 0 && (
              <div className="sheet-body">
                <div className="objective">
                  <Icon name="target" size={20} />
                  <div>
                    <strong>Objetivo da aula</strong>
                    <p>{design.objective}</p>
                  </div>
                </div>
                <div className="observation-grid">
                  <section className="reading-copy">
                    <span className="paper-label">PONTO DE PARTIDA</span>
                    <h2>Olhe mais de perto.</h2>
                    <p>{lesson.opening}</p>
                    <p className="observation">{lesson.observation}</p>
                    {lesson.stage === 'infantil' && (
                      <small>Faça a proposta com a mediação de um adulto.</small>
                    )}
                  </section>
                  <figure className="lesson-figure">
                    <div className="lesson-illustration">
                      {lesson.image === 'prisma' || lesson.image === 'medidas' ? (
                        <Geometry kind={lesson.image} />
                      ) : (
                        <img src={`/images/${lesson.image}.webp`} alt={lesson.caption} />
                      )}
                    </div>
                    <figcaption>
                      <b>FIG. 01</b> {lesson.caption}
                    </figcaption>
                  </figure>
                </div>
              </div>
            )}
            {part === 1 && (
              <div className="sheet-body reading-copy">
                <span className="paper-label">LEITURA GUIADA</span>
                <h2>{lesson.detailTitle}</h2>
                {user && !user.noClass && user.role !== 'familia' ? (
                  <ClassReading key={lesson.id + user.id} user={user} lesson={lesson} />
                ) : (
                  lesson.paragraphs.map((p) => <p key={p}>{p}</p>)
                )}
                <aside className="investigation">
                  <span className="paper-label">
                    <Icon name="lamp" size={16} /> PARA INVESTIGAR
                  </span>
                  <p>{lesson.investigation}</p>
                  <button className="text-link" onClick={onNote}>
                    Registrar minha investigação <Icon name="pencil" size={14} />
                  </button>
                </aside>
                <details className="chapter-recap">
                  <summary>Síntese do capítulo</summary>
                  <ul>
                    {chapterText(lesson.id).recap.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                  <button type="button" className="text-link" onClick={onNote}>
                    Anotar uma dúvida sobre o resumo <Icon name="pencil" size={14} />
                  </button>
                </details>
                {lab && (
                  <a className="reader-lab-link" href={labHref(lab[0])}>
                    <span className="lab-badge">
                      <Icon name="flask" size={22} />
                    </span>
                    <span>
                      <small>LABORATÓRIO INTERATIVO</small>
                      <strong>{lab[1].title}</strong>
                    </span>
                    <Icon name="arrow" size={17} />
                  </a>
                )}
              </div>
            )}
            {part === 2 && (
              <div className="sheet-body quiz-page">
                <div className="paper-label">
                  <Icon name="practice" size={16} /> ATIVIDADE DE FIXAÇÃO
                </div>
                <fieldset>
                  <legend>{lesson.question}</legend>
                  <div className="quiz-choices">
                    {lesson.answers.map((answer, i) => (
                      <label className={`quiz-choice ${choice === i ? 'chosen' : ''}`} key={answer}>
                        <input
                          type="radio"
                          name="resposta"
                          checked={choice === i}
                          onChange={() => {
                            setChoice(i);
                            setChecked(false);
                          }}
                        />
                        <span className="option-letter">{String.fromCharCode(65 + i)}</span>
                        <span>{answer}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                {checked && (
                  <div role="status" className={`feedback ${correct ? 'success' : 'retry'}`}>
                    <strong>{correct ? 'Isso mesmo.' : 'Vale olhar de novo.'}</strong>{' '}
                    {correct ? lesson.explanation : lesson.hint}
                  </div>
                )}
              </div>
            )}
            <div className="sheet-footer">
              <button className="text-link" disabled={part === 0} onClick={() => page(part - 1)}>
                <Icon name="back" size={15} /> Anterior
              </button>
              <span className="folio-count">Página {part + 1} de 3</span>
              {part < 2 ? (
                <a className="btn btn-green" href={lessonHref(lesson.id, part + 1)}>
                  Próxima página <Icon name="arrow" size={16} />
                </a>
              ) : correct ? (
                <button className="btn btn-green" onClick={end}>
                  Concluir atividade <Icon name="check" size={16} />
                </button>
              ) : (
                <button
                  className="btn btn-green"
                  disabled={choice === null || checked}
                  onClick={verify}
                >
                  Verificar resposta <Icon name="check" size={16} />
                </button>
              )}
            </div>
          </>
        )}
      </article>
    </div>
  );
}
