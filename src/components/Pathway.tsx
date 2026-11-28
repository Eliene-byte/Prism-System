import { useEffect, useRef, useState } from 'react';
import { getBook, getLesson, getStage, stages, type StageId } from '../content';
import { findSkill, stageSkills, type Item, type Skill } from '../learning/curriculum';
import {
  answered,
  displayDay,
  independent,
  mapped,
  planFor,
  reviewDate,
  statusLabels,
  type Journey,
  type Stop,
} from '../learning/engine';
import { labs } from '../learning/experiments';
import type { AtlasState } from '../learning/useAtlas';
import {
  labHref,
  lessonHref,
  navigate,
  pathHref,
  preferredStage,
  type Route,
  type StageFilter,
} from '../navigation';
import { Icon, type IconName } from './Marks';
import { PageHeading } from './ReadingRoom';

type PathProps = { atlas: AtlasState; stage: StageId };
function StagePicker({ stage }: { stage: StageId }) {
  return (
    <label className="atlas-stage">
      <span>Etapa do percurso</span>
      <span className="select-field">
        <select value={stage} onChange={(e) => navigate(pathHref(e.target.value as StageId))}>
          {stages.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <Icon name="down" size={14} />
      </span>
    </label>
  );
}
function Plate({ stage }: { stage: StageId }) {
  return (
    <figure
      className="atlas-plate"
      aria-label="Ilustração de um caminho que atravessa o rio e sobe até um cume."
    >
      <div className="plate-top">
        <span>ATLAS PRISMA</span>
        <i />
        CARTA {getStage(stage).number}
      </div>
      <img src="/images/atlas-percurso.webp" width="900" height="603" alt="" />
      <figcaption>
        <span>Fig. 01</span> Carta de percurso <i />
      </figcaption>
    </figure>
  );
}
function Principle({
  icon,
  no,
  title,
  children,
}: {
  icon: IconName;
  no: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <article className="atlas-principle">
      <span className="principle-head">
        <Icon name={icon} size={23} />
        <small>ESTAÇÃO {no}</small>
      </span>
      <h3>{title}</h3>
      <p>{children}</p>
    </article>
  );
}
function reason(stop: Stop, answer: number) {
  switch (stop.status) {
    case 'revisar':
      return 'Chegou o dia de retomar esta ideia com uma questão de revisão.';
    case 'retomar':
      return 'Sua tentativa ficou guardada. Continue do ponto em que parou.';
    case 'reforcar':
      return answer === -1
        ? 'Você marcou “Ainda não sei” na sondagem. Comece pela explicação e aplique a ideia.'
        : 'A resposta inicial sugere retomar esta ideia antes de seguir.';
    case 'aplicar':
      return 'Você acertou na sondagem. Experimente usar a ideia em outra situação.';
    case 'agendado':
      return `Você já praticou. A próxima questão fica disponível em ${displayDay(stop.due!)}.`;
  }
}
const stopAction = (s: Stop) =>
  s.status === 'revisar'
    ? 'Fazer revisão'
    : s.status === 'retomar'
      ? 'Continuar prática'
      : s.status === 'agendado'
        ? 'Ver registro'
        : s.status === 'reforcar'
          ? 'Estudar esta ideia'
          : 'Abrir prática';
const stopHref = (s: Stop) =>
  pathHref(s.skill.stage, (s.status === 'reforcar' ? 'estudar/' : '') + s.skill.id);
export function Pathway({
  atlas,
  route,
  profile,
}: {
  atlas: AtlasState;
  route: Route;
  profile: StageFilter;
}) {
  const study = route.detail.startsWith('estudar/');
  const skill = findSkill(study ? route.detail.slice(8) : route.detail);
  const stage = skill?.stage || preferredStage(route.stage, atlas.state.current, profile);
  const journey = atlas.state.journeys[stage];
  if (study && skill && mapped(journey, stage)) return <StudyStation skill={skill} />;
  if (skill && journey && mapped(journey, stage))
    return <Practice key={`${stage}-${skill.id}`} skill={skill} journey={journey} atlas={atlas} />;
  if (route.detail === 'sondagem' && journey && !mapped(journey, stage))
    return <Checkpoint key={stage} stage={stage} atlas={atlas} journey={journey} />;
  const plan = planFor(journey, stage, atlas.today),
    first = plan[0];
  const begin = () => {
    atlas.dispatch({ type: 'start', stage, day: atlas.today });
    navigate(pathHref(stage, 'sondagem'));
  };
  return (
    <div className="atlas-page">
      <PageHeading
        kicker="ATLAS DE APRENDIZAGEM"
        title="Meu percurso"
        description="Um roteiro que muda com suas respostas, não com o número de páginas abertas."
      >
        <StagePicker stage={stage} />
      </PageHeading>
      <section className="atlas-folio" aria-labelledby="atlas-folio-title">
        <div className="atlas-intro">
          <span className="atlas-kicker">
            <Icon name="compass" size={16} />
            {first ? 'PRÓXIMA PARADA' : 'PONTO DE PARTIDA'}
          </span>
          <h2 id="atlas-folio-title">
            {first
              ? first.status === 'agendado'
                ? 'Por hoje, percurso em dia.'
                : first.skill.title
              : 'Por onde começar?'}
          </h2>
          <p>
            {first
              ? reason(first, journey!.answers[first.skill.id])
              : journey
                ? `Você já registrou ${answered(journey, stage)} de 3 respostas. Pode continuar sem começar do zero.`
                : 'Responda a três perguntas da sua etapa. Elas ajudam a escolher o que estudar primeiro, o que praticar e quando voltar.'}
          </p>
          <div className="atlas-folio-actions">
            {first ? (
              <a
                className="btn btn-green"
                href={
                  first.status === 'agendado' ? lessonHref(first.skill.lesson, 1) : stopHref(first)
                }
              >
                {first.status === 'agendado' ? 'Revisitar o caderno' : stopAction(first)}
                <Icon name="arrow" size={16} />
              </a>
            ) : (
              <button className="btn btn-green" onClick={begin}>
                {journey ? 'Continuar sondagem' : 'Começar sondagem'}
                <Icon name="arrow" size={16} />
              </button>
            )}
            <span>
              <Icon name={first ? 'flag' : 'clock'} size={15} />
              {first ? statusLabels[first.status] : '3 perguntas · sem nota'}
            </span>
          </div>
        </div>
        <Plate stage={stage} />
      </section>
      {first && journey ? (
        <section className="atlas-stations">
          <div className="atlas-section-title">
            <div>
              <span className="paper-label">ITINERÁRIO INDIVIDUAL</span>
              <h2>Paradas do percurso</h2>
            </div>
            <span className="folio-tag">{plan.length} habilidades</span>
          </div>
          <ol className="stop-list">
            {plan.map((stop, i) => {
              const skill = stop.skill,
                choice = journey.answers[skill.id];
              return (
                <li className={`stop-row stop-${stop.status}`} key={skill.id}>
                  <span className="station-number">{String(i + 1).padStart(2, '0')}</span>
                  <article>
                    <div className="stop-meta">
                      <span className="ink-stamp">{statusLabels[stop.status]}</span>
                      <span>{getBook(skill.lesson).discipline}</span>
                    </div>
                    <h3>{skill.title}</h3>
                    <p>{reason(stop, choice)}</p>
                    <details className="station-detail">
                      <summary>Por que esta parada?</summary>
                      <p>
                        <b>Na sondagem:</b>{' '}
                        {choice === -1 ? 'Ainda não sei.' : skill.items[0].choices[choice]}{' '}
                        {skill.items[0].explanation}
                      </p>
                      <a href={lessonHref(skill.lesson, 1)} className="text-link">
                        <Icon name="book" size={14} />
                        {getLesson(skill.lesson).title}
                      </a>
                    </details>
                  </article>
                  <a
                    className="btn btn-outline"
                    href={stopHref(stop)}
                    aria-label={`${stopAction(stop)}: ${skill.title}`}
                  >
                    {stopAction(stop)}
                    <Icon name="right" size={15} />
                  </a>
                </li>
              );
            })}
          </ol>
        </section>
      ) : (
        <section className="atlas-stations">
          <div className="atlas-section-title">
            <div>
              <span className="paper-label">LEGENDA DO ATLAS</span>
              <h2>Como o roteiro é traçado</h2>
            </div>
          </div>
          <div className="atlas-principles">
            <Principle no="01" icon="compass" title="Encontrar o ponto de partida">
              Você pode dizer “Ainda não sei”. Isso ajuda a escolher por onde começar.
            </Principle>
            <Principle no="02" icon="pencil" title="Experimentar uma ideia">
              Uma nova situação mostra o que você consegue resolver. Peça uma pista se precisar.
            </Principle>
            <Principle no="03" icon="calendar" title="Voltar depois">
              A primeira revisão chega em um dia com apoio ou em três dias sem pista na primeira
              tentativa.
            </Principle>
          </div>
        </section>
      )}
      {stage === 'infantil' && (
        <p className="field-footnote">
          <Icon name="person" size={16} /> Educação Infantil: leia em voz alta, ofereça objetos e
          deixe a criança apontar. Não use o percurso para classificar crianças.
        </p>
      )}
    </div>
  );
}
function BackToPath({ stage }: { stage: StageId }) {
  return (
    <a className="text-link path-back" href={pathHref(stage)}>
      <Icon name="back" size={16} /> Voltar ao percurso
    </a>
  );
}
function Question({
  item,
  choice,
  onChange,
  locked = [],
  allowUnknown = false,
}: {
  item: Item;
  choice: number | null;
  onChange: (n: number) => void;
  locked?: number[];
  allowUnknown?: boolean;
}) {
  const choices = allowUnknown ? [...item.choices, 'Ainda não sei.'] : item.choices;
  return (
    <fieldset className="atlas-question">
      <legend>{item.prompt}</legend>
      {item.tiles && (
        <div
          className="shape-tiles"
          aria-label={item.tiles
            .map(
              (v) =>
                ({
                  '●': 'círculo',
                  '▲': 'triângulo',
                  '★': 'estrela',
                  '■': 'quadrado',
                  '?': 'qual vem agora?',
                })[v] || v,
            )
            .join(', ')}
          role="img"
        >
          {item.tiles.map((tile, i) => (
            <span aria-hidden="true" key={i}>
              {tile}
            </span>
          ))}
        </div>
      )}
      <div className="quiz-choices">
        {choices.map((text, i) => {
          const n = i === 3 ? -1 : i;
          return (
            <label
              key={text}
              className={`quiz-choice ${choice === n ? 'chosen' : ''} ${locked.includes(n) ? 'tried' : ''} ${n === -1 ? 'unknown-option' : ''}`}
            >
              <input
                type="radio"
                name="atlas-choice"
                checked={choice === n}
                disabled={locked.includes(n)}
                onChange={() => onChange(n)}
              />
              <span className="option-letter" aria-hidden="true">
                {n < 0 ? '?' : String.fromCharCode(65 + i)}
              </span>
              <span>
                {text}
                {locked.includes(n) && <small>Já tentada</small>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
function Checkpoint({ stage, journey, atlas }: PathProps & { journey: Journey }) {
  const list = stageSkills(stage),
    n = answered(journey, stage),
    skill = list[n];
  const [choice, select] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [n]);
  function confirm() {
    if (choice === null) return;
    atlas.dispatch({
      type: 'checkpoint',
      skillId: skill.id,
      answer: choice,
      day: atlas.today,
    });
    select(null);
    if (n === list.length - 1) navigate(pathHref(stage));
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }
  return (
    <div className="atlas-page focus-page">
      <BackToPath stage={stage} />
      <div className="field-sheet">
        <div className="field-bar">
          <span>
            <Icon name="compass" size={17} /> SONDAGEM INICIAL
          </span>
          <span>{getStage(stage).name}</span>
        </div>
        <div className="field-inner">
          <div className="step-track" aria-hidden="true">
            {list.map((s, i) => (
              <i className={i <= n ? 'filled' : ''} key={s.id} />
            ))}
          </div>
          <h1 id="page-title" className="question-title" tabIndex={-1} ref={heading}>
            Pergunta {n + 1} de {list.length}
          </h1>
          <p className="question-topic">
            {skill.title}
            {stage === 'infantil' ? ' · Com a mediação de um adulto' : ''}
          </p>
          <Question item={skill.items[0]} choice={choice} onChange={select} allowUnknown />
          <div className="field-footer">
            <span>Sem nota. Escolha o que pensa agora.</span>
            <button className="btn btn-green" disabled={choice === null} onClick={confirm}>
              {n === list.length - 1 ? 'Ver meu roteiro' : 'Registrar e continuar'}
              <Icon name="arrow" size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
function StudyStation({ skill }: { skill: Skill }) {
  const lesson = getLesson(skill.lesson),
    book = getBook(skill.lesson);
  return (
    <div className="atlas-page">
      <BackToPath stage={skill.stage} />
      <PageHeading
        kicker="PARADA DE ESTUDO"
        title={skill.title}
        description={`${getStage(skill.stage).name} · ${book.discipline}`}
      />
      <div className="practice-spread">
        <article className="field-sheet">
          <div className="field-bar">
            <span>
              <Icon name="book" size={16} /> LEITURA FOCADA
            </span>
            <span>Caderno {book.number}</span>
          </div>
          <div className="field-inner focused-lesson">
            <h2>A ideia em poucas linhas</h2>
            <p>{skill.teaching}</p>
            <aside>
              <span className="paper-label">
                <Icon name="lamp" size={15} /> UM EXEMPLO
              </span>
              <p>{skill.example}</p>
            </aside>
            <a className="btn btn-green" href={pathHref(skill.stage, skill.id)}>
              Aplicar o que estudei <Icon name="arrow" size={16} />
            </a>
          </div>
        </article>
        <aside className="field-margin">
          <span className="paper-label">
            <Icon name="books" size={15} /> MATERIAL DE APOIO
          </span>
          <h2>{lesson.title}</h2>
          <p>Abra o caderno se quiser conhecer o contexto desta ideia.</p>
          <a className="text-link" href={lessonHref(skill.lesson, 1)}>
            Ler o caderno <Icon name="arrow" size={14} />
          </a>
          {skill.lab && (
            <div className="margin-lab">
              <span className="paper-label">
                <Icon name="flask" size={15} /> EXPERIMENTE TAMBÉM
              </span>
              <a className="text-link" href={labHref(skill.lab)}>
                {labs[skill.lab].title}
                <Icon name="arrow" size={14} />
              </a>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
function Practice({
  skill,
  journey,
  atlas,
}: {
  skill: Skill;
  journey: Journey;
  atlas: AtlasState;
}) {
  const { dispatch, today } = atlas;
  const rounds = journey.rounds[skill.id] || [],
    round = rounds.at(-1),
    due = reviewDate(rounds),
    roundIndex = rounds.length - 1;
  const [choice, select] = useState<number | null>(null);
  useEffect(() => {
    dispatch({ type: 'open', skillId: skill.id, day: today });
  }, [dispatch, skill.id, today]);
  if (!round) return <p role="status">Preparando a prática…</p>;
  const item = skill.items[round.item],
    hasSupport = round.hint || round.tries.length > 0;
  const showHint = () =>
    dispatch({
      type: 'hint',
      skillId: skill.id,
      round: roundIndex,
      day: today,
    });
  const submit = () => {
    if (choice !== null) {
      dispatch({
        type: 'answer',
        skillId: skill.id,
        round: roundIndex,
        answer: choice,
        day: today,
      });
      select(null);
    }
  };
  return (
    <div className="atlas-page">
      <BackToPath stage={skill.stage} />
      <PageHeading
        kicker={round.item === 1 ? 'OFICINA DE PRÁTICA' : 'REVISÃO ESPAÇADA'}
        title={skill.title}
        description={`${getStage(skill.stage).name} · ${getBook(skill.lesson).discipline}`}
      />
      <div className="practice-spread">
        <section className="field-sheet">
          <div className="field-bar">
            <span>
              <Icon name={round.finished ? 'check' : 'pencil'} size={17} />
              {round.finished ? 'REGISTRO DA PARADA' : 'QUESTÃO DO PERCURSO'}
            </span>
            <span>{round.item === 1 ? 'Aplicação' : `Revisão ${roundIndex}`}</span>
          </div>
          <div className="field-inner">
            {round.finished ? (
              <div className="round-result" role="status">
                <span className="field-seal">
                  <Icon name="flag" size={28} />
                </span>
                <h2>Prática registrada.</h2>
                <p>{item.explanation}</p>
                <dl className="result-facts">
                  <div>
                    <dt>Como foi</dt>
                    <dd>
                      {independent(round) ? 'Primeira tentativa, sem pista' : 'Resolução com apoio'}
                    </dd>
                  </div>
                  <div>
                    <dt>Próxima revisão</dt>
                    <dd>{displayDay(due!)}</dd>
                  </div>
                </dl>
                <a className="btn btn-green" href={pathHref(skill.stage)}>
                  Ver meu roteiro <Icon name="arrow" size={16} />
                </a>
              </div>
            ) : (
              <>
                <Question item={item} choice={choice} onChange={select} locked={round.tries} />
                {hasSupport && (
                  <div className="feedback retry" role="status">
                    <strong>{round.tries.length ? 'Tente outro caminho.' : 'Uma pista.'}</strong>{' '}
                    {skill.hint}
                  </div>
                )}
                <div className="field-footer">
                  {!hasSupport ? (
                    <button className="text-link" onClick={showHint}>
                      <Icon name="lamp" size={15} />
                      Pedir uma pista
                    </button>
                  ) : (
                    <span>
                      {round.tries.length}{' '}
                      {round.tries.length === 1 ? 'tentativa registrada' : 'tentativas registradas'}
                    </span>
                  )}
                  <button className="btn btn-green" disabled={choice === null} onClick={submit}>
                    Conferir resposta <Icon name="check" size={16} />
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
        <aside className="field-margin">
          <span className="paper-label">
            <Icon name="book" size={15} /> MARGEM DO CADERNO
          </span>
          <h2>Material de consulta</h2>
          {!hasSupport ? (
            <>
              <p>
                Tente explicar sua escolha antes de consultar. Se abrir o apoio, a resolução ficará
                registrada como uma prática com consulta.
              </p>
              <button className="text-link" onClick={showHint}>
                Abrir material de apoio <Icon name="book" size={14} />
              </button>
            </>
          ) : (
            <>
              <p>{skill.teaching}</p>
              <a className="text-link" href={lessonHref(skill.lesson, 1)}>
                Ler o caderno <Icon name="arrow" size={14} />
              </a>
              {skill.lab && (
                <div className="margin-lab">
                  <span className="paper-label">
                    <Icon name="flask" size={15} /> EXPERIÊNCIA LIGADA
                  </span>
                  <a className="text-link" href={labHref(skill.lab)}>
                    {labs[skill.lab].title}
                    <Icon name="arrow" size={14} />
                  </a>
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
