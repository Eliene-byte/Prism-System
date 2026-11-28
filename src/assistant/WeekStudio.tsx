import { useAIChoice } from './AIChooser';
import { aiModes, type AIMode } from './aiMode';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Marks';
import { api, shortDate, type User } from '../school/model';
import { weekdays, goals, formats } from '../school/community';
import { useSchoolFeed } from '../school/useSchoolFeed';
import { useGeneration } from './useGeneration';
import { complete, parseModelJson, type AIMessage } from './provider';
import { SendReview } from './SendReview';
import { weekPath, weekMessages, readProposal, type Brief, type Proposal } from './week';
import { maxQuestion } from './chat';

export function WeekStudio({ user, onBusy }: { user: User | null; onBusy: (v: boolean) => void }) {
  if (user?.role !== 'estudante' || user.noClass)
    return (
      <div className="week-gate">
        <span className="studio-stamp">
          <Icon name="calendar" size={26} />
        </span>
        <h2>Um plano só seu</h2>
        <p>
          Monte sua trilha individual sem entrar em uma turma. Só o plano da semana escolar exige um
          acesso de estudante com turma vinculada.
        </p>
        <div className="week-gate-actions">
          <a className="ai-primary" href="#/trilha">
            Montar uma trilha individual <Icon name="arrow" size={15} />
          </a>
          <a className="ai-secondary" href={user ? '#/escola' : '#/escola/ritmo'}>
            {user ? 'Voltar à escola' : 'Acessar como estudante'}
          </a>
        </div>
      </div>
    );
  return <StudentWeek key={user.id} viewer={user.id} onBusy={onBusy} />;
}
type Sheet = { aiMode: AIMode; brief: Brief; ask: string; messages: AIMessage[] };
type Ready = { brief: Brief; ask: string; proposal: Proposal; aiMode: AIMode };
function StudentWeek({ viewer, onBusy }: { viewer: string; onBusy: (v: boolean) => void }) {
  const { mode: aiMode } = useAIChoice();
  const feed = useSchoolFeed<Brief>(weekPath, viewer, 60000),
    gen = useGeneration();
  const [ask, setAsk] = useState(''),
    [sheet, setSheet] = useState<Sheet | null>(null),
    [ready, setReady] = useState<Ready | null>(null),
    [status, setStatus] = useState(''),
    [saving, setSaving] = useState(false),
    [applied, setApplied] = useState(false);
  const write = useRef<AbortController | null>(null),
    review = useRef<HTMLElement>(null),
    input = useRef<HTMLTextAreaElement>(null);
  useEffect(
    () => () => {
      write.current?.abort();
      write.current = null;
    },
    [],
  );
  useEffect(() => {
    if (ready) {
      review.current?.scrollIntoView({ block: 'nearest' });
      review.current?.focus({ preventScroll: true });
    }
  }, [ready]);
  const brief = feed.error ? undefined : feed.data,
    busy = !!gen.busy || saving,
    stale = !!ready && brief?.expected !== ready.brief.expected;
  useEffect(() => {
    onBusy(busy);
    return () => onBusy(false);
  }, [busy, onBusy]);
  function prepare() {
    if (!brief || busy || !ask.trim() || sheet) return;
    setSheet({ aiMode, ask: ask.trim(), brief, messages: weekMessages(ask.trim(), brief.data) });
    setStatus('');
  }
  function send() {
    const s = sheet;
    if (!s) return;
    setSheet(null);
    setStatus('');
    void gen.run(
      async (signal, progress) => {
        const verify = async () => {
          const fresh = await api<Brief>(weekPath, undefined, signal, viewer);
          if (fresh.expected !== s.brief.expected)
            throw new Error('A semana ou o vínculo mudou. Confira um novo envio antes de gerar.');
        };
        try {
          const { content } = await complete(s.messages, signal, {
            aiMode: s.aiMode,
            json: true,
            verify,
            onDispatch: () => progress('Preparando sua proposta na AI Horde…'),
          });
          await verify();
          return {
            brief: s.brief,
            ask: s.ask,
            aiMode: s.aiMode,
            proposal: readProposal(parseModelJson(content), s.brief.data),
          };
        } catch (e) {
          if (!signal.aborted) void feed.refresh();
          throw e;
        }
      },
      (v) => {
        setApplied(false);
        setReady(v);
      },
    );
  }
  async function apply() {
    if (!ready || write.current || stale || busy) return;
    const c = new AbortController();
    write.current = c;
    const timer = window.setTimeout(() => c.abort('tempo'), 20000);
    setSaving(true);
    setStatus('');
    try {
      const receipt = await api<{ revision: number }>(
        weekPath,
        { confirmed: true, expected: ready.brief.expected, ...ready.proposal },
        c.signal,
        viewer,
      );
      if (c.signal.aborted) return;
      if (!Number.isInteger(receipt.revision))
        throw new Error(
          'Não foi possível confirmar a gravação. Consulte seu plano antes de tentar de novo.',
        );
      setReady(null);
      setAsk('');
      setApplied(true);
      setStatus('Semana atualizada no seu plano de estudos.');
      window.dispatchEvent(new Event('prisma:sync-escola'));
    } catch (e) {
      if (write.current === c) {
        setStatus(
          c.signal.aborted
            ? 'A confirmação demorou. Consulte seu plano antes de tentar de novo.'
            : e instanceof Error
              ? e.message
              : 'Não foi possível confirmar a alteração. Consulte o plano.',
        );
        void feed.refresh();
      }
    } finally {
      clearTimeout(timer);
      if (write.current === c) {
        write.current = null;
        setSaving(false);
      }
    }
  }
  function draft(s: string) {
    setAsk(s);
    setStatus('');
    setApplied(false);
    gen.clear();
  }
  return (
    <div className="week-work">
      <form
        className="chat-composer week-composer"
        onSubmit={(e) => {
          e.preventDefault();
          prepare();
        }}
      >
        <label htmlFor="week-draft">O que você quer mudar na sua semana?</label>
        <textarea
          id="week-draft"
          ref={input}
          rows={2}
          value={ask}
          onChange={(e) => draft(e.target.value)}
          maxLength={maxQuestion}
          disabled={busy}
          placeholder="Ex.: reserve um bloco de 15 minutos para treinar violão."
          onKeyDown={(e) => {
            if (
              e.key === 'Enter' &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing &&
              e.keyCode !== 229
            ) {
              e.preventDefault();
              prepare();
            }
          }}
        />
        <div className="chat-compose-tools">
          <span className="studio-tag">
            <Icon name="shield" size={14} />
            Somente seu plano
          </span>
          <button className="studio-submit" disabled={!brief || !ask.trim() || busy}>
            Conferir pedido <Icon name="arrow" size={15} />
          </button>
        </div>
      </form>
      {brief && !busy && !ready && !applied && (
        <div className="week-examples">
          {[
            'Quero praticar mais e priorizar uma matéria da minha turma.',
            'Reserve 15 minutos de violão em um dia com tempo.',
          ].map((v, i) => (
            <button
              key={v}
              onClick={() => {
                draft(v);
                input.current?.focus();
              }}
            >
              <Icon name={i ? 'feather' : 'compass'} size={15} />
              {i ? 'Incluir um tema livre' : 'Mudar o foco'}
            </button>
          ))}
        </div>
      )}
      {!brief && (
        <p role="status">
          {feed.error || 'Consultando seu plano…'}{' '}
          {feed.error && (
            <button className="text-link" onClick={() => void feed.refresh()}>
              Consultar novamente
            </button>
          )}
        </p>
      )}
      <p className="week-status" role="status">
        {gen.busy || gen.error || status}
      </p>
      {gen.busy && (
        <button className="ai-secondary" onClick={gen.cancel}>
          Cancelar espera
        </button>
      )}
      {applied && (
        <a className="ai-primary" href="#/escola/ritmo">
          Ver meu plano atualizado <Icon name="arrow" size={16} />
        </a>
      )}
      {ready && (
        <section
          className="week-review"
          ref={review}
          tabIndex={-1}
          aria-label="Comparação do plano"
        >
          <div className="week-heading">
            <span className="studio-tag">
              <Icon name="calendar" size={15} /> PROPOSTA · AINDA NÃO APLICADA
            </span>
            <h2>Confira sua nova semana</h2>
            <p>{ready.ask}</p>
          </div>
          <div className="week-diff">
            <table aria-label="Disponibilidade antes e depois">
              <thead>
                <tr>
                  <th scope="col">Disponibilidade</th>
                  <th scope="col">Antes</th>
                  <th scope="col">Proposta</th>
                </tr>
              </thead>
              <tbody>
                {weekdays.map((name, i) => (
                  <tr
                    key={name}
                    className={
                      ready.proposal.prefs.minutes[i] !== ready.brief.data.prefs.minutes[i]
                        ? 'changed'
                        : undefined
                    }
                  >
                    <th scope="row">{name}</th>
                    <td>{ready.brief.data.prefs.minutes[i]} min</td>
                    <td>
                      <b>{ready.proposal.prefs.minutes[i]} min</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="week-details">
            {[
              ['Objetivo', goals[ready.brief.data.prefs.goal], goals[ready.proposal.prefs.goal]],
              [
                'Formato',
                formats[ready.brief.data.prefs.format],
                formats[ready.proposal.prefs.format],
              ],
              [
                'Prioridades',
                ready.brief.data.prefs.subjects.join(', ') || 'Sem prioridade',
                ready.proposal.prefs.subjects.join(', ') || 'Sem prioridade',
              ],
            ].map(([label, before, after]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {before === after ? (
                    <>
                      {after} <small>· mantido</small>
                    </>
                  ) : (
                    <>
                      {before} <span aria-label="passa a">→</span> <b>{after}</b>
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          {ready.proposal.blocks.length > 0 && (
            <div className="week-blocks">
              <h3>Novas reservas pessoais</h3>
              {ready.proposal.blocks.map((b, i) => (
                <div key={i}>
                  <span>
                    {shortDate(b.date)} · {b.minutes} min
                  </span>
                  <b>{b.title}</b>
                  <p>{b.instruction}</p>
                </div>
              ))}
            </div>
          )}
          <p className="week-guard">
            {ready.brief.data.exists
              ? 'O Prisma reorganiza os blocos pendentes.'
              : 'O Prisma montará sua primeira semana.'}{' '}
            Reservas anteriores, blocos registrados, notas e entregas são preservados. As
            preferências valem também para as próximas organizações. Se sair sem confirmar, esta
            proposta será descartada.
          </p>
          {stale && (
            <p className="week-warning" role="status">
              Não é possível aplicar esta proposta: a semana mudou ou não está acessível. Confira um
              novo pedido com o plano atual.
            </p>
          )}
          <div className="piece-actions">
            <button
              className="ai-secondary"
              disabled={busy}
              onClick={() => {
                setReady(null);
                setStatus('Proposta descartada. Nenhuma alteração aplicada.');
                input.current?.focus();
              }}
            >
              Descartar proposta
            </button>
            <button className="ai-primary" disabled={busy || stale} onClick={() => void apply()}>
              <Icon name="check" size={16} />
              {saving ? 'Aplicando…' : 'Confirmar e aplicar ao meu plano'}
            </button>
          </div>
          <small>IA · {aiModes[ready.aiMode].label}</small>
        </section>
      )}
      {!ready && brief && !applied && (
        <p className="week-guard">
          <Icon name="shield" size={15} /> Nada muda ao gerar. Você confere a proposta antes de
          aplicar ao seu plano escolar.
        </p>
      )}
      {sheet && (
        <SendReview
          aiMode={sheet.aiMode}
          title="Preparar uma proposta de plano?"
          messages={sheet.messages}
          onDismiss={() => setSheet(null)}
          onSend={send}
        >
          <p className="ai-preview-text">{sheet.ask}</p>
          <p>
            Somente seu pedido e a ficha desta semana: datas, matérias disponíveis, preferências e
            minutos já comprometidos por dia. Nomes, títulos das reservas, notas, conversas e
            identificadores não acompanham o envio.
          </p>
          <p>
            Autorizar a geração <b>não</b> autoriza a gravação na escola.
          </p>
        </SendReview>
      )}
    </div>
  );
}
