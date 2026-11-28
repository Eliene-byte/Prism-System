import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Marks';
import { Back, Heading } from './Shared';
import { schoolHref, shortDate, type Campus } from './model';
import { comparisons, modes, type Comparison, type Series, type Step } from './study-model';
import { useSchoolFeed } from './useSchoolFeed';
import { topics } from '../assistant/study';
import { useStudyAction } from './useStudyAction';
import { StudyAlert } from './WeeklyStudy';

function Feedback({ q }: { q: Step }) {
  const open = q.kind === 'aberta',
    right = !open && q.answer === q.correct;
  return (
    <div className={'study-feedback ' + (right ? 'feedback-correct' : '')} role="status">
      <span className="study-eyebrow">
        <Icon name={open ? 'pencil' : right ? 'check' : 'lamp'} size={15} />
        {open
          ? 'REFERÊNCIA PARA COMPARAR'
          : right
            ? q.independent
              ? 'ACERTO SEM PISTA'
              : 'ACERTO COM PISTA'
            : q.answer === 'nao-sei'
              ? 'VAMOS CONSTRUIR A RESPOSTA'
              : 'VAMOS REVER O RACIOCÍNIO'}
      </span>
      {!open && <strong>Resposta: {q.choices[q.correct!]}</strong>}
      <p>{q.solution}</p>
    </div>
  );
}
function Question({
  q,
  number,
  busy,
  doStep,
}: {
  q: Step;
  number: number;
  busy: boolean;
  doStep: (action: string, data?: Record<string, unknown>) => void;
}) {
  const [answer, setAnswer] = useState<string | number | null>(null),
    sent = q.answer !== null,
    open = q.kind === 'aberta';
  const [compare, setCompare] = useState<Comparison | ''>('');
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (number > 1) h.current?.focus({ preventScroll: false });
  }, [number]);
  return (
    <div className="practice-sheet">
      <header>
        <span className="study-eyebrow">
          {open
            ? 'ESCREVER E COMPARAR'
            : number === 1
              ? 'PONTO DE PARTIDA'
              : 'SEGUNDA INVESTIGAÇÃO'}
        </span>
        <span>{String(number).padStart(2, '0')} / 03</span>
      </header>
      <h2 ref={h} tabIndex={-1} id="question-prompt">
        {q.prompt}
      </h2>
      {!sent ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (answer !== null) doStep('responder', { answer });
          }}
        >
          {open ? (
            <label className="practice-writing">
              <span>Minha explicação</span>
              <textarea
                required
                maxLength={2400}
                rows={4}
                value={typeof answer === 'string' ? answer : ''}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Descreva seu raciocínio. Não é preciso usar as mesmas palavras da referência."
              />
            </label>
          ) : (
            <fieldset className="practice-choices">
              <legend className="sr-only">Escolha sua resposta</legend>
              {q.choices.map((v, i) => (
                <label key={i} className={answer === i ? 'chosen' : ''}>
                  <input
                    type="radio"
                    name="practice-answer"
                    checked={answer === i}
                    value={i}
                    onChange={() => setAnswer(i)}
                  />
                  <span aria-hidden="true">{String.fromCharCode(65 + i)}</span>
                  {v}
                </label>
              ))}
              <label className={'unsure ' + (answer === 'nao-sei' ? 'chosen' : '')}>
                <input
                  type="radio"
                  name="practice-answer"
                  checked={answer === 'nao-sei'}
                  onChange={() => setAnswer('nao-sei')}
                />
                Ainda não sei resolver
              </label>
            </fieldset>
          )}
          {q.hint && (
            <p className="practice-hint" role="status">
              <Icon name="lamp" size={18} />
              <span>
                <b>Pista</b> {q.hint}
              </span>
            </p>
          )}
          <div className="practice-actions">
            <button
              type="submit"
              className="btn btn-green"
              disabled={busy || answer === null || (typeof answer === 'string' && !answer.trim())}
            >
              {open ? 'Guardar e comparar' : 'Conferir resposta'} <Icon name="arrow" size={15} />
            </button>
            {!q.hint && (
              <button
                type="button"
                className="text-link"
                disabled={busy}
                onClick={() => doStep('pista')}
              >
                <Icon name="lamp" size={15} /> Preciso de uma pista
              </button>
            )}
          </div>
        </form>
      ) : (
        <>
          <div className="practice-receipt">
            <small>{open ? 'MINHA EXPLICAÇÃO' : 'MINHA ESCOLHA'}</small>
            <p>
              {open
                ? q.answer
                : typeof q.answer === 'number'
                  ? q.choices[q.answer]
                  : 'Ainda não sei resolver'}
            </p>
          </div>
          <Feedback q={q} />
          {open ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (compare) doStep('comparar', { comparison: compare });
              }}
            >
              <fieldset className="study-comparison">
                <legend>Como sua explicação se compara à referência?</legend>
                <p>
                  Compare as ideias, não as palavras. Aqui você faz sua própria leitura, sem nota
                  automática.
                </p>
                {(Object.keys(comparisons) as Comparison[]).map((k) => (
                  <label key={k}>
                    <input
                      type="radio"
                      name="comparison"
                      checked={compare === k}
                      onChange={() => setCompare(k)}
                    />
                    {comparisons[k]}
                  </label>
                ))}
              </fieldset>
              <button className="btn btn-green" disabled={busy || !compare}>
                Concluir treino <Icon name="check" size={15} />
              </button>
            </form>
          ) : (
            <>
              <p className="practice-next-note">
                {number === 2
                  ? 'Agora é sua vez de explicar a ideia com suas palavras.'
                  : q.independent
                    ? 'Você resolveu sem pista. A próxima questão pede aplicar a ideia em outro contexto.'
                    : 'A próxima questão retoma a base com um passo menor.'}
              </p>
              <button disabled={busy} className="btn btn-green" onClick={() => doStep('avancar')}>
                Próxima questão <Icon name="arrow" size={15} />
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
function Closing({ series }: { series: Series }) {
  const topic = topics.find((t) => t.chapter === series.chapter && t.label === series.focus);
  const obj = series.steps.filter((q) => q.kind === 'objetiva'),
    reflection = series.steps.at(-1)!.comparison;
  return (
    <section className="practice-closing">
      <span className="study-eyebrow">
        <Icon name="check" size={16} /> REGISTRO INDIVIDUAL · {shortDate(series.finished!)}
      </span>
      <h2>Treino concluído</h2>
      <p>
        {series.needsReview
          ? 'Guarde o que ainda merece outra tentativa. Você pode reler a resolução ou experimentar a outra modalidade na sua trilha.'
          : 'Você resolveu as objetivas sem pista e reconheceu a ideia central na sua explicação. Aplique-a agora em outro problema do capítulo.'}
      </p>
      <dl>
        <div>
          <dt>Objetivas sem pista</dt>
          <dd>
            {obj.filter((q) => q.independent).length} de {obj.length}
          </dd>
        </div>
        <div>
          <dt>Objetivas com pista e acerto</dt>
          <dd>{obj.filter((q) => q.hint && q.answer === q.correct).length}</dd>
        </div>
        <div>
          <dt>Minha autoavaliação</dt>
          <dd>{reflection && comparisons[reflection]}</dd>
        </div>
      </dl>
      <details className="practice-recap">
        <summary>Rever minhas três respostas e resoluções</summary>
        {series.steps.map((q, i) => (
          <article key={i}>
            <h3>
              {i + 1}. {q.prompt}
            </h3>
            <p>
              <b>Minha resposta:</b>{' '}
              {typeof q.answer === 'number'
                ? q.choices[q.answer]
                : q.answer === 'nao-sei'
                  ? 'Ainda não sei resolver'
                  : q.answer}
            </p>
            {q.hint && (
              <p>
                <b>Pista consultada:</b> {q.hint}
              </p>
            )}
            <Feedback q={q} />
          </article>
        ))}
      </details>
      <a className="btn btn-green" href={schoolHref('edicao/' + series.editionId)}>
        Voltar à minha trilha <Icon name="arrow" size={15} />
      </a>
      {topic && (
        <p>
          <a className="text-link" href={'#/assistente/' + topic.id}>
            <Icon name="spark" size={15} /> Revisar este foco no assistente
          </a>
        </p>
      )}
    </section>
  );
}
export function GuidedPractice({ s, id }: { s: Campus; id: string }) {
  const feed = useSchoolFeed<Series>('/estudo/serie?id=' + encodeURIComponent(id), s.me.id, 30000),
    v = feed.data;
  const m = useStudyAction<Series>(s.me.id, feed.refresh);
  return (
    <>
      <Back to={v ? 'edicao/' + v.editionId : 'estudo'}>Voltar à trilha</Back>
      <Heading
        title={v ? modes[v.mode] : 'Treino individual'}
        kicker="ESTUDO PERSONALIZADO · PRÁTICA GUIADA"
      >
        {v ? `${v.title} · ${v.focus}` : 'Consultando sua ficha…'}
      </Heading>
      <StudyAlert error={feed.error || m.error} refresh={feed.refresh} />
      {v && (
        <div className="practice-layout">
          <aside className="practice-margin">
            <span className="study-eyebrow">MEU ROTEIRO</span>
            <ol>
              {['Resolver', 'Aplicar', 'Explicar'].map((label, i) => (
                <li
                  key={label}
                  aria-current={!v.finished && i === v.steps.length - 1 ? 'step' : undefined}
                  className={v.steps[i]?.answer != null ? 'done' : ''}
                >
                  <span>
                    {v.steps[i]?.answer != null ? <Icon name="check" size={14} /> : i + 1}
                  </span>
                  {label}
                </li>
              ))}
            </ol>
            <p>
              <Icon name="bookmark" size={16} /> Cada resposta conferida fica na sua conta. Pode
              sair e continuar depois.
            </p>
            <small>Treino privado. Não é entrega de atividade nem entra no boletim.</small>
          </aside>
          {v.finished ? (
            <Closing series={v} />
          ) : (
            <Question
              key={v.id + ':' + v.steps.length}
              q={v.steps.at(-1)!}
              number={v.steps.length}
              busy={m.busy}
              doStep={(action, data) =>
                void m.run('passo', { id: v.id, version: v.version, action, ...data }, feed.accept)
              }
            />
          )}
        </div>
      )}
    </>
  );
}
