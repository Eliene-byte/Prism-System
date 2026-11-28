import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon } from '../components/Marks';
import { displayDay } from '../learning/engine';
import { material, isDay } from './plan';
import {
  ChangedAccount,
  cloudTasks,
  connectList,
  loadPuter,
  writeTask,
  type CloudList,
  type SDK,
} from './puter';
import { addMissing, LIMIT, type Task } from './tasks';

export default function TaskList({
  scope,
  local,
  updateLocal,
}: {
  scope: string;
  local: Task[];
  updateLocal: (f: (t: Task[]) => Task[]) => Task[];
}) {
  const [sdk, setSdk] = useState<SDK | null>(null),
    [list, setList] = useState<CloudList | null>(null),
    [remote, setRemote] = useState<Task[]>([]),
    [ready, setReady] = useState(false);
  const [title, setTitle] = useState(''),
    [date, setDate] = useState(''),
    [filter, setFilter] = useState('todas'),
    [busy, setBusy] = useState(''),
    [message, setMessage] = useState('');
  const [copy, setCopy] = useState(false);
  const runRef = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      runRef.current?.abort();
      runRef.current = null;
    },
    [],
  );
  const items = list ? remote : local,
    pending = items.filter((t) => !t.done).length,
    locked = !!busy || (!!list && !ready);
  const visible = items
    .filter((t) => filter === 'todas' || (filter === 'concluidas') === t.done)
    .sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        (a.date || '9999').localeCompare(b.date || '9999') ||
        a.title.localeCompare(b.title, 'pt-BR'),
    );
  const missing = local.filter((t) => !remote.some((r) => r.id === t.id));
  function resetForm() {
    setTitle('');
    setDate('');
    setFilter('todas');
    setCopy(false);
  }
  async function run(label: string, work: (s: AbortSignal) => Promise<void>, timeout = 35000) {
    if (runRef.current) return;
    const ac = new AbortController();
    runRef.current = ac;
    setBusy(label);
    setMessage('');
    const timer = setTimeout(() => ac.abort('tempo'), timeout);
    try {
      await Promise.race([
        work(ac.signal),
        new Promise<never>((_, reject) =>
          ac.signal.addEventListener(
            'abort',
            () =>
              reject(
                Error(
                  'Espera encerrada. Se havia uma gravação em andamento, releia o Puter para conferir.',
                ),
              ),
            { once: true },
          ),
        ),
      ]);
    } catch (err) {
      if (runRef.current === ac) {
        if (err instanceof ChangedAccount) {
          setRemote([]);
          setReady(false);
          resetForm();
        }
        const code = err && typeof err === 'object' && 'error' in err ? err.error : null;
        setMessage(
          code === 'auth_window_closed' || code === 'popup_blocked'
            ? 'A entrada no Puter foi cancelada ou a janela foi bloqueada. A lista local não mudou.'
            : err instanceof Error && !(err instanceof TypeError)
              ? err.message
              : 'Não foi possível confirmar a operação no Puter. Verifique a conexão, a conta ou a cota e releia a lista.',
        );
      }
    } finally {
      clearTimeout(timer);
      if (runRef.current === ac) {
        runRef.current = null;
        setBusy('');
      }
    }
  }
  function prepare() {
    void run('Preparando o Puter.js…', async (s) => {
      const p = await loadPuter();
      s.throwIfAborted();
      setSdk(p);
      setMessage('Puter.js pronto. Escolha sua conta para abrir a lista.');
    });
  }
  function open() {
    if (!sdk) return;
    void run(
      'Aguardando a conta Puter…',
      async (s) => {
        const connected = await connectList(sdk, scope, s);
        s.throwIfAborted();
        resetForm();
        setList(connected);
        setReady(false);
        setRemote([]);
        const rows = await cloudTasks(connected, s);
        setRemote(rows);
        setReady(true);
        setMessage('Lista do Puter aberta. Nenhuma tarefa local foi enviada.');
      },
      90000,
    );
  }
  function close() {
    runRef.current?.abort();
    runRef.current = null;
    setBusy('');
    setList(null);
    setReady(false);
    setRemote([]);
    resetForm();
    if (sdk && sdk.env !== 'app') sdk.auth.signOut();
    setSdk(null);
    setMessage('Lista do Puter fechada. Você está na lista deste aparelho.');
  }
  function refresh() {
    if (list)
      void run('Lendo tarefas no Puter…', async (s) => {
        setReady(false);
        setRemote(await cloudTasks(list, s));
        setReady(true);
        setMessage('Lista do Puter atualizada.');
      });
  }
  function mutate(t: Task, action: 'add' | 'toggle' | 'remove') {
    if (locked) return;
    const success = () => {
      if (action === 'add') {
        setTitle('');
        setDate('');
        setFilter('todas');
      }
      setMessage(
        action === 'add'
          ? 'Tarefa adicionada.'
          : action === 'remove'
            ? 'Tarefa removida.'
            : 'Estado da tarefa atualizado.',
      );
    };
    if (!list) {
      try {
        updateLocal((old) =>
          action === 'add'
            ? addMissing(old, [t])
            : action === 'remove'
              ? old.filter((x) => x.id !== t.id)
              : old.map((x) => (x.id === t.id ? { ...x, done: t.done } : x)),
        );
        success();
      } catch (e) {
        setMessage((e as Error).message);
      }
      return;
    }
    void run('Guardando a mudança no Puter…', async (s) => {
      if (action === 'add' && remote.length >= LIMIT)
        throw new Error(`A lista comporta até ${LIMIT} tarefas.`);
      setReady(false);
      await writeTask(list, t, action, s);
      setRemote(await cloudTasks(list, s));
      setReady(true);
      success();
    });
  }
  function add(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || (date && !isDay(date))) {
      setMessage('Escreva um título e confira a data.');
      return;
    }
    mutate({ id: crypto.randomUUID(), title: title.trim(), date, done: false }, 'add');
  }
  function copyToPuter() {
    if (!list || locked || !copy) return;
    void run(
      'Copiando tarefas autorizadas…',
      async (s) => {
        setCopy(false);
        setReady(false);
        const there = await cloudTasks(list, s);
        const merged = addMissing(there, local);
        for (const t of merged.slice(there.length)) await writeTask(list, t, 'add', s);
        setRemote(await cloudTasks(list, s));
        setReady(true);
        setMessage('Cópia concluída. As tarefas que já estavam no Puter não foram substituídas.');
      },
      60000,
    );
  }
  return (
    <>
      <section className="task-location" aria-label="Onde ficam as tarefas">
        <Icon name={list ? 'shield' : 'monitor'} size={23} />
        <div>
          <h2>{list ? `Lista de ${list.name} no Puter` : 'Lista deste aparelho'}</h2>
          <p>
            {list
              ? 'As alterações vão para sua conta Puter, separadas por perfil Prisma. Não alteram as tarefas locais nem as notas escolares.'
              : 'Suas tarefas ficam neste navegador e funcionam sem o Puter. No estudo livre, a lista é compartilhada por quem usar este perfil do navegador.'}
          </p>
          <div className="task-cloud-actions">
            {list ? (
              <>
                <button className="trail-link" disabled={!!busy} onClick={refresh}>
                  Reler do Puter
                </button>
                <button className="trail-link" onClick={close}>
                  Fechar lista do Puter
                </button>
              </>
            ) : sdk ? (
              <button className="trail-secondary" disabled={!!busy} onClick={open}>
                Conectar ao Puter
              </button>
            ) : (
              <button className="trail-link" disabled={!!busy} onClick={prepare}>
                Usar Puter.js para guardar tarefas <Icon name="arrow" size={14} />
              </button>
            )}
          </div>
          {!list && sdk && (
            <p className="trail-footnote">
              A entrada abre uma janela do Puter. O armazenamento segue a cota da sua conta. Abrir a
              lista não envia tarefas deste aparelho.
            </p>
          )}
          {list &&
            ready &&
            missing.length > 0 &&
            (!copy ? (
              <button className="trail-link" disabled={locked} onClick={() => setCopy(true)}>
                Copiar tarefas deste aparelho ({missing.length})
              </button>
            ) : (
              <div className="task-consent">
                <p>
                  Copiar {missing.length} tarefa(s) para <b>{list.name}</b>? Serão enviados título,
                  data, estado e referência do material, não os indícios de desempenho. Confira se
                  os títulos não contêm informações pessoais.
                </p>
                <div className="trail-actions">
                  <button className="trail-primary" disabled={locked} onClick={copyToPuter}>
                    Confirmar cópia
                  </button>
                  <button className="trail-secondary" onClick={() => setCopy(false)}>
                    Não copiar
                  </button>
                </div>
              </div>
            ))}
        </div>
      </section>
      <div className="trail-feedback" role="status">
        {busy || message}
      </div>
      <section className="task-sheet" aria-labelledby="add-title">
        <h2 id="add-title">Anotar uma tarefa</h2>
        <form onSubmit={add}>
          <label>
            O que vou fazer?
            <input
              maxLength={160}
              required
              disabled={locked}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: comparar duas cercas"
            />
          </label>
          <label>
            Data <small>(opcional)</small>
            <input
              aria-label="Data da tarefa (opcional)"
              type="date"
              min="2000-01-01"
              max="2099-12-31"
              value={date}
              disabled={locked}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <button className="trail-primary" disabled={locked || !title.trim()}>
            Adicionar tarefa
          </button>
        </form>
      </section>
      <section className="task-register" aria-labelledby="list-title">
        <div className="trail-rubric">
          <span>Registro pessoal</span>
          <span>
            {items.length} de {LIMIT} tarefas
          </span>
        </div>
        <h2 id="list-title">O que ficou para fazer</h2>
        <div className="task-filters" role="group" aria-label="Mostrar tarefas">
          {[
            ['todas', 'Todas', items.length],
            ['pendentes', 'Pendentes', pending],
            ['concluidas', 'Concluídas', items.length - pending],
          ].map(([id, label, n]) => (
            <button key={id} aria-pressed={filter === id} onClick={() => setFilter(String(id))}>
              {label} <b>{n}</b>
            </button>
          ))}
        </div>
        {!ready && list && (
          <p>
            {busy
              ? 'Consultando a lista…'
              : 'A lista na nuvem precisa ser confirmada. Use “Reler do Puter” antes de continuar.'}
          </p>
        )}
        {visible.length ? (
          <ul className="task-list">
            {visible.map((t) => (
              <li key={t.id} className={t.done ? 'is-done' : ''}>
                <label>
                  <input
                    type="checkbox"
                    checked={t.done}
                    disabled={locked}
                    onChange={() => mutate({ ...t, done: !t.done }, 'toggle')}
                  />
                  <span>{t.title}</span>
                </label>
                <div className="task-data">
                  {t.date && <time dateTime={t.date}>{displayDay(t.date)}</time>}
                  {t.resource && <a href={material(t.resource).href}>Abrir material</a>}
                </div>
                <button
                  className="task-delete"
                  disabled={locked}
                  onClick={() => mutate(t, 'remove')}
                  aria-label={'Excluir tarefa: ' + t.title}
                >
                  Excluir
                </button>
              </li>
            ))}
          </ul>
        ) : (
          (!list || ready) && (
            <div className="task-empty">
              <Icon name="notes" size={26} />
              <p>
                {items.length ? 'Nenhuma tarefa neste filtro.' : 'Nenhuma tarefa por enquanto.'}
              </p>
              {!items.length && (
                <span>
                  Anote a primeira acima ou <a href="#/trilha">traga as sessões de uma trilha</a>.
                </span>
              )}
            </div>
          )
        )}
      </section>
    </>
  );
}
