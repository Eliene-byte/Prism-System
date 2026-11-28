import { useState } from 'react';
import { Icon, type IconName } from '../components/Marks';
import { AskAssistantLink } from '../components/AskAssistantLink';
import { pathHref } from '../navigation';
import { Back, Blank, Field, Heading } from './Shared';
import { addDay, fmt, materials, schoolHref, shortDate, type Campus } from './model';
import { weekday, weekdays } from './community';
import { useSchoolFeed } from './useSchoolFeed';
import { useStudyAction } from './useStudyAction';
import {
  bands,
  modes,
  type Band,
  type ChapterRow,
  type Edition,
  type Mode,
  type StudyDesk,
  type Unit,
} from './study-model';
import films from './study-films.json';

const plateImages: Record<string, string> = {
  medidas: 'compasso.webp',
  folhas: 'folhagem.webp',
  asas: 'borboleta.webp',
  terra: 'globo.webp',
  luz: 'prisma-optico.svg',
  coluna: 'coluna.webp',
};
const bandIcons: Record<Band, IconName> = {
  'sem-indicio': 'clock',
  reforcar: 'sprout',
  consolidar: 'pencil',
  ampliar: 'flag',
};
export function StudyAlert({ error, refresh }: { error?: string; refresh: () => Promise<void> }) {
  return error ? (
    <div className="study-alert" role="alert">
      {error}{' '}
      <button className="text-link" onClick={() => void refresh()}>
        Consultar novamente
      </button>
    </div>
  ) : null;
}
function BandLabel({ band }: { band: Band }) {
  return (
    <span className={'study-label label-' + band}>
      <Icon name={bandIcons[band]} size={14} />
      {bands[band]}
    </span>
  );
}
const points = (got: number, max: number) =>
  max ? `${fmt(got)} de ${fmt(max)} pontos` : 'Sem pontos liberados';
const counter = (n: number) => String(n).padStart(2, '0');
const percent = (n: number, total: number) => (total ? Math.round((n * 100) / total) : 0);
function Measure({
  name,
  n,
  total,
  caption,
}: {
  name: string;
  n: number;
  total: number;
  caption: string;
}) {
  return (
    <div className="study-measure">
      <strong>
        {name}
        {total > 0 && <b>{fmt((n * 100) / total)}%</b>}
      </strong>
      <span>{caption}</span>
      <div aria-hidden="true" className={'measure-rule' + (!total ? ' no-data' : '')}>
        <i style={{ width: percent(n, total) + '%' }} />
      </div>
    </div>
  );
}
function ChapterReport({ r }: { r: ChapterRow }) {
  return (
    <details className="chapter-report">
      <summary>
        <span className="chapter-tab" aria-hidden="true">
          <Icon name="book" size={20} />
        </span>
        <span className="report-chapter-title">
          <small>
            {r.subject} · {r.className}
          </small>
          <strong>{r.title}</strong>
        </span>
        <BandLabel band={r.band} />
        <Icon name="down" size={17} />
      </summary>
      <div className="chapter-report-body">
        <div className="chapter-report-numbers">
          <Measure
            name="Participação"
            n={r.delivered}
            total={r.lists.length}
            caption={`${r.delivered} de ${r.lists.length} entregues`}
          />
          <Measure name="Desempenho" n={r.got} total={r.max} caption={points(r.got, r.max)} />
        </div>
        {r.questions > 0 && (
          <p>
            {r.questions} {r.questions === 1 ? 'questão devolvida' : 'questões devolvidas'}:{' '}
            {r.full} com pontuação integral, {r.partial} parcial e {r.zero} sem pontos.
          </p>
        )}
        {r.skills.length > 0 && (
          <ul className="study-skill-list">
            {r.skills.map((s, i) => (
              <li key={i}>
                {s.name}{' '}
                <b>
                  {fmt(s.got)} / {fmt(s.max)}
                </b>
              </li>
            ))}
          </ul>
        )}
        <p>
          <b>O que isso sugere?</b> {r.why}
        </p>
        <ul className="study-source-list">
          {r.lists.map((l) => (
            <li key={l.id}>
              <span>
                {l.place === 'simulado'
                  ? 'Simulado'
                  : l.place === 'casa'
                    ? 'Lista de casa'
                    : 'Lista de sala'}{' '}
                · {l.released ? 'Devolvida' : l.submitted ? 'Aguardando correção' : 'Sem entrega'}
              </span>
              <a className="text-link" href={schoolHref('atividade/' + l.id)}>
                {l.title} <Icon name="diagonal" size={13} />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
const freeStudy = 'Treinar um capítulo por conta própria';
// The report already ranks chapters. Do not rerank them in the browser or present this live
// recommendation as the contents of an edition that the student generated earlier.
function entryFor({ report, previousEnrolment }: StudyDesk): {
  title: string;
  reason: string;
  chapter?: ChapterRow;
} {
  if (previousEnrolment)
    return {
      title: 'Sua turma mudou',
      reason:
        'A trilha deste período ficou na turma anterior. Você ainda pode estudar por conta própria.',
    };
  const chapter = report.eligible
    ? report.rows.find((row) => row.chapter && row.focusLabel)
    : undefined;
  if (chapter?.focusLabel) return { title: chapter.focusLabel, reason: chapter.why, chapter };
  if (!report.rows.length)
    return report.kind === 'simulado'
      ? {
          title: 'Sem questões para este treino',
          reason: 'Escolha outro simulado ou um capítulo para praticar por conta própria.',
        }
      : {
          title: 'Nenhuma lista encerrada na semana anterior.',
          reason:
            'A trilha usa as listas encerradas de segunda a domingo da semana anterior. Enquanto espera uma devolutiva, você pode estudar por conta própria.',
        };
  if (!report.totals.released)
    return {
      title: 'Ainda falta a devolutiva',
      reason:
        'A trilha começa quando a escola devolve ao menos uma questão. Uma lista ainda não corrigida não conta como erro.',
    };
  return {
    title: 'Falta associar um capítulo',
    reason:
      'A escola ainda não associou as questões a um capítulo de treino. Enquanto isso, escolha um capítulo por conta própria.',
  };
}
export function WeeklyStudy({ s, exam = '' }: { s: Campus; exam?: string }) {
  const feed = useSchoolFeed<StudyDesk>(
      '/estudo' + (exam ? '?simulado=' + encodeURIComponent(exam) : ''),
      s.me.id,
      30000,
    ),
    d = feed.data;
  const mutate = useStudyAction<{ id: string }>(s.me.id, feed.refresh);
  const r = d?.report,
    tot = r?.totals,
    stage = s.classes[0]?.stage || 'finais';
  const entry = d ? entryFor(d) : undefined;
  const source = entry?.chapter?.lists.find((list) => list.released);
  return (
    <div className="weekly-desk">
      <Back to="ritmo">Voltar ao meu plano</Back>
      <header className="diagnosis-heading">
        <h1 id="page-title">Estudo personalizado.</h1>
        {r && (
          <p>
            {exam ? (
              <>
                Pós-simulado: <strong id="study-report-title">{r.title}</strong>. Pontos da escola,
                não uma estimativa de nota do Enem.
              </>
            ) : (
              <span id="study-report-title">
                Listas de sala e de casa encerradas de {shortDate(r.from)} a{' '}
                {shortDate(r.through).replace(/\.$/, '')}.
              </span>
            )}
          </p>
        )}
        <AskAssistantLink />
      </header>
      <StudyAlert error={feed.error || mutate.error} refresh={feed.refresh} />
      {!d || !r || !tot || !entry ? (
        !feed.error && <p role="status">Consultando as listas da turma…</p>
      ) : (
        <>
          {d.exams.length > 0 && (
            <div className="study-origin">
              <Field label="Origem da recomendação">
                <select
                  value={exam}
                  onChange={(e) => {
                    location.hash = schoolHref(
                      'estudo' + (e.target.value ? '/' + e.target.value : ''),
                    );
                  }}
                >
                  <option value="">Listas da semana anterior</option>
                  {d.exams.map((x) => (
                    <option key={x.id} value={x.id}>
                      Pós-simulado · {x.title} · {shortDate(x.due)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}
          <section className="recommendation" aria-labelledby="recommended-focus">
            <div className="recommendation-top">
              <div>
                {entry.chapter && (
                  <p className="recommendation-chapter">
                    <Icon name="book" size={17} />
                    {entry.chapter.title}
                  </p>
                )}
                <h2 id="recommended-focus">{entry.title}</h2>
                <p>{entry.reason}</p>
                {source && (
                  <p className="recommendation-source">
                    Ver devolutiva:{' '}
                    <a href={schoolHref('atividade/' + source.id)}>{source.title}</a>
                  </p>
                )}
                <div className="recommendation-action">
                  {d.edition ? (
                    <a className="study-primary" href={schoolHref('edicao/' + d.edition.id)}>
                      Abrir minha trilha
                    </a>
                  ) : r.eligible && !d.previousEnrolment ? (
                    <button
                      className="study-primary"
                      disabled={mutate.busy}
                      onClick={() =>
                        void mutate.run('criar', { period: r.key, exam: exam || null }, (x) => {
                          location.hash = schoolHref('edicao/' + x.id);
                        })
                      }
                    >
                      Gerar minha trilha
                    </button>
                  ) : (
                    <a
                      className="study-primary"
                      href={s.classes.length ? schoolHref('praticar') : pathHref(stage)}
                    >
                      {s.classes.length ? freeStudy : 'Praticar no Atlas enquanto isso'}
                    </a>
                  )}
                  {d.edition && (
                    <span>A trilha guardada mantém a indicação do dia em que você a gerou.</span>
                  )}
                </div>
              </div>
              {entry.chapter && (
                <img
                  className="recommendation-art"
                  width="180"
                  height="156"
                  src={'/images/' + plateImages[entry.chapter.chapter]}
                  alt=""
                />
              )}
            </div>
            <aside className="weekly-scorecard" aria-label="Resumo das evidências">
              <Measure
                name="Participação"
                n={tot.submitted}
                total={tot.assigned}
                caption={
                  tot.assigned
                    ? `${tot.submitted} de ${tot.assigned} ${tot.assigned === 1 ? 'atividade entregue' : 'atividades entregues'}`
                    : 'Nenhuma lista encerrada'
                }
              />
              <Measure
                name="Desempenho liberado"
                n={tot.got}
                total={tot.max}
                caption={points(tot.got, tot.max)}
              />
              {tot.released > 0 && (
                <small>
                  {tot.released === 1 ? '1 devolutiva.' : `${tot.released} devolutivas.`} Nas
                  questões corrigidas: {tot.full} com pontuação integral, {tot.partial} parcial e{' '}
                  {tot.zero} sem pontos.
                </small>
              )}
            </aside>
          </section>
          {!!r.rows.length && (
            <section className="study-report-list">
              <header>
                <h2>De onde vem a indicação</h2>
              </header>
              <p className="study-muted">
                Abra um capítulo para conferir as listas e a pontuação por habilidade.
              </p>
              {r.rows.map((x) => (
                <ChapterReport key={x.classId + ':' + x.chapter} r={x} />
              ))}
            </section>
          )}
          <details className="study-method">
            <summary>Como interpretar a recomendação?</summary>
            <p>
              O Prisma usa regras próprias. Menos de 60% dos pontos liberados sugere retomar o
              capítulo; de 60% a menos de 90%, consolidar; a partir de 90%, ampliar. Esses sinais
              ajudam a escolher a próxima atividade, não são um rótulo de domínio.
            </p>
            <p>
              O foco considera as habilidades devolvidas, e não só a média. Para ordenar os
              capítulos também pesam participação, matéria escolhida e necessidade de retomar um
              treino anterior. Sem nota, o capítulo fica como exploração. Correções posteriores
              atualizam este diagnóstico, mas não reescrevem uma trilha que você já gerou.
            </p>
          </details>
          {s.classes.length > 0 && (d.edition || (r.eligible && !d.previousEnrolment)) && (
            <div className="independent-practice">
              <Icon name="pencil" size={19} />
              <div>
                <a href={schoolHref('praticar')}>{freeStudy}</a>
                <p>Você escolhe a habilidade e o tipo de treino.</p>
              </div>
            </div>
          )}
          {(!!d.history.length || d.edition) && (
            <section className="study-archive">
              <h2>Edições e treinos guardados</h2>
              <a className="text-link" href={schoolHref('arquivo')}>
                Consultar arquivo completo
              </a>
              {d.history.map((h) => (
                <a key={h.id} href={schoolHref('edicao/' + h.id)}>
                  <Icon name="bookmark" size={15} /> {h.title} · {shortDate(h.week)}{' '}
                  <Icon name="right" size={14} />
                </a>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function Film({ chapter }: { chapter: string }) {
  const film = films[chapter as keyof typeof films];
  return film ? (
    <div className="study-film">
      <h4>{film.title}</h4>
      <video
        controls
        playsInline
        preload="metadata"
        aria-label={film.title + ' · demonstração sem áudio'}
        poster={'/filmes/' + chapter + '.webp'}
        src={'/filmes/' + chapter + '.webm'}
      >
        <track
          kind="captions"
          srcLang="pt-BR"
          label="Português · descrição das cenas"
          src={'/filmes/' + chapter + '.vtt'}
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
  ) : null;
}
function Replay({
  u,
  busy,
  save,
}: {
  u: Unit;
  busy: boolean;
  save: (u: Unit, a: string | number) => void;
}) {
  const [value, setValue] = useState<string | number | null>(null);
  const r = u.recall;
  if (!r) return null;
  const render = (v: number | string | null) => (typeof v === 'number' ? r.choices[v] : v);
  return (
    <details className="unit-recall">
      <summary>Refazer uma questão já devolvida</summary>
      <div>
        <small>DA MINHA LISTA · {r.title}</small>
        <h4>{r.prompt}</h4>
        {r.receipt ? (
          <div className="recall-receipt" role="status">
            <p>
              <b>Minha nova tentativa:</b> {render(r.answer)}
            </p>
            <p>
              <b>Na entrega anterior:</b> {render(r.receipt.answer)} ·{' '}
              {points(r.receipt.got, r.receipt.max)}.
            </p>
            {r.receipt.note && (
              <p>
                <b>Comentário docente da lista:</b> {r.receipt.note}
              </p>
            )}
            <p>
              Compare o que mudou no seu raciocínio. A nova tentativa é privada e não recebeu nota.
            </p>
          </div>
        ) : (
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              if (value !== null) save(u, value);
            }}
          >
            <p>
              Resolva de novo, antes de consultar o que você entregou. Nada é reenviado ao
              professor.
            </p>
            {r.kind === 'aberta' ? (
              <Field label="Minha nova tentativa">
                <textarea
                  rows={3}
                  maxLength={2400}
                  required
                  value={value ?? ''}
                  onChange={(e) => setValue(e.target.value)}
                />
              </Field>
            ) : (
              <fieldset className="study-comparison">
                <legend>Minha nova alternativa</legend>
                {r.choices.map((v, i) => (
                  <label key={i}>
                    <input
                      type="radio"
                      name={'refazer-' + u.id}
                      checked={value === i}
                      onChange={() => setValue(i)}
                    />
                    {v}
                  </label>
                ))}
              </fieldset>
            )}
            <button
              disabled={busy || value === null || (typeof value === 'string' && !value.trim())}
              className="btn btn-outline"
            >
              Comparar com minha entrega
            </button>
          </form>
        )}
      </div>
    </details>
  );
}
function UnitSheet({
  u,
  index,
  busy,
  start,
  mark,
  retry,
}: {
  u: Unit;
  index: number;
  busy: boolean;
  start: (u: Unit, mode: Mode) => void;
  mark: (u: Unit) => void;
  retry: (u: Unit, a: string | number) => void;
}) {
  const [material, select] = useState<'leitura' | 'filme'>(
    u.first === 'filme' ? 'filme' : 'leitura',
  );
  const [showMedia, setShowMedia] = useState(false);
  const lab = ({ medidas: 'horta', terra: 'rotacao' } as Record<string, string>)[u.chapter];
  const trains = (
    <div className="unit-trains">
      <span className="study-eyebrow">PRATICAR · DUAS MODALIDADES</span>
      <div className="study-train-options">
        {([u.route, u.route === 'desafio' ? 'essencial' : 'desafio'] as Mode[]).map((m, i) => {
          const started = u.series.find((s) => s.mode === m);
          const label = started?.finished
            ? 'Rever treino'
            : started
              ? 'Continuar treino'
              : 'Começar treino';
          return (
            <div key={m} className={'study-train-card ' + (!i ? 'recommended' : '')}>
              <small>
                {!i ? (u.choice ? 'SUA ESCOLHA' : 'INDICADO PARA VOCÊ') : 'OUTRO CAMINHO'}
              </small>
              <h4>
                <Icon name={m === 'desafio' ? 'flag' : 'sprout'} size={19} />
                {modes[m]}
              </h4>
              <p>
                {m === 'desafio'
                  ? 'Transfira a ideia para um problema novo e justifique sua escolha.'
                  : 'Reconstrua a ideia passo a passo e explique com suas palavras.'}
              </p>
              <button
                className={!i ? 'btn btn-green' : 'btn btn-outline'}
                disabled={busy}
                onClick={() => start(u, m)}
              >
                {label}
                <span className="sr-only">
                  {' '}
                  · {modes[m]} · {u.title}
                </span>
                <Icon name="arrow" size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
  return (
    <article className="unit-sheet">
      <header>
        <span className="unit-number">{counter(index + 1)}</span>
        <div>
          <span className="study-eyebrow">
            {u.day
              ? `${weekdays[weekday(u.day)]} · ${shortDate(u.day)}`
              : 'QUANDO PUDER · SEM DIA DISPONÍVEL'}
          </span>
          <h3>{u.title}</h3>
          <small>
            {u.subject} · {u.className}
          </small>
        </div>
        <img src={'/images/' + plateImages[u.chapter]} width="104" height="84" alt="" />
      </header>
      <div className="unit-content">
        <div className="unit-rationale">
          {u.choice ? (
            <span className="study-label">Prática livre</span>
          ) : (
            <BandLabel band={u.band} />
          )}
          <h4>Foco: {u.focus}</h4>
          <p>{u.why}</p>
          <small>
            {u.choice
              ? 'Sem nota ou entrega da turma.'
              : `Na montagem: ${u.delivered}/${u.assigned} entregues · ${points(u.got, u.max)}.`}
          </small>
        </div>
        {u.first === 'pratica' && trains}
        <details className="unit-material" onToggle={(ev) => setShowMedia(ev.currentTarget.open)}>
          <summary>
            <Icon name="book" size={17} /> {u.reviewed ? 'Material revisado' : 'Estudar o material'}{' '}
            <span>Resumo, caderno e filme</span>
            <Icon name="down" size={14} />
          </summary>
          <div>
            <div
              className="study-material-tabs"
              role="group"
              aria-label={'Formato do material · ' + u.title}
            >
              <button aria-pressed={material === 'leitura'} onClick={() => select('leitura')}>
                Leitura
              </button>
              <button aria-pressed={material === 'filme'} onClick={() => select('filme')}>
                Filme de caderno
              </button>
            </div>
            {material === 'leitura' ? (
              <div className="unit-reading">
                <h4>Em poucas linhas</h4>
                <p>{u.summary}</p>
                <a
                  className="text-link"
                  href={materials[u.chapter].href.replace('/observar', '/compreender')}
                >
                  Ler o capítulo ilustrado <Icon name="diagonal" size={14} />
                </a>
                {lab && (
                  <a className="text-link" href={materials[lab].href}>
                    Testar na bancada <Icon name="flask" size={14} />
                  </a>
                )}
              </div>
            ) : showMedia ? (
              <Film chapter={u.chapter} />
            ) : null}
            <button
              className="text-link"
              aria-pressed={u.reviewed}
              disabled={busy}
              onClick={() => mark(u)}
            >
              <Icon name="check" size={15} />{' '}
              {u.reviewed ? 'Desfazer revisão do material' : 'Marcar material como revisado'}
            </button>
          </div>
        </details>
        {u.first !== 'pratica' && trains}
        <Replay u={u} busy={busy} save={retry} />
        {!!u.sources.length && (
          <details className="unit-sources">
            <summary>Rever as listas que deram origem ao treino</summary>
            {u.sources.map((w) => (
              <a key={w.id} href={schoolHref('atividade/' + w.id)} className="text-link">
                {w.title} <Icon name="diagonal" size={14} />
              </a>
            ))}
          </details>
        )}
      </div>
    </article>
  );
}
export function SavedEdition({ s, id }: { s: Campus; id: string }) {
  const feed = useSchoolFeed<Edition>(
      '/estudo/edicao?id=' + encodeURIComponent(id),
      s.me.id,
      30000,
    ),
    e = feed.data;
  const mutate = useStudyAction<{ id: string }>(s.me.id, feed.refresh);
  const [filter, setFilter] = useState('');
  const dates = [...new Set(e?.units.map((u) => u.day || 'livre'))];
  return (
    <>
      <Back to={'estudo' + (e?.exam ? '/' + e.exam : '')}>Voltar ao diagnóstico</Back>
      <Heading
        kicker="ESTUDO PERSONALIZADO · EDIÇÃO GUARDADA"
        title={
          e?.kind === 'livre'
            ? 'Minha prática livre'
            : e?.kind === 'simulado'
              ? 'Meu estudo pós-simulado'
              : 'Minha trilha da semana'
        }
      >
        {e?.kind === 'livre'
          ? `Habilidade escolhida por você em ${shortDate(e.created)}.`
          : e
            ? `${e.kind === 'simulado' ? e.title + ' · ' : ''}Semana de ${shortDate(e.week)} a ${shortDate(addDay(e.week, 6))}. As indicações ficam como estavam em ${shortDate(e.created)}, mesmo que cheguem novas correções.`
            : 'Lendo sua edição…'}
      </Heading>
      <StudyAlert error={feed.error || mutate.error} refresh={feed.refresh} />
      {e && (
        <>
          <div className="study-edition-strip">
            <Icon name="notes" size={22} />
            <div>
              <strong>
                {e.units.filter((u) => u.series.some((x) => x.finished)).length} de {e.units.length}{' '}
                capítulos com treino concluído
              </strong>
              <small>
                Dias sugeridos, não prazos. Você pode começar pelo material ou pela prática.
              </small>
            </div>
          </div>
          {dates.length > 1 && (
            <div className="edition-days" role="group" aria-label="Filtrar sugestões por dia">
              <button aria-pressed={!filter} onClick={() => setFilter('')}>
                Todos os dias
              </button>
              {dates.map((d) => (
                <button key={d} aria-pressed={filter === d} onClick={() => setFilter(d)}>
                  {d === 'livre'
                    ? 'Quando puder'
                    : weekdays[weekday(d)].replace('-feira', '') + ' · ' + shortDate(d)}
                </button>
              ))}
            </div>
          )}
          {e.units.map(
            (u, i) =>
              (!filter || filter === (u.day || 'livre')) && (
                <UnitSheet
                  key={u.id}
                  u={u}
                  index={i}
                  busy={mutate.busy}
                  retry={(v, answer) =>
                    void mutate.run('retentar', { unit: v.id, answer }, () => void feed.refresh())
                  }
                  mark={(v) =>
                    void mutate.run(
                      'material',
                      { unit: v.id, reviewed: !v.reviewed },
                      () => void feed.refresh(),
                    )
                  }
                  start={(v, mode) =>
                    void mutate.run('iniciar', { unit: v.id, mode }, (x) => {
                      location.hash = schoolHref('treino/' + x.id);
                    })
                  }
                />
              ),
          )}
        </>
      )}
    </>
  );
}

export function StudyArchive({ s }: { s: Campus }) {
  const [kind, setKind] = useState('tudo'),
    [pages, setPages] = useState<number[]>([]);
  const feed = useSchoolFeed<{ editions: StudyDesk['history']; next: number | null }>(
    '/estudo/arquivo?tipo=' + kind + (pages.length ? '&antes=' + pages.at(-1) : ''),
    s.me.id,
    30000,
  );
  const d = feed.data;
  return (
    <>
      <Back to="estudo">Voltar ao estudo personalizado</Back>
      <Heading kicker="CADERNO PESSOAL · ARQUIVO" title="Minhas edições guardadas">
        Retome uma semana ou uma prática da sua conta, enquanto o vínculo com a turma estiver ativo.
      </Heading>
      <StudyAlert error={feed.error} refresh={feed.refresh} />
      <div className="study-origin">
        <Field label="Tipo de edição">
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              setPages([]);
            }}
          >
            <option value="tudo">Todas as edições</option>
            <option value="semana">Trilhas semanais</option>
            <option value="simulado">Pós-simulado</option>
            <option value="livre">Treinos livres</option>
          </select>
        </Field>
      </div>
      {d ? (
        <section className="study-archive">
          <h2>Página {pages.length + 1}</h2>
          {d.editions.map((x) => (
            <a key={x.id} href={schoolHref('edicao/' + x.id)}>
              <Icon name="bookmark" size={15} />
              {x.title} · guardada em {shortDate(x.created)} de {x.created.slice(0, 4)}{' '}
              <Icon name="right" size={14} />
            </a>
          ))}
          {!d.editions.length && <Blank title="Nenhuma edição nesta seleção." />}
          <div className="practice-actions">
            {!!pages.length && (
              <button
                className="btn btn-outline"
                onClick={() => setPages((old) => old.slice(0, -1))}
              >
                Mais recentes
              </button>
            )}
            {d.next !== null && (
              <button
                className="btn btn-outline"
                onClick={() => setPages((old) => [...old, d.next!])}
              >
                Mais antigas
              </button>
            )}
          </div>
        </section>
      ) : (
        !feed.error && <p role="status">Consultando o arquivo…</p>
      )}
    </>
  );
}
