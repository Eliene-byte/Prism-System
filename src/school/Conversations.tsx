import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '../components/Marks';
import { api, className, materials, roles, schoolHref, shortDate, type Campus } from './model';
import {
  reasons,
  type Directory,
  type Message,
  type ReviewDesk,
  type TalkChannel,
  type Thread,
} from './community';
import { Blank, Heading } from './Shared';
import { useSchoolFeed } from './useSchoolFeed';

const chatDay = (stamp: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(stamp));
const time = (stamp: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(stamp));
function FeedError({ error, retry }: { error?: string; retry: () => void }) {
  return error ? (
    <div className="campus-alert" role="alert">
      <span>{error}</span>
      <button onClick={retry}>Tentar novamente</button>
    </div>
  ) : null;
}
function Seal({ c }: { c: TalkChannel }) {
  return (
    <span aria-hidden="true" className={'talk-seal seal-' + c.role}>
      {c.role === 'turma' ? (
        <Icon name="school" size={20} />
      ) : (
        c.name.slice(0, 1).toLocaleUpperCase('pt-BR')
      )}
    </span>
  );
}
function roleLabel(c: TalkChannel) {
  return c.role === 'turma' ? 'Sala da turma' : c.role === 'docente' ? 'Docente' : 'Estudante';
}
function Pane({
  s,
  c,
  prompt,
  refreshDirectory,
}: {
  s: Campus;
  c: TalkChannel;
  prompt: string;
  refreshDirectory: () => Promise<void>;
}) {
  const [pages, setPages] = useState<number[]>([]),
    before = pages.at(-1),
    feed = useSchoolFeed<Thread>(
      '/conversas/fio?canal=' + encodeURIComponent(c.key) + (before ? '&antes=' + before : ''),
      s.me.id,
      4000,
    );
  const [draft, type] = useState(prompt),
    [workId, linkWork] = useState(''),
    [busy, lock] = useState(false),
    [notice, say] = useState(''),
    [error, fail] = useState(''),
    [reporting, selectReport] = useState<number | null>(null),
    [reason, chooseReason] = useState<keyof typeof reasons>('desrespeito'),
    [bottom, setBottom] = useState(true);
  const scroller = useRef<HTMLDivElement>(null),
    last = useRef(0),
    reading = useRef(false),
    sending = useRef(false),
    atEnd = useRef(true),
    nonce = useRef(''),
    moveToEnd = useRef(false);
  const messages = feed.data?.messages,
    latest = messages?.at(-1)?.seq;
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !messages) return;
    if (!before && (atEnd.current || moveToEnd.current)) {
      el.scrollTop = el.scrollHeight;
      atEnd.current = true;
      setBottom(true);
      moveToEnd.current = false;
    }
  }, [messages, before]);
  useEffect(() => {
    if (
      before ||
      !latest ||
      !bottom ||
      document.hidden ||
      last.current >= latest ||
      reading.current
    )
      return;
    reading.current = true;
    void api('/conversas/ler', { key: c.key, seq: latest }, undefined, s.me.id)
      .then(() => {
        last.current = latest;
        if (c.unread) void refreshDirectory();
      })
      .catch(() => {})
      .finally(() => {
        reading.current = false;
      });
  }, [before, messages, latest, bottom, s.me.id, c.key, c.unread, refreshDirectory]);
  const request = async (action: string, body: Record<string, unknown>, success: () => void) => {
    if (sending.current) return;
    sending.current = true;
    lock(true);
    fail('');
    say('');
    try {
      await api('/conversas/' + action, { key: c.key, ...body }, undefined, s.me.id);
      success();
      await Promise.all([feed.refresh(), refreshDirectory()]);
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Não foi possível concluir.');
    } finally {
      sending.current = false;
      lock(false);
    }
  };
  const send = () => {
    if (!draft.trim() || !c.writable) return;
    // Keep the nonce on a failed send, so retrying cannot duplicate a delivered message.
    if (!nonce.current)
      nonce.current = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
        n.toString(16).padStart(8, '0'),
      ).join('');
    void request('enviar', { body: draft, nonce: nonce.current, workId: workId || null }, () => {
      type('');
      linkWork('');
      nonce.current = '';
      moveToEnd.current = true;
      setPages([]);
      say('Mensagem enviada.');
    });
  };
  const changePage = (stack: number[]) => {
    setPages(stack);
    atEnd.current = true;
    setBottom(true);
    selectReport(null);
  };
  const msg = (m: Message, i: number) => {
    const mine = m.author === s.me.id;
    return (
      <Fragment key={m.seq}>
        {(!i || chatDay(messages![i - 1].created) !== chatDay(m.created)) && (
          <div className="talk-date">
            <span>{chatDay(m.created)}</span>
          </div>
        )}
        <article className={'talk-message' + (mine ? ' own' : '') + (m.hidden ? ' removed' : '')}>
          <header>
            <b>{mine ? 'Você' : m.name}</b>
            <span>{roles[m.role]}</span>
            <time dateTime={m.created}>{time(m.created)}</time>
          </header>
          <p>{m.hidden ? 'Mensagem ocultada pela coordenação.' : m.body}</p>
          {m.workId && (
            <a className="talk-material" href={schoolHref('atividade/' + m.workId)}>
              <Icon name="book" size={15} />
              {m.workTitle}
              <Icon name="arrow" size={13} />
            </a>
          )}
          {!mine && !m.hidden && (
            <div className="message-tools">
              {m.reported ? (
                <small>Enviada para análise</small>
              ) : (
                <button
                  disabled={busy}
                  onClick={() => {
                    selectReport(reporting === m.seq ? null : m.seq);
                    chooseReason('desrespeito');
                  }}
                  aria-label={`Sinalizar mensagem de ${m.name} às ${time(m.created)}`}
                >
                  <Icon name="flag" size={12} /> Sinalizar
                </button>
              )}
            </div>
          )}
          {reporting === m.seq && !m.reported && !m.hidden && (
            <form
              className="report-message"
              onSubmit={(e) => {
                e.preventDefault();
                void request('sinalizar', { seq: m.seq, reason }, () => {
                  selectReport(null);
                  say('A mensagem foi encaminhada à coordenação.');
                });
              }}
            >
              <label>
                Motivo da sinalização
                <select
                  value={reason}
                  onChange={(e) => chooseReason(e.target.value as keyof typeof reasons)}
                >
                  {Object.entries(reasons).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <p>A coordenação receberá esta mensagem e o seu nome, não o restante da conversa.</p>
              <div>
                <button disabled={busy} className="btn btn-outline">
                  Encaminhar sinalização
                </button>
                <button type="button" className="text-link" onClick={() => selectReport(null)}>
                  Cancelar
                </button>
              </div>
            </form>
          )}
        </article>
      </Fragment>
    );
  };
  return (
    <section className="talk-pane" aria-label={'Conversa com ' + c.name}>
      <header className="thread-heading">
        <Seal c={c} />
        <div>
          <span className="community-kicker">
            {c.role === 'turma' ? 'CÍRCULO DA TURMA' : 'CONVERSA DIRETA'}
          </span>
          <h2>{c.name}</h2>
          <small>
            {c.role === 'turma'
              ? 'Estudantes e docentes da sala'
              : roleLabel(c) + ' · ' + c.classIds.map((id) => className(s, id)).join(' / ')}
          </small>
        </div>
      </header>
      {c.role !== 'turma' && (
        <details className="talk-care">
          <summary>
            <Icon name="shield" size={14} /> Cuidados desta conversa
          </summary>
          <p>
            Só os participantes podem abrir a conversa. Se precisar de ajuda, sinalize uma mensagem
            à coordenação. Pausar impede novos envios nos dois sentidos.
          </p>
          <button
            className="text-link"
            disabled={busy}
            onClick={() =>
              void request('pausar', { blocked: !c.blocked }, () =>
                say(c.blocked ? 'Pausa removida.' : 'Envio pausado.'),
              )
            }
          >
            {c.blocked ? 'Remover minha pausa' : 'Pausar conversa direta'}
          </button>
        </details>
      )}
      <FeedError error={feed.error} retry={() => void feed.refresh()} />
      <div
        className="thread-history"
        tabIndex={0}
        ref={scroller}
        role="region"
        aria-label="Histórico de mensagens"
        onScroll={(e) => {
          const t = e.currentTarget;
          atEnd.current = t.scrollHeight - t.clientHeight - t.scrollTop < 36;
          setBottom(atEnd.current);
        }}
      >
        {feed.data?.more && (
          <button
            className="page-messages"
            onClick={() => changePage([...pages, messages![0].seq])}
          >
            <Icon name="up" size={13} /> Mensagens anteriores
          </button>
        )}
        {!feed.data && !feed.error && (
          <p className="thread-empty" role="status">
            Abrindo conversa…
          </p>
        )}
        {messages?.map(msg)}
        {messages?.length === 0 && (
          <div className="thread-empty">
            <Icon name="talk" size={30} />
            <h3>A primeira palavra é sua.</h3>
            <p>
              {c.role === 'turma'
                ? 'Proponha uma pergunta que a turma possa investigar.'
                : 'Escreva uma dúvida ou combine um momento de estudo.'}
            </p>
          </div>
        )}
        {before && (
          <button className="page-messages" onClick={() => changePage(pages.slice(0, -1))}>
            Mensagens mais recentes <Icon name="down" size={13} />
          </button>
        )}
      </div>
      <FeedError
        error={error}
        retry={() => {
          fail('');
          void Promise.all([feed.refresh(), refreshDirectory()]);
        }}
      />
      {notice && (
        <p className="talk-notice" role="status">
          {notice}
        </p>
      )}
      {c.writable ? (
        <form
          className="talk-composer"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <label htmlFor="draft-message">
            {c.role === 'turma' ? 'Escrever para a turma' : `Escrever para ${c.name}`}
          </label>
          <textarea
            id="draft-message"
            rows={2}
            maxLength={1600}
            placeholder={
              c.role === 'turma' ? 'Compartilhe uma ideia com a turma…' : 'Escreva sua mensagem…'
            }
            disabled={busy}
            value={draft}
            onChange={(e) => {
              type(e.target.value);
              nonce.current = '';
            }}
          />
          {s.me.role === 'docente' && c.role === 'turma' && (
            <label className="composer-material">
              Incluir publicação da sala
              <select
                value={workId}
                disabled={busy}
                onChange={(e) => {
                  linkWork(e.target.value);
                  nonce.current = '';
                }}
              >
                <option value="">Sem publicação</option>
                {s.works
                  .filter((w) => w.classId === c.classIds[0] && w.phase !== 'rascunho')
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.title}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <div>
            <small>{draft.length} / 1.600 · só texto</small>
            <button className="btn btn-green" disabled={busy || !draft.trim()}>
              Enviar mensagem <Icon name="send" size={15} />
            </button>
          </div>
        </form>
      ) : (
        <div className="thread-paused">
          <Icon name="shield" size={17} />
          <p>
            {c.restricted
              ? 'A escola pausou as diretas entre estudantes. A sala da turma e os professores continuam disponíveis.'
              : c.blocked
                ? 'Você pausou esta conversa. Abra “Cuidados desta conversa” para retomar.'
                : 'O envio está pausado nesta conversa.'}
          </p>
        </div>
      )}
    </section>
  );
}
export function Conversations({ s, param }: { s: Campus; param: string }) {
  const feed = useSchoolFeed<Directory>('/conversas', s.me.id, 5000);
  const [chosen, choose] = useState(''),
    [search, find] = useState('');
  const channels = feed.data?.channels || [],
    work = param.startsWith('duvida-') ? s.works.find((w) => w.id === param.slice(7)) : null;
  const material = param.startsWith('material-') ? materials[param.slice(9)] : undefined;
  const anyTeacher = !!material || param === 'professores';
  const helping = anyTeacher || param.startsWith('duvida-') || param.startsWith('prof-'),
    cls = work?.classId || (param.startsWith('prof-') ? param.slice(5) : '');
  const teachers = helping
    ? channels.filter((c) => c.role === 'docente' && (anyTeacher || c.classIds.includes(cls)))
    : [];
  const current = helping
    ? teachers.find((c) => c.key === chosen) || (teachers.length === 1 ? teachers[0] : null)
    : param
      ? channels.find((c) => c.key === param)
      : channels.find((c) => c.role === 'turma');
  const needle = search.trim().toLocaleLowerCase('pt-BR'),
    filtered = channels.filter((c) => c.name.toLocaleLowerCase('pt-BR').includes(needle));
  return (
    <>
      <Heading kicker="CORRESPONDÊNCIA · COMUNIDADE ESCOLAR" title="Conversas da escola">
        Uma sala para a turma e um espaço para perguntar em particular.
      </Heading>
      <FeedError error={feed.error} retry={() => void feed.refresh()} />
      {!feed.data ? (
        !feed.error && <p role="status">Abrindo a correspondência…</p>
      ) : (
        <>
          {helping && (
            <aside className="question-slip">
              <Icon name="pencil" size={20} />
              <div>
                <b>
                  {work || material
                    ? 'Dúvida sobre “' + (work?.title || material?.title) + '”'
                    : 'Pergunta de estudo'}
                </b>
                <p>
                  {teachers.length === 1
                    ? `Conversa com ${teachers[0].name}. Revise o texto antes de enviar.`
                    : teachers.length
                      ? 'Escolha um docente da turma. Você revisa o texto antes de enviar.'
                      : 'Nenhum docente disponível para esta turma.'}{' '}
                  Nenhuma nota ou resposta é anexada.
                </p>
                {teachers.length > 1 && (
                  <div>
                    {teachers.map((c) => (
                      <button
                        key={c.key}
                        onClick={() => choose(c.key)}
                        className="btn btn-outline"
                        aria-pressed={chosen === c.key}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </aside>
          )}
          <div className="talk-layout">
            <aside className="mail-index">
              <header>
                <span className="community-kicker">
                  <Icon name="talk" size={14} /> ÍNDICE DA SALA
                </span>
                <h2>Correspondência</h2>
                <label className="talk-search">
                  <Icon name="search" size={15} />
                  <input
                    aria-label="Buscar turma ou pessoa"
                    value={search}
                    onChange={(e) => find(e.target.value)}
                    placeholder="Buscar turma ou pessoa"
                  />
                </label>
              </header>
              <nav aria-label="Destinos de conversa">
                {(['turma', 'docente', 'estudante'] as const).map((role) => {
                  const rooms = filtered
                    .filter((c) => c.role === role)
                    .sort((a, b) => (b.lastAt || '').localeCompare(a.lastAt || ''));
                  return (
                    rooms.length > 0 && (
                      <section key={role}>
                        <h3>
                          {role === 'turma'
                            ? 'Salas de aula'
                            : role === 'docente'
                              ? 'Professores'
                              : s.me.role === 'estudante'
                                ? 'Colegas de sala'
                                : 'Estudantes'}
                        </h3>
                        {rooms.map((c) => (
                          <a
                            key={c.key}
                            className="mail-contact"
                            href={schoolHref('conversas/' + c.key)}
                            aria-current={current?.key === c.key ? 'page' : undefined}
                          >
                            <Seal c={c} />
                            <span>
                              <b>{c.name}</b>
                              <small>
                                {c.role === 'turma'
                                  ? 'Conversa da turma'
                                  : c.classIds.map((id) => className(s, id)).join(' / ')}
                              </small>
                            </span>
                            {c.unread > 0 && (
                              <span className="mail-count" aria-label={`${c.unread} não lidas`}>
                                {c.unread}
                              </span>
                            )}
                          </a>
                        ))}
                      </section>
                    )
                  );
                })}
                {!filtered.length && (
                  <p className="mail-none">
                    {search
                      ? 'Nenhum destino com esse nome.'
                      : 'Sua escola ainda não vinculou uma turma.'}
                  </p>
                )}
              </nav>
            </aside>
            {current ? (
              <Pane
                key={current.key}
                s={s}
                c={current}
                prompt={
                  work || material
                    ? `Tenho uma dúvida sobre “${work?.title || material?.title}”: `
                    : ''
                }
                refreshDirectory={feed.refresh}
              />
            ) : (
              <Blank
                icon="talk"
                title={
                  param && !helping
                    ? 'Conversa indisponível para este acesso.'
                    : 'Escolha um destino para conversar.'
                }
              />
            )}
          </div>
          <p className="talk-rule">
            <Icon name="shield" size={16} /> Converse sobre a aula. Não publique telefones,
            endereços ou senhas. As conversas são atualizadas enquanto a página está visível.
          </p>
        </>
      )}
    </>
  );
}
export function CommunityCare({ s }: { s: Campus }) {
  const feed = useSchoolFeed<ReviewDesk>('/convivencia', s.me.id, 15000),
    [busy, lock] = useState(false),
    [err, fail] = useState(''),
    [notice, say] = useState('');
  const act = async (path: string, b: Record<string, unknown>) => {
    lock(true);
    fail('');
    say('');
    try {
      await api('/convivencia/' + path, b, undefined, s.me.id);
      await feed.refresh();
      say('Decisão registrada.');
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Não foi possível registrar.');
    } finally {
      lock(false);
    }
  };
  const d = feed.data;
  return (
    <>
      <Heading kicker="COORDENAÇÃO · CUIDADO COM A TURMA" title="Convivência escolar">
        Analise as mensagens que alguém sinalizou. Esta mesa não abre o histórico de conversas
        particulares.
      </Heading>
      <FeedError
        error={err || feed.error}
        retry={() => {
          fail('');
          void feed.refresh();
        }}
      />
      {notice && (
        <p className="campus-notice" role="status">
          {notice}
        </p>
      )}
      {d ? (
        <>
          <div className="care-policy">
            <Icon name="shield" size={25} />
            <div>
              <h2>Diretas entre colegas</h2>
              <p>
                {d.peers
                  ? 'Estudantes que compartilham uma turma podem conversar diretamente.'
                  : 'Novos envios entre estudantes estão pausados. O histórico continua disponível aos participantes.'}{' '}
                Salas e conversas com docentes continuam abertas.
              </p>
            </div>
            <button
              className="btn btn-outline"
              disabled={busy}
              onClick={() => void act('regra', { peers: !d.peers })}
            >
              {d.peers ? 'Pausar diretas entre colegas' : 'Permitir diretas entre colegas'}
            </button>
          </div>
          <section className="care-inbox">
            <span className="community-kicker">CADERNO DE CONVIVÊNCIA</span>
            <h2>Mensagens sinalizadas</h2>
            {d.reports.length ? (
              d.reports.map((r, i) => (
                <article key={r.seq + '-' + i}>
                  <small>
                    {r.place} · {shortDate(r.created)}
                  </small>
                  <h3>{reasons[r.reason]}</h3>
                  <p>
                    {r.reporter} sinalizou uma mensagem de {r.author}.
                  </p>
                  <blockquote>{r.body}</blockquote>
                  <div>
                    <button
                      className="btn btn-green"
                      disabled={busy}
                      onClick={() => void act('decidir', { seq: r.seq, decision: 'acolhida' })}
                    >
                      Ocultar mensagem
                    </button>
                    <button
                      className="btn btn-outline"
                      disabled={busy}
                      onClick={() => void act('decidir', { seq: r.seq, decision: 'mantida' })}
                    >
                      Manter mensagem
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <Blank icon="check" title="Não há sinalizações pendentes." />
            )}
          </section>
          {!!d.history.length && (
            <div className="rhythm-history">
              <b>Decisões recentes</b>
              {d.history.map((h) => (
                <span key={h.seq + h.decision}>
                  {shortDate(h.decided)} · Mensagem{' '}
                  {h.decision === 'acolhida' ? 'ocultada' : 'mantida'}
                </span>
              ))}
            </div>
          )}
        </>
      ) : (
        !feed.error && <p role="status">Consultando sinalizações…</p>
      )}
    </>
  );
}
