import { AIChooser, useAIChoice } from '../assistant/AIChooser';
import { aiModes, type AIMode } from '../assistant/aiMode';
import { useEffect, useRef, useState } from 'react';
import Dialog from '../components/Dialog';
import { Icon } from '../components/Marks';
import { getLesson, getStage, stages, type StageId } from '../content';
import { displayDay } from '../learning/engine';
import type { AtlasState } from '../learning/useAtlas';
import { preferredStage } from '../navigation';
import { api, fmt, materials, shortDate, type User } from '../school/model';
import type { ReadingState } from '../useReading';
import { summarize, type Evidence, type SchoolEvidence } from './evidence';
import { generateBlocks, studyPayload } from './horde';
import { goals, localBlocks, makePlan, material, sessions, type Plan, type Settings } from './plan';
import { addMissing, toTask, type Task } from './tasks';

const schoolPath = '/trilha/indicios';
const focusNames: Record<string, string> = {
  superficie: 'superfície',
  observar: 'observação',
  comparar: 'comparação',
  padrao: 'padrões',
  indice: 'índice de refração',
  datar: 'datação',
};
function EvidenceSheet({ e, schoolState }: { e: Evidence; schoolState: string }) {
  return (
    <section className="trail-sheet" aria-labelledby="evidence-title">
      <div className="trail-rubric">
        <span>01 / Indícios</span>
        <Icon name="books" size={20} />
      </div>
      <h2 id="evidence-title">Meu ponto de partida</h2>
      <p>
        Registros deste perfil, desde o primeiro estudo disponível. Uma entrega não é um acerto; uma
        tarefa sem devolutiva não vale zero.
      </p>
      <dl className="trail-ledger">
        {[
          [e.cadernos.length, 'Cadernos explorados'],
          [e.atlas.length, 'Habilidades sondadas'],
          [e.montagens.length, 'Montagens conferidas'],
          [e.escola?.participacao.devolutivas ?? '—', 'Devolutivas da escola'],
        ].map(([v, l]) => (
          <div key={l}>
            <dt>{l}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {!e.atlas.length &&
        !e.montagens.length &&
        !e.cadernos.length &&
        !e.escola?.participacao.devolutivas &&
        !e.escola?.treinos_individuais.length && (
          <p className="trail-footnote">
            Sem indícios nas fontes consultadas, a trilha é exploratória, não um diagnóstico.
          </p>
        )}
      <details>
        <summary>Como estes registros entram na trilha?</summary>
        <div className="trail-explanation">
          <p>
            <b>Cadernos.</b>{' '}
            {e.cadernos.length
              ? e.cadernos
                  .map(
                    (b) =>
                      `${getLesson(b.caderno).title}: ${b.concluido ? 'concluído' : b.pagina ? 'página ' + b.pagina : 'com questão registrada'}${b.questao ? ', questão ' + b.questao : ''}`,
                  )
                  .join('; ') + '.'
              : 'Nenhuma leitura ou questão registrada neste perfil.'}
          </p>
          <p>
            <b>Atlas e laboratório.</b>{' '}
            {e.atlas.length
              ? `${e.atlas.reduce((n, a) => n + a.sem_apoio, 0)} rodadas sem apoio e ${e.atlas.reduce((n, a) => n + a.com_apoio, 0)} com apoio. `
              : 'Ainda sem sondagem. '}
            As montagens e as revisões ajudam a escolher entre ler, experimentar e recordar.
          </p>
          <p>
            <b>Escola.</b>{' '}
            {e.escola
              ? `${e.escola.participacao.entregas} de ${e.escola.participacao.propostas} atividades entregues. Só entram pontos devolvidos nas turmas atuais. Treinos pessoais e marcações do organizador ficam separados das notas.`
              : schoolState}
          </p>
          {!!e.escola?.pontos_devolvidos.length && (
            <ul className="trail-receipts" aria-label="Pontos já devolvidos por foco">
              {e.escola.pontos_devolvidos.map((row) => (
                <li key={row.capitulo + ':' + row.foco}>
                  <span>
                    {materials[row.capitulo]?.title.replace('Caderno · ', '') ||
                      'Outras atividades'}
                    {row.foco ? ' · ' + (focusNames[row.foco] || row.foco) : ''}
                  </span>
                  <b>
                    {fmt(row.obtidos)} de {fmt(row.possiveis)} pontos
                  </b>
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>
    </section>
  );
}
function Roadmap({ plan, tasks, add }: { plan: Plan; tasks: Task[]; add: (ts: Task[]) => void }) {
  const series = sessions(plan),
    missing = series.filter((s) => !tasks.some((t) => t.id === s.id));
  return (
    <section className="trail-result" aria-labelledby="result-title">
      <div className="trail-rubric">
        <span>03 / Roteiro de sessões</span>
        <span>{plan.origin === 'horde' ? 'AI Horde · com IA' : 'Plano local · sem IA'}</span>
      </div>
      <h2 id="result-title" tabIndex={-1}>
        Seis sessões para {getStage(plan.settings.stage).name}
      </h2>
      <p>
        {goals[plan.settings.goal]} · {plan.settings.minutes} min por sessão · de{' '}
        {shortDate(plan.start)} a {shortDate(series.at(-1)!.date)}
      </p>
      {plan.origin === 'horde' && (
        <p className="trail-model">
          Sequência e estratégias sugeridas com IA · {aiModes[plan.aiMode ?? 'auto'].label}. Os
          materiais e os critérios são do Prisma.
        </p>
      )}
      {plan.settings.stage === 'infantil' && (
        <p>Faça as propostas com a mediação de uma pessoa adulta.</p>
      )}
      <ol className="trail-itinerary">
        {series.map((s) => {
          const ref = material(s.resource);
          return (
            <li key={s.id}>
              <span className={'trail-stop' + (s.review ? ' review' : '')} aria-hidden="true">
                {String(s.index + 1).padStart(2, '0')}
              </span>
              <div>
                <p className="trail-meta">
                  <time dateTime={s.date}>{displayDay(s.date)}</time> · {s.minutes} min ·{' '}
                  {s.review ? 'Retomada' : 'Primeiro encontro'}
                </p>
                <h3>{s.skill.title}</h3>
                <p>
                  <b>{s.mode}.</b> {s.action}
                </p>
                {!s.review && (
                  <p className="trail-reason">
                    <b>Indício:</b> {s.reason}
                  </p>
                )}
                <p className="trail-check">
                  <b>Ao terminar:</b> {s.check}
                </p>
                <a className="trail-link" href={ref.href}>
                  {ref.label} <Icon name="arrow" size={14} />
                </a>
              </div>
            </li>
          );
        })}
      </ol>
      <p>
        Na última retomada, compare o que conseguiu explicar sem pista. Se algo não ficou claro,
        volte ao primeiro encontro e gere outra trilha após praticar.
      </p>
      <div className="trail-actions">
        <button
          className="trail-primary"
          disabled={!missing.length}
          onClick={() => add(series.map(toTask))}
        >
          {missing.length ? 'Levar sessões para tarefas' : 'Sessões já na lista local'}
        </button>
        <a className="trail-link" href="#/trilha/tarefas">
          Abrir lista de tarefas <Icon name="arrow" size={14} />
        </a>
      </div>
    </section>
  );
}
export default function Planner({
  reading,
  atlas,
  user,
  plan,
  save,
  tasks,
  updateTasks,
}: {
  reading: ReadingState;
  atlas: AtlasState;
  user: User | null;
  plan: Plan | null;
  save: (p: Plan) => void;
  tasks: Task[];
  updateTasks: (f: (t: Task[]) => Task[]) => Task[];
}) {
  const pupil = user?.role === 'estudante' && !user.noClass ? user.id : null;
  const [school, setSchool] = useState<SchoolEvidence | null>(null),
    [schoolError, setSchoolError] = useState(''),
    [retry, setRetry] = useState(0),
    [include, setInclude] = useState(!!pupil);
  const [stage, setStage] = useState<StageId | undefined>(plan?.settings.stage),
    [goal, setGoal] = useState<Settings['goal']>(plan?.settings.goal || 'equilibrar'),
    [minutes, setMinutes] = useState(plan?.settings.minutes || 20),
    [interval, setInterval] = useState(plan?.settings.interval || 2);
  const [confirm, setConfirm] = useState<AIMode | null>(null),
    [busy, setBusy] = useState(''),
    [message, setMessage] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!pupil) return;
    const ac = new AbortController(),
      timer = setTimeout(() => ac.abort('tempo'), 10000);
    let live = true;
    setSchool(null);
    setSchoolError('');
    void api<SchoolEvidence>(schoolPath, undefined, ac.signal, pupil)
      .then((e) => {
        if (live) setSchool(e);
      })
      .catch(() => {
        if (live)
          setSchoolError(
            'Não foi possível consultar a escola. Tente novamente ou use apenas o estudo deste aparelho.',
          );
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
      ac.abort();
    };
  }, [pupil, retry]);
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );
  const { mode: aiMode } = useAIChoice();
  const settings: Settings = {
    stage:
      stage ||
      (include && school?.stages[0]) ||
      preferredStage('all', atlas.state.current, reading.shelf.profile.stage),
    goal,
    minutes,
    interval,
  };
  const e = summarize(reading.shelf.progress, atlas.state, atlas.today, include ? school : null);
  const payload = studyPayload(settings, e),
    waiting = !!busy || (include && !school);
  const schoolState = pupil
    ? include
      ? schoolError || 'Consultando a escola…'
      : 'Não incluída por escolha neste planejamento.'
    : 'Só são considerados os registros deste aparelho.';
  const finish = (p: Plan) => {
    save(p);
    setMessage('Trilha pronta. As tarefas existentes não mudaram.');
    requestAnimationFrame(() => document.getElementById('result-title')?.focus());
  };
  async function generate() {
    if (request.current || !confirm || waiting) return;
    setConfirm(null);
    setMessage('');
    setBusy('Conferindo as fontes…');
    const ac = new AbortController();
    request.current = ac;
    const timer = setTimeout(() => ac.abort('tempo'), 90000);
    try {
      const verify = async () => {
        if (!include || !pupil) return;
        const fresh = await api<SchoolEvidence>(schoolPath, undefined, ac.signal, pupil).catch(
          () => {
            if (!ac.signal.aborted) {
              setSchool(null);
              setSchoolError(
                'Não foi possível confirmar o vínculo atual. Consulte novamente ou desmarque a escola.',
              );
            }
            throw new Error(
              'Não foi possível confirmar o histórico escolar. Nenhum resumo foi enviado.',
            );
          },
        );
        if (JSON.stringify(fresh) !== JSON.stringify(school)) {
          setSchool(fresh);
          throw new Error(
            'O histórico escolar mudou. Confira os novos indícios antes de autorizar o envio.',
          );
        }
      };
      ac.signal.throwIfAborted();
      setBusy('Procurando um modelo gratuito na AI Horde…');
      const r = await generateBlocks(
        payload,
        ac.signal,
        confirm,
        () =>
          setBusy(
            `Preparando a trilha no modo ${aiModes[confirm].label}. Você pode cancelar a espera.`,
          ),
        verify,
      );
      if (request.current === ac && !ac.signal.aborted)
        finish(makePlan(settings, e, r.blocks, atlas.today, r.aiMode));
    } catch (err) {
      if (request.current === ac)
        setMessage(
          ac.signal.aborted
            ? ac.signal.reason === 'tempo'
              ? 'O provedor demorou a responder. Tente depois ou monte uma trilha sem IA.'
              : 'Espera cancelada. Sua trilha não mudou.'
            : err instanceof TypeError
              ? 'Sem conexão com o provedor. Sua trilha não mudou; a opção sem IA continua disponível.'
              : err instanceof Error
                ? err.message
                : 'Não foi possível gerar a trilha.',
        );
    } finally {
      clearTimeout(timer);
      if (request.current === ac) {
        request.current = null;
        setBusy('');
      }
    }
  }
  return (
    <>
      {plan && (
        <button
          className="trail-link"
          onClick={() => document.getElementById('result-title')?.focus()}
        >
          Ir à minha trilha guardada <Icon name="arrow" size={14} />
        </button>
      )}
      <EvidenceSheet e={e} schoolState={schoolState} />
      <section className="trail-settings" aria-labelledby="settings-title">
        <div className="trail-rubric">
          <span>02 / Preparação</span>
          <Icon name="compass" size={20} />
        </div>
        <h2 id="settings-title">Desenhar minha sequência</h2>
        <p>
          Três habilidades da etapa escolhida. Primeiro, investigue cada ideia; depois, volte a ela
          em outro dia para verificar o que ficou.
        </p>
        <fieldset disabled={!!busy} className="trail-fields">
          <legend className="sr-only">Preferências da trilha</legend>
          <label>
            Etapa
            <select value={settings.stage} onChange={(x) => setStage(x.target.value as StageId)}>
              {stages.map((s) => (
                <option value={s.id} key={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Objetivo
            <select value={goal} onChange={(x) => setGoal(x.target.value as Settings['goal'])}>
              {Object.entries(goals).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tempo por sessão
            <select value={minutes} onChange={(x) => setMinutes(+x.target.value)}>
              {[10, 20, 30].map((m) => (
                <option key={m} value={m}>
                  {m} minutos
                </option>
              ))}
            </select>
          </label>
          <label>
            Ritmo
            <select value={interval} onChange={(x) => setInterval(+x.target.value)}>
              <option value={1}>Todo dia</option>
              <option value={2}>A cada dois dias</option>
              <option value={3}>A cada três dias</option>
            </select>
          </label>
        </fieldset>
        {pupil && (
          <label className="trail-option">
            <input
              type="checkbox"
              checked={include}
              disabled={!!busy}
              onChange={(x) => setInclude(x.target.checked)}
            />{' '}
            Incluir meu histórico escolar das turmas atuais
          </label>
        )}
        {pupil && include && !school && (
          <p role="status">
            {schoolState}{' '}
            {schoolError && (
              <button className="trail-link" onClick={() => setRetry((n) => n + 1)}>
                Consultar novamente
              </button>
            )}
          </p>
        )}
        <AIChooser disabled={!!busy || !!confirm} />
        <p className="trail-aside">
          <Icon name="shield" size={18} />
          <span>
            A IA gratuita usa a rede voluntária AI Horde, sem conta nem chave. Você confere o resumo
            antes do envio. A opção sem IA não envia dados ao provedor.
          </span>
        </p>
        <div className="trail-actions">
          <button className="trail-primary" disabled={waiting} onClick={() => setConfirm(aiMode)}>
            {plan ? 'Preparar nova trilha com IA' : 'Preparar trilha com IA'}{' '}
            <Icon name="arrow" size={15} />
          </button>
          <button
            className="trail-secondary"
            disabled={waiting}
            onClick={() => finish(makePlan(settings, e, localBlocks(settings, e), atlas.today))}
          >
            Montar sem IA
          </button>
        </div>
        {plan && <small>A nova trilha só substitui a guardada quando estiver completa.</small>}
      </section>
      <div className="trail-feedback" role="status">
        {busy || message}
      </div>
      {busy && (
        <button className="trail-secondary" onClick={() => request.current?.abort('cancelado')}>
          Cancelar espera
        </button>
      )}
      {plan && (
        <Roadmap
          plan={plan}
          tasks={tasks}
          add={(ts) => {
            try {
              updateTasks((old) => addMissing(old, ts));
              setMessage('Sessões adicionadas à lista deste aparelho, sem duplicar as existentes.');
            } catch (err) {
              setMessage((err as Error).message);
            }
          }}
        />
      )}
      {confirm && (
        <Dialog
          title="Conferir envio à IA"
          className="trail-dialog"
          onDismiss={() => setConfirm(null)}
        >
          <h2>Enviar este resumo à AI Horde?</h2>
          <p>
            Modo de IA: <b>{aiModes[confirm].label}</b>.
          </p>
          <p>
            Um computador voluntário receberá a etapa, o objetivo, o tempo e os indícios abaixo. O
            provedor também recebe seu endereço de internet. Não inclua a escola se preferir manter
            esses indícios no aparelho.
          </p>
          <p>
            <b>{getStage(settings.stage).name}</b> · {goals[settings.goal]} · {minutes} min.
            Cadernos: {e.cadernos.length}. Habilidades sondadas: {e.atlas.length}. Montagens:{' '}
            {e.montagens.length}.{' '}
            {e.escola
              ? `Devolutivas: ${e.escola.participacao.devolutivas}. Inclui totais de treino e organização.`
              : 'Sem dados escolares.'}
          </p>
          <p>
            Não enviamos nome, identificador da conta, turma, textos das respostas, anotações,
            conversas nem tarefas. O Puter não participa desta geração.
          </p>
          <details>
            <summary>Ver o resumo exato</summary>
            <pre>{JSON.stringify(payload, null, 2)}</pre>
          </details>
          <div className="trail-actions">
            <button className="trail-primary" onClick={() => void generate()}>
              Autorizar e gerar
            </button>
            <button className="trail-secondary" onClick={() => setConfirm(null)}>
              Voltar sem enviar
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
