import { useState } from 'react';
import { Icon, type IconName } from '../components/Marks';
import { AskAssistantLink } from '../components/AskAssistantLink';
import type { StageId } from '../content';
import type { AtlasState } from '../learning/useAtlas';
import { planFor, statusLabels } from '../learning/engine';
import { lessonHref, pathHref } from '../navigation';
import {
  addDay,
  fmt,
  grade,
  materials,
  schoolHref,
  shortDate,
  type Act,
  type Campus,
} from './model';
import {
  formats,
  goals,
  rhythmKinds,
  weekday,
  weekdays,
  type Block,
  type Prefs,
  type Rhythm,
} from './community';
import { Badge, Blank, Field, Heading } from './Shared';

const icons: Record<Block['kind'], IconName> = {
  pessoal: 'bookmark',
  entrega: 'pencil',
  aula: 'cap',
  devolutiva: 'notes',
  leitura: 'book',
  pratica: 'practice',
  atlas: 'compass',
  laboratorio: 'flask',
  retomada: 'sprout',
};
function destination(t: Block, atlas: AtlasState) {
  if (t.target === 'livre') return { href: '#/assistente/livre', caption: 'Abrir conversa livre' };
  if (t.target === 'atlas') {
    const stage = t.ref as StageId,
      next = planFor(atlas.state.journeys[stage], stage, atlas.today)[0];
    if (!next)
      return {
        href: pathHref(stage),
        caption: 'Abrir sondagem',
        detail: 'Neste aparelho: comece ou termine as três perguntas da sondagem.',
      };
    return {
      href:
        next.status === 'agendado'
          ? lessonHref(next.skill.lesson, 1)
          : pathHref(stage, (next.status === 'reforcar' ? 'estudar/' : '') + next.skill.id),
      caption: next.status === 'agendado' ? 'Revisitar caderno' : 'Abrir prática indicada',
      detail: `Neste aparelho: ${next.skill.title} · ${statusLabels[next.status]}${next.due ? ' · ' + shortDate(next.due) : ''}.`,
    };
  }
  if (t.target === 'work')
    return {
      href: schoolHref('atividade/' + t.ref),
      caption:
        t.kind === 'devolutiva'
          ? 'Ler devolutiva'
          : t.kind === 'aula'
            ? 'Ver roteiro de aula'
            : 'Abrir atividade',
    };
  const href = materials[t.ref]?.href || '#/cadernos';
  return {
    href: t.target === 'practice' ? href.replace('/observar', '/praticar') : href,
    caption:
      t.kind === 'laboratorio'
        ? 'Abrir bancada'
        : t.target === 'practice'
          ? 'Abrir exercício'
          : 'Abrir material',
  };
}
function Preferences({
  r,
  busy,
  onSave,
  onCancel,
}: {
  r: Rhythm;
  busy: boolean;
  onSave: (p: Prefs, v: { start: string | null; revision: number }) => void;
  onCancel?: () => void;
}) {
  const [p, set] = useState<Prefs>(() => ({
    ...r.prefs,
    minutes: [...r.prefs.minutes],
    subjects: [...r.prefs.subjects],
  }));
  const [version] = useState(() => ({
    start: r.plan?.start || null,
    revision: r.plan?.revision || 0,
  }));
  const total = p.minutes.reduce((sum, x) => sum + x, 0);
  return (
    <form
      className="rhythm-settings"
      onSubmit={(e) => {
        e.preventDefault();
        if (total) onSave(p, version);
      }}
    >
      <header>
        <span className="community-kicker">
          <Icon name="pencil" size={14} /> OFICINA DO PLANO
        </span>
        <h2>Como cabe na sua semana?</h2>
        <p>Escolha o que faz sentido para você. Os prazos da escola continuam valendo.</p>
      </header>
      <div className="rhythm-form-grid">
        <Field label="Meu objetivo">
          <select
            value={p.goal}
            onChange={(e) => set({ ...p, goal: e.target.value as Prefs['goal'] })}
          >
            {Object.entries(goals).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Como prefiro estudar">
          <select
            value={p.format}
            onChange={(e) => set({ ...p, format: e.target.value as Prefs['format'] })}
          >
            {Object.entries(formats).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <fieldset className="rhythm-fieldset">
        <legend>Matérias que quero priorizar</legend>
        <p>Sem seleção, o plano alterna as matérias disponíveis.</p>
        <div className="subject-choices">
          {r.subjects.map((x) => (
            <label key={x}>
              <input
                type="checkbox"
                checked={p.subjects.includes(x)}
                onChange={(e) =>
                  set({
                    ...p,
                    subjects: e.target.checked
                      ? [...p.subjects, x]
                      : p.subjects.filter((s) => s !== x),
                  })
                }
              />
              {x}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="rhythm-fieldset">
        <legend>Tempo disponível por dia</legend>
        <p>Deixe um dia livre ou reserve de 10 a 60 minutos.</p>
        <div className="budget-days">
          {weekdays.map((d, i) => (
            <label key={d}>
              <span>{d.replace('-feira', '')}</span>
              <select
                aria-label={`Tempo: ${d}`}
                value={p.minutes[i]}
                onChange={(e) =>
                  set({
                    ...p,
                    minutes: p.minutes.map((m, j) => (j === i ? Number(e.target.value) : m)),
                  })
                }
              >
                {[0, 10, 15, 20, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>
                    {m ? `${m} min` : 'Livre'}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="rhythm-settings-foot">
        <span>
          <Icon name="clock" size={15} />
          {total ? `${total} min disponíveis por semana` : 'Escolha ao menos um dia de estudo.'}
        </span>
        <div>
          {onCancel && (
            <button type="button" className="text-link" onClick={onCancel}>
              Cancelar
            </button>
          )}
          <button disabled={busy || !total} className="btn btn-green">
            {r.plan ? 'Salvar ajustes' : 'Montar meu plano'} <Icon name="arrow" size={16} />
          </button>
        </div>
      </div>
    </form>
  );
}
function Reservation({
  s,
  busy,
  act,
  onSaved,
}: {
  s: Campus;
  busy: boolean;
  act: Act;
  onSaved: (d: string) => void;
}) {
  const r = s.rhythm!,
    plan = r.plan!,
    days = Array.from({ length: 7 }, (_, i) => addDay(plan.start, i)).filter(
      (d) => d >= s.today && r.prefs.minutes[weekday(d)],
    );
  const [open, show] = useState(false),
    [name, type] = useState(''),
    [ref, material] = useState(r.materials[0]?.ref || ''),
    [day, setDay] = useState(days[0] || ''),
    [minutes, duration] = useState(10);
  if (!open)
    return (
      <button className="reserve-toggle" onClick={() => show(true)}>
        <Icon name="plus" size={16} /> Reservar um bloco meu
      </button>
    );
  return (
    <form
      className="rhythm-settings reserve-form"
      onSubmit={(e) => {
        e.preventDefault();
        void act(
          '/ritmo/reservar',
          {
            start: plan.start,
            revision: plan.revision,
            title: name,
            day,
            ref,
            minutes,
          },
          () => {
            show(false);
            type('');
            onSaved(day);
          },
        );
      }}
    >
      <span className="community-kicker">ESCOLHA PESSOAL</span>
      <h2>Reservar um bloco meu</h2>
      <p>
        Seu bloco fica fixo no dia escolhido. As sugestões ainda não registradas se ajustam ao tempo
        que sobrar.
      </p>
      <div className="rhythm-form-grid">
        <Field label="Nome do meu bloco">
          <input
            required
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(e) => type(e.target.value)}
            placeholder="Ex.: Comparar duas folhas do pátio"
          />
        </Field>
        <Field label="Material da reserva">
          <select value={ref} onChange={(e) => material(e.target.value)}>
            {r.materials.map((m) => (
              <option key={m.ref} value={m.ref}>
                {m.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Dia da reserva">
          <select value={day} onChange={(e) => setDay(e.target.value)}>
            {days.map((d) => (
              <option key={d} value={d}>
                {weekdays[weekday(d)]} · {shortDate(d)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Duração da reserva">
          <select value={minutes} onChange={(e) => duration(Number(e.target.value))}>
            {[10, 15, 20, 30, 45, 60].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="block-actions">
        <button disabled={busy || !day || !ref} className="btn btn-green">
          Guardar reserva
        </button>
        <button type="button" className="text-link" onClick={() => show(false)}>
          Cancelar reserva
        </button>
      </div>
    </form>
  );
}
function LastWeek({ s }: { s: Campus }) {
  const from = addDay(s.today, -7),
    through = addDay(s.today, -1);
  const works = s.works.filter((w) => w.kind !== 'aula' && w.due >= from && w.due <= through),
    ids = new Set(works.map((w) => w.id));
  const receipts = s.attempts.filter((a) => ids.has(a.workId) && a.submitted),
    marked = receipts.filter((a) => a.released);
  const points = marked.reduce((sum, a) => sum + grade(a), 0),
    total = marked.reduce((sum, a) => sum + (works.find((w) => w.id === a.workId)?.total || 0), 0);
  return (
    <div className="week-evidence">
      <span className="community-kicker">
        OLHAR PARA TRÁS · PRAZOS DE {shortDate(from)} A {shortDate(through)}
      </span>
      <dl>
        <div>
          <dt>Participação</dt>
          <dd>
            {works.length
              ? `${receipts.length} de ${works.length} ${works.length === 1 ? 'atividade entregue' : 'atividades entregues'}`
              : 'Sem atividades com prazo nesse período.'}
          </dd>
        </div>
        <div>
          <dt>Desempenho liberado</dt>
          <dd>
            {marked.length
              ? `${fmt(points)} de ${fmt(total)} pontos em ${marked.length} ${marked.length === 1 ? 'devolutiva' : 'devolutivas'}`
              : 'Sem pontuação liberada nesse período.'}
          </dd>
        </div>
      </dl>
    </div>
  );
}
export function PersonalPlan({
  s,
  atlas,
  act,
  busy,
}: {
  s: Campus;
  atlas: AtlasState;
  act: Act;
  busy: boolean;
}) {
  const r = s.rhythm!,
    plan = r.plan,
    tasks = plan?.tasks || [],
    start = plan?.start || s.today;
  const days = Array.from({ length: 7 }, (_, i) => addDay(start, i));
  const [selected, choose] = useState(''),
    [editing, edit] = useState(false);
  const day = days.includes(selected)
    ? selected
    : tasks.find((t) => t.day >= s.today && t.state === 'pendente')?.day || s.today;
  const next = tasks.find((t) => t.day >= s.today && t.state === 'pendente');
  const blocks = tasks.filter((t) => t.day === day),
    checked = tasks.filter((t) => t.state !== 'pendente').length,
    revisits = tasks.filter((t) => t.state === 'rever').length;
  const version = { start: plan?.start || null, revision: plan?.revision || 0 };
  const save = (prefs: Prefs, expected = version) =>
    void act('/ritmo/organizar', { ...expected, prefs }, () => {
      edit(false);
      choose('');
    });
  const mark = (t: Block, state: Block['state']) =>
    void act('/ritmo/marcar', { ...version, task: t.id, state });
  const unplaced = s.works.filter(
    (w) =>
      w.kind !== 'aula' &&
      ['agendada', 'aberta'].includes(w.phase) &&
      w.due <= days[6] &&
      !s.attempts.some((a) => a.workId === w.id && a.submitted) &&
      !tasks.some((t) => t.kind === 'entrega' && t.ref === w.id),
  );
  return (
    <>
      <Heading
        kicker="CADERNETA PESSOAL · ESTUDANTE"
        title="Meu plano de estudos"
        action={
          <div className="personal-ai-actions">
            <AskAssistantLink />
            <a className="btn btn-outline" href="#/assistente/plano">
              Ajustar plano com IA
            </a>
          </div>
        }
      >
        Seu tempo, os prazos da turma e o que você quer aprender.
      </Heading>
      <a className="study-invitation" href={schoolHref('estudo')}>
        <span className="invite-stamp">
          <Icon name="sprout" size={25} />
        </span>
        <span>
          <small>MEU CADERNO DA SEMANA</small>
          <strong>Estudo personalizado</strong>
          <span>Veja quais capítulos retomar e quais aprofundar com novos exercícios.</span>
        </span>
        <b>
          Abrir diagnóstico <Icon name="arrow" size={16} />
        </b>
      </a>
      <section className="rhythm-cover">
        <div>
          <span className="community-kicker">
            <i /> CADERNO DE RITMO <b> / </b> Nº 02
          </span>
          <h2>
            {plan ? `A semana de ${s.me.name}` : 'Uma semana do seu jeito'}
            <span>.</span>
          </h2>
          <p>
            {plan
              ? `${goals[r.prefs.goal]}. ${r.prefs.subjects.length ? 'Mais atenção a ' + r.prefs.subjects.join(' e ') + '.' : 'Um pouco de cada matéria.'}`
              : 'Diga quando pode estudar. Vamos distribuir aulas, entregas, leituras e revisões em blocos possíveis.'}
          </p>
          <span className="rhythm-cover-date">
            <Icon name="calendar" size={16} />
            {shortDate(start)} a {shortDate(days[6])} · 7 dias
          </span>
          {next && (
            <a className="rhythm-next" href={destination(next, atlas).href}>
              <Icon name="arrow" size={16} />
              <span>
                <small>PRÓXIMO BLOCO · {next.minutes} MIN</small>
                <b>{next.title}</b>
              </span>
            </a>
          )}
        </div>
        <figure>
          <img src="/images/ritmo-de-estudos.webp" width="900" height="502" alt="" />
          <figcaption>
            FIG. 02 <i /> Instrumentos de estudo
          </figcaption>
        </figure>
      </section>
      {!s.classes.length ? (
        <Blank title="Ainda não há uma turma vinculada.">
          Peça à coordenação para conferir seu vínculo. O Atlas continua disponível na mesa de
          estudos.
        </Blank>
      ) : (
        <>
          {plan && (
            <div className="rhythm-toolbar">
              <div>
                <Icon name="target" size={20} />
                <span>
                  <b>
                    {checked} de {tasks.length}
                  </b>{' '}
                  blocos registrados
                  {revisits > 0 && ` · ${revisits} para retomar`}
                </span>
                {tasks.length > 0 && (
                  <progress aria-label="Blocos registrados" value={checked} max={tasks.length} />
                )}
              </div>
              <div>
                {!editing && (
                  <button className="btn btn-outline" onClick={() => edit(true)}>
                    <Icon name="pencil" size={15} /> Ajustar meu ritmo
                  </button>
                )}
                <button
                  className="text-link"
                  disabled={busy || editing}
                  onClick={() => save(r.prefs)}
                >
                  Reorganizar blocos
                </button>
              </div>
            </div>
          )}
          {(!plan || editing) && (
            <Preferences
              r={r}
              busy={busy}
              onSave={save}
              onCancel={plan ? () => edit(false) : undefined}
            />
          )}
          {plan && (
            <>
              <section className="rhythm-board">
                <header>
                  <span className="community-kicker">
                    <Icon name="calendar" size={14} /> FOLHA DA SEMANA
                  </span>
                  <h2>Dia a dia</h2>
                </header>
                <div className="rhythm-days" role="group" aria-label="Escolher dia do plano">
                  {days.map((d) => {
                    const list = tasks.filter((t) => t.day === d);
                    return (
                      <button key={d} aria-pressed={d === day} onClick={() => choose(d)}>
                        <small>{weekdays[weekday(d)].slice(0, 3)}</small>
                        <strong>{d.slice(8)}</strong>
                        <span>
                          {d === s.today
                            ? 'Hoje'
                            : list.length
                              ? `${list.length} ${list.length === 1 ? 'bloco' : 'blocos'}`
                              : 'Livre'}
                        </span>
                        <span className="sr-only">
                          {' '}
                          · {weekdays[weekday(d)]}, {shortDate(d)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="rhythm-day-head">
                  <h3>
                    {weekdays[weekday(day)]} <span>· {shortDate(day)}</span>
                  </h3>
                  <span>
                    <Icon name="clock" size={15} />
                    {blocks.reduce((a, t) => a + t.minutes, 0)} min no plano
                  </span>
                </div>
                <div className="rhythm-blocks">
                  {blocks.map((t, i) => {
                    const dest = destination(t, atlas),
                      w = t.target === 'work' ? s.works.find((w) => w.id === t.ref) : null;
                    return (
                      <article
                        key={t.id}
                        className={
                          'rhythm-block block-' +
                          t.kind +
                          (t.state !== 'pendente' ? ' registered' : '')
                        }
                      >
                        <span className="rhythm-index">{String(i + 1).padStart(2, '0')}</span>
                        <div>
                          <div className="block-byline">
                            <span>
                              <Icon name={icons[t.kind]} size={14} />
                              {rhythmKinds[t.kind]}
                            </span>
                            <span>{t.minutes} min</span>
                            {t.state !== 'pendente' && (
                              <Badge tone={t.state === 'rever' ? 'gold' : 'sage'}>
                                {t.delivered
                                  ? 'Entrega registrada'
                                  : t.state === 'rever'
                                    ? 'Para retomar'
                                    : 'Concluído'}
                              </Badge>
                            )}
                          </div>
                          <h3>{t.title}</h3>
                          <p>{t.instruction}</p>
                          <p className="block-reason">
                            <b>Por que entrou?</b> {t.why}
                          </p>
                          {dest.detail && <p className="block-local">{dest.detail}</p>}
                          {t.kind === 'entrega' && w?.phase === 'encerrada' && !t.delivered && (
                            <p>
                              O prazo já passou. Reorganize os blocos para atualizar sua semana.
                            </p>
                          )}
                          <div className="block-actions">
                            <a className="btn btn-outline" href={dest.href}>
                              {dest.caption}
                              <Icon name="arrow" size={14} />
                            </a>
                            {t.state === 'pendente' ? (
                              <>
                                <button
                                  className="text-link"
                                  disabled={busy}
                                  onClick={() => mark(t, 'feito')}
                                >
                                  <Icon name="check" size={15} /> Concluir bloco
                                </button>
                                <button
                                  className="text-link"
                                  disabled={busy}
                                  onClick={() => mark(t, 'rever')}
                                >
                                  Preciso retomar
                                </button>
                              </>
                            ) : (
                              !t.delivered && (
                                <button
                                  className="text-link"
                                  disabled={busy}
                                  onClick={() => mark(t, 'pendente')}
                                >
                                  Desfazer registro
                                </button>
                              )
                            )}
                          </div>
                          {t.state === 'rever' && (
                            <small className="block-feedback">
                              {tasks.some((x) => x.follow === t.id)
                                ? `Nova tentativa reservada para ${shortDate(tasks.find((x) => x.follow === t.id)!.day)}.`
                                : 'Sua dúvida ficou registrada para a próxima organização com tempo disponível.'}
                            </small>
                          )}
                          {t.kind === 'pessoal' && t.state === 'pendente' && (
                            <button
                              className="text-link release-reserve"
                              disabled={busy}
                              onClick={() =>
                                void act('/ritmo/reservar', {
                                  ...version,
                                  remove: t.id,
                                })
                              }
                            >
                              Retirar reserva do plano
                            </button>
                          )}
                          <a
                            className="block-question"
                            href={schoolHref(
                              'conversas/' + (w ? 'duvida-' + w.id : 'prof-' + t.classId),
                            )}
                          >
                            <Icon name="talk" size={14} /> Perguntar a um professor
                          </a>
                        </div>
                      </article>
                    );
                  })}
                  {!blocks.length && (
                    <Blank
                      icon="sun"
                      title={
                        r.prefs.minutes[weekday(day)]
                          ? 'Dia sem blocos programados.'
                          : 'Dia livre no seu ritmo.'
                      }
                    >
                      Selecione outro dia ou ajuste seu tempo disponível.
                    </Blank>
                  )}
                </div>
              </section>
              <Reservation s={s} busy={busy} act={act} onSaved={choose} />
              {!!unplaced.length && (
                <aside className="rhythm-advice">
                  <b>Prazos que não couberam nos blocos</b>
                  <p>O tempo reservado não muda o prazo de entrega.</p>
                  {unplaced.map((w) => (
                    <a key={w.id} href={schoolHref('atividade/' + w.id)}>
                      {w.title} · {shortDate(w.due)} <Icon name="arrow" size={14} />
                    </a>
                  ))}
                </aside>
              )}
              <details className="rhythm-explainer">
                <summary>Como este plano se adapta?</summary>
                <LastWeek s={s} />
                <p>
                  O plano começa no dia em que é montado e cobre sete dias. “Reorganizar blocos”
                  considera novas publicações, notas já liberadas, seu objetivo e os minutos
                  disponíveis. Preserva o que você registrou. Uma entrega confirmada conclui o bloco
                  correspondente; concluir um bloco não entrega uma atividade.
                </p>
                <p>
                  “Preciso retomar” procura outro dia disponível para a mesma ideia. Falta de
                  entrega e correção pendente não contam como nota baixa. O plano fica na sua conta;
                  as tentativas do Atlas continuam neste navegador.
                </p>
              </details>
            </>
          )}
          {!!r.history.length && (
            <aside className="rhythm-history">
              <b>Semanas anteriores</b>
              {r.history.map((h) => (
                <span key={h.start}>
                  {shortDate(h.start)} a {shortDate(addDay(h.start, 6))} · {h.done} de {h.total}{' '}
                  blocos registrados
                </span>
              ))}
            </aside>
          )}
        </>
      )}
      <p className="school-context-note">
        <Icon name="map" size={16} /> Para combinar o estudo livre com seu histórico de devolutivas,
        <a className="text-link" href="#/trilha">
          planeje uma trilha com IA
        </a>
        . Os blocos desta semana não mudam.
      </p>
    </>
  );
}
