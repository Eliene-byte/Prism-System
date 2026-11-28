import { useState } from 'react';
import { Icon } from '../components/Marks';
import { MaterialSequence } from './MaterialSequence';
import { ItemInsights } from './ItemInsights';
import { Back, Badge, Blank, Box, Field, Heading, ResourceLink } from './Shared';
import {
  className,
  fmt,
  grade,
  kinds,
  personName,
  phases,
  roster,
  schoolHref,
  shortDate,
  staff,
  type Act,
  type Answer,
  type Attempt,
  type Campus,
  type Work,
} from './model';
function PrintSheet({ s, w }: { s: Campus; w: Work }) {
  return (
    <section className="print-sheet">
      <header>
        <b>Sistema Prisma</b> · {s.school.name} · {className(s, w.classId)}
      </header>
      <h1>{w.title}</h1>
      <p>
        {kinds[w.kind]} · {shortDate(w.opens)} a {shortDate(w.due)} · {w.total} pontos possíveis
      </p>
      <p>Estudante: ______________________________________ Data: __________</p>
      <p>{w.plan}</p>
      {w.items.map((q, i) => (
        <article key={q.id}>
          <h2>
            {i + 1}. {q.prompt} ({q.points} pt.)
          </h2>
          {q.kind === 'objetiva' ? (
            <ol type="A">
              {q.choices.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ol>
          ) : (
            <div className="writing-lines" />
          )}
        </article>
      ))}
    </section>
  );
}
function StudentSheet({ s, w, act, busy }: { s: Campus; w: Work; act: Act; busy: boolean }) {
  const a = s.attempts.find((a) => a.studentId === s.me.id && a.workId === w.id);
  const [answers, setAnswers] = useState<Answer[]>(
      a?.answers.length === w.count ? [...a.answers] : Array(w.count).fill(null),
    ),
    [warn, setWarn] = useState(''),
    [confirm, setConfirm] = useState(false),
    [saved, setSaved] = useState(false);
  const ready =
    answers.length === w.count &&
    answers.every((x) => x !== null && (typeof x !== 'string' || x.trim().length > 0));
  const change = (i: number, x: Answer) => {
    setAnswers((p) => p.map((v, j) => (j === i ? x : v)));
    setSaved(false);
    setConfirm(false);
    setWarn('');
  };
  const send = (submit: boolean) => {
    if (submit && !ready) {
      setWarn('Responda a todas as questões antes de entregar.');
      return;
    }
    if (submit && !confirm) {
      setConfirm(true);
      return;
    }
    void act('/responder', { workId: w.id, answers, submit }, () => {
      setSaved(!submit);
      setConfirm(false);
    });
  };
  if (w.phase === 'agendada')
    return (
      <Blank icon="calendar" title="A atividade ainda não abriu.">
        As questões ficam disponíveis em {shortDate(w.opens)}.
      </Blank>
    );
  if (w.phase === 'encerrada' && !a?.submitted)
    return (
      <Blank title="O período de entrega terminou.">
        Consulte o professor para combinar os próximos passos.
      </Blank>
    );
  if (a?.submitted)
    return (
      <Box
        title={a.released ? 'Sua devolutiva' : 'Entrega registrada'}
        label="PROTOCOLO DO ESTUDANTE"
      >
        <div className="delivery-receipt">
          <span className="school-seal">
            <Icon name="check" size={25} />
          </span>
          <div>
            <h3>
              {a.released
                ? `${fmt(grade(a))} de ${w.total} pontos`
                : 'Aguardando devolutiva docente.'}
            </h3>
            <p>
              Entrega em {shortDate(a.submitted)}.{' '}
              {a.released
                ? 'Correção liberada pela equipe.'
                : 'As respostas enviadas não podem mais ser alteradas.'}
            </p>
            {a.released && a.note && <blockquote>{a.note}</blockquote>}
          </div>
        </div>
        {w.items.map((q, i) => (
          <div className="response-copy" key={q.id}>
            <small>
              QUESTÃO {i + 1} · {q.skill}
            </small>
            <h3>{q.prompt}</h3>
            <p>
              <b>Sua resposta:</b>{' '}
              {q.kind === 'objetiva' ? q.choices[Number(a.answers[i])] : String(a.answers[i] || '')}
            </p>
            {a.released && a.itemNotes?.[i] && (
              <p className="item-note">
                <b>Comentário do professor:</b> {a.itemNotes[i]}
              </p>
            )}
            {a.released && q.explanation && (
              <p>
                <b>Explicação após a devolutiva:</b> {q.explanation}
              </p>
            )}
            {a.released && (
              <Badge>
                {fmt(a.earned[i] ?? 0)} / {q.points} pt.
              </Badge>
            )}
          </div>
        ))}
      </Box>
    );
  return (
    <Box title="Meu caderno de respostas" label="ENTREGA INDIVIDUAL">
      {w.items.map((q, i) => (
        <fieldset className="work-question" key={q.id}>
          <legend>
            <small>
              QUESTÃO {String(i + 1).padStart(2, '0')} · {q.points} PT.
            </small>
            {q.prompt}
          </legend>
          {q.kind === 'objetiva' ? (
            <div className="school-choices">
              {q.choices.map((c, j) => (
                <label key={c} className={answers[i] === j ? 'chosen' : ''}>
                  <input
                    type="radio"
                    name={'work-' + q.id}
                    checked={answers[i] === j}
                    onChange={() => change(i, j)}
                  />
                  <span>{String.fromCharCode(65 + j)}.</span>
                  {c}
                </label>
              ))}
            </div>
          ) : (
            <Field label={`Resposta escrita da questão ${i + 1}`}>
              <textarea
                rows={4}
                maxLength={4000}
                value={String(answers[i] ?? '')}
                onChange={(e) => change(i, e.target.value)}
                placeholder="Registre o seu raciocínio…"
              />
            </Field>
          )}
        </fieldset>
      ))}
      <div className="work-actions">
        {warn && (
          <p role="alert" className="inline-alert">
            {warn}
          </p>
        )}
        {saved && <p role="status">Rascunho salvo na escola. Você pode voltar antes do prazo.</p>}
        {confirm && (
          <p>Confirma a entrega? Depois de enviar, não será possível alterar as respostas.</p>
        )}
        <div>
          <button
            className="btn btn-outline"
            disabled={busy}
            onClick={() => (confirm ? setConfirm(false) : send(false))}
          >
            {confirm ? 'Continuar respondendo' : 'Salvar minhas respostas'}
          </button>
          <button className="btn btn-green" disabled={busy} onClick={() => send(true)}>
            {confirm ? 'Confirmar entrega' : 'Entregar atividade'}
            <Icon name="check" size={16} />
          </button>
        </div>
      </div>
    </Box>
  );
}
function Review({
  a,
  w,
  s,
  act,
  busy,
}: {
  a: Attempt;
  w: Work;
  s: Campus;
  act: Act;
  busy: boolean;
}) {
  const [marks, setMarks] = useState(a.earned.map((n) => (n === null ? '' : String(n)))),
    [note, setNote] = useState(a.note),
    [itemNotes, setItemNotes] = useState<string[]>(a.itemNotes || w.items.map(() => ''));
  return (
    <details className="review-dossier">
      <summary>
        <span className="roster-initial">{personName(s, a.studentId)[0]}</span>
        <span>
          <strong>{personName(s, a.studentId)}</strong>
          <small>Entrega · {shortDate(a.submitted!)}</small>
        </span>
        <Badge tone={a.released ? 'sage' : 'gold'}>
          {a.released ? 'Devolvida' : 'Corrigir entrega'}
        </Badge>
      </summary>
      <form
        className="review-form"
        onSubmit={(e) => {
          e.preventDefault();
          void act('/devolver', {
            workId: w.id,
            studentId: a.studentId,
            earned: marks.map((n) => (n === '' ? null : Number(n))),
            note,
            itemNotes,
          });
        }}
      >
        {w.items.map((q, i) => (
          <div className="review-item" key={q.id}>
            <small>
              QUESTÃO {i + 1} · {q.skill}
            </small>
            <h3>{q.prompt}</h3>
            <p>
              <b>Resposta:</b>{' '}
              {q.kind === 'objetiva' ? q.choices[Number(a.answers[i])] : String(a.answers[i])}
            </p>
            <p className="rubric">
              <b>Critério:</b> {q.guide}
            </p>
            {q.kind === 'objetiva' || a.released ? (
              <Badge>
                {fmt(a.earned[i] ?? 0)} / {q.points} pt.
                {q.kind === 'objetiva' ? ' · correção objetiva' : ''}
              </Badge>
            ) : (
              <Field label={`Pontos da questão ${i + 1} (até ${q.points})`}>
                <input
                  type="number"
                  min={0}
                  max={q.points}
                  step="0.5"
                  required
                  value={marks[i]}
                  onChange={(e) => setMarks((p) => p.map((x, j) => (i === j ? e.target.value : x)))}
                />
              </Field>
            )}
            {a.released ? (
              a.itemNotes?.[i] && (
                <p className="item-note">
                  <b>Comentário sobre a resposta:</b> {a.itemNotes[i]}
                </p>
              )
            ) : (
              <Field label={`Comentário da questão ${i + 1} (opcional)`}>
                <textarea
                  maxLength={500}
                  rows={2}
                  value={itemNotes[i]}
                  onChange={(e) =>
                    setItemNotes((notes) => notes.map((n, j) => (i === j ? e.target.value : n)))
                  }
                />
              </Field>
            )}
          </div>
        ))}
        {a.released ? (
          <div className="released-note">
            <b>
              Devolutiva liberada · {fmt(grade(a))} / {w.total}
            </b>
            <p>{a.note || 'Sem comentário adicional.'}</p>
          </div>
        ) : (
          <div className="review-release">
            <Field label="Comentário ao estudante e à família">
              <textarea
                rows={2}
                maxLength={3000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            <button disabled={busy} className="btn btn-green">
              Liberar devolutiva <Icon name="check" size={16} />
            </button>
            <small>
              A nota e o comentário serão visíveis aos vinculados. Esta liberação é definitiva.
            </small>
          </div>
        )}
      </form>
    </details>
  );
}
export function Assignment({ s, w, act, busy }: { s: Campus; w: Work; act: Act; busy: boolean }) {
  const team = staff(s.me),
    sub = s.attempts.filter((a) => a.workId === w.id && a.submitted),
    pupils = roster(s, w.classId);
  const [ask, setAsk] = useState(false);
  const canPrint = w.kind === 'aula' || w.items.length > 0;
  return (
    <>
      <Back to="agenda">Voltar à agenda</Back>
      <Heading
        kicker={`${kinds[w.kind].toLocaleUpperCase('pt-BR')} · ${className(s, w.classId).toLocaleUpperCase('pt-BR')}`}
        title={w.title}
        action={
          canPrint && (
            <button className="btn btn-outline" onClick={() => window.print()}>
              <Icon name="book" size={16} /> Imprimir enunciado
            </button>
          )
        }
      />
      <section className="assignment-intro">
        <div className="assignment-facts">
          <Badge>{phases[w.phase]}</Badge>
          <span>
            <Icon name="calendar" size={15} />
            {shortDate(w.opens)} a {shortDate(w.due)}
          </span>
          {w.kind !== 'aula' && (
            <span>
              {w.count} {w.count === 1 ? 'questão' : 'questões'} · {w.total} pt.
            </span>
          )}
        </div>
        <p>{w.plan}</p>
        <ResourceLink id={w.resource} />
        {s.me.role === 'estudante' && (
          <a className="block-question" href={schoolHref('conversas/duvida-' + w.id)}>
            <Icon name="talk" size={15} /> Perguntar a um professor
          </a>
        )}
        {team && (
          <div className="assignment-tools">
            <a className="text-link" href={schoolHref('reutilizar/' + w.id)}>
              <Icon name="layers" size={15} /> Reutilizar planejamento
            </a>
            {canPrint && (
              <a className="text-link" href={schoolHref('projetar/' + w.id)}>
                <Icon name="monitor" size={15} /> Projetar para a turma
              </a>
            )}
            {w.phase === 'rascunho' && (
              <a href={schoolHref('planejar/' + w.id)} className="btn btn-green">
                <Icon name="pencil" size={15} /> Editar e publicar
              </a>
            )}
            {!ask && w.phase !== 'encerrada' && (
              <button className="text-link" onClick={() => setAsk(true)}>
                {w.phase === 'rascunho' ? 'Descartar rascunho' : 'Encerrar publicação'}
              </button>
            )}
            {ask && (
              <>
                <span>
                  {w.phase === 'rascunho'
                    ? 'Descartar definitivamente este rascunho?'
                    : 'Impedir novas entregas desta publicação?'}
                </span>
                <button className="btn btn-outline" onClick={() => setAsk(false)}>
                  Manter
                </button>
                <button
                  className="btn btn-danger"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      w.phase === 'rascunho' ? '/descartar' : '/encerrar',
                      { id: w.id },
                      () => {
                        setAsk(false);
                        if (w.phase === 'rascunho') location.hash = schoolHref('agenda');
                      },
                    )
                  }
                >
                  Confirmar
                </button>
              </>
            )}
          </div>
        )}
      </section>
      <MaterialSequence steps={w.sequence} />
      {w.kind !== 'aula' &&
        (team ? (
          <>
            <Box title="Instrumento de avaliação" label="VIA DOCENTE">
              {w.items.map((q, i) => (
                <details className="bank-detail" key={q.id}>
                  <summary>
                    <span>
                      <small>
                        QUESTÃO {i + 1} · {q.points} PT. · {q.skill}
                      </small>
                      <strong>{q.prompt}</strong>
                    </span>
                  </summary>
                  <div>
                    {q.kind === 'objetiva' && (
                      <p>
                        <b>Alternativa correta:</b> {q.choices[q.correct!]}
                      </p>
                    )}
                    <p>
                      <b>Critério:</b> {q.guide}
                    </p>
                  </div>
                </details>
              ))}
            </Box>
            {w.phase !== 'rascunho' && (
              <div className="campus-section-gap">
                <ItemInsights w={w} attempts={sub} />
                <Box title="Entregas da turma" label={`${sub.length} DE ${pupils.length} ENTREGAS`}>
                  {sub.map((a) => (
                    <Review key={a.studentId} a={a} s={s} w={w} act={act} busy={busy} />
                  ))}
                  {pupils
                    .filter((p) => !sub.some((a) => a.studentId === p.id))
                    .map((p) => (
                      <div className="pending-person" key={p.id}>
                        <span>{p.name}</span>
                        <small>Sem entrega</small>
                      </div>
                    ))}
                  {!pupils.length && <Blank title="Ainda não há estudantes vinculados à turma." />}
                </Box>
              </div>
            )}
          </>
        ) : s.me.role === 'estudante' ? (
          <StudentSheet key={w.id} w={w} s={s} act={act} busy={busy} />
        ) : (
          <Box title="Devolutivas da família" label="VÍNCULOS AUTORIZADOS">
            {pupils.map((p) => {
              const a = sub.find((a) => a.studentId === p.id);
              return (
                <div className="record-line" key={p.id}>
                  <div>
                    <strong>{p.name}</strong>
                    <p>
                      {a?.released
                        ? a.note || 'Correção finalizada.'
                        : a?.submitted
                          ? 'Atividade entregue; aguardando devolutiva.'
                          : 'Ainda não há entrega.'}
                    </p>
                  </div>
                  {a?.released && (
                    <Badge>
                      {fmt(grade(a))} / {w.total} pontos
                    </Badge>
                  )}
                </div>
              );
            })}
          </Box>
        ))}
      {canPrint && <PrintSheet s={s} w={w} />}
    </>
  );
}
