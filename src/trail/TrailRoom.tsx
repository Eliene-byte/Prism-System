import { Icon } from '../components/Marks';
import type { AtlasState } from '../learning/useAtlas';
import type { User } from '../school/model';
import type { ReadingState } from '../useReading';
import { restorePlan } from './plan';
import { readTasks } from './tasks';
import { useNotebook } from './useNotebook';
import Planner from './Planner';
import TaskList from './TaskList';
import './trail.css';

export default function TrailRoom({
  detail,
  drafts,
  reading,
  atlas,
  user,
}: {
  detail: string;
  drafts: Map<string, unknown>;
  reading: ReadingState;
  atlas: AtlasState;
  user: User | null;
}) {
  const scope = user?.id || 'estudo-livre',
    tasksOpen = detail === 'tarefas';
  const plan = useNotebook(drafts, scope, 'plano', restorePlan),
    tasks = useNotebook(drafts, scope, 'tarefas', readTasks);
  return (
    <div className="trail-room">
      <header className="trail-head">
        <span className="trail-kicker">
          <Icon name="map" size={17} /> Caderno de planejamento
        </span>
        <h1 id="page-title">
          {tasksOpen ? 'Minhas tarefas' : 'Minha trilha de estudos'}
          <span>.</span>
        </h1>
        <p>
          {tasksOpen
            ? 'Reserve o que fazer, abra o material e marque o que terminou.'
            : 'Transforme o que você já estudou em uma sequência de prática e revisão.'}
        </p>
        <svg className="trail-engraving" viewBox="0 0 208 104" fill="none" aria-hidden="true">
          <path
            d="M8 21H200M8 52H200M8 83H200M36 8V96M102 8V96M168 8V96"
            stroke="currentColor"
            opacity=".25"
            strokeDasharray="2 5"
          />
          {tasksOpen ? (
            <g stroke="currentColor" strokeWidth="2.5">
              <rect x="32" y="14" width="15" height="15" rx="2" />
              <path d="m35 21 3 3 7-8M60 21h100" />
              <rect x="32" y="45" width="15" height="15" rx="2" />
              <path d="M60 52h124" />
              <rect x="32" y="76" width="15" height="15" rx="2" />
              <path d="M60 83h84" />
            </g>
          ) : (
            <>
              <path d="M13 82Q25 82 36 66T102 50 168 20h25" stroke="currentColor" strokeWidth="3" />
              <path
                d="M13 92Q25 92 36 80T102 64 168 34h25"
                stroke="currentColor"
                strokeDasharray="4 4"
              />
              {[
                [36, 66],
                [102, 50],
                [168, 20],
              ].map(([x, y]) => (
                <g key={x}>
                  <circle cx={x} cy={y} r="6" fill="currentColor" />
                  <circle cx={x} cy={y + 14} r="3" fill="currentColor" />
                </g>
              ))}
            </>
          )}
        </svg>
      </header>
      <nav aria-label="Caderno de planejamento" className="trail-tabs">
        <a href="#/trilha" aria-current={!tasksOpen ? 'page' : undefined}>
          <Icon name="map" size={16} /> Planejar trilha
        </a>
        <a href="#/trilha/tarefas" aria-current={tasksOpen ? 'page' : undefined}>
          <Icon name="practice" size={16} /> Lista de tarefas
        </a>
      </nav>
      {(!tasks.persistent || !plan.persistent) && (
        <p role="status" className="trail-message">
          O navegador não permitiu guardar a última mudança. Ela está disponível apenas nesta
          sessão.
        </p>
      )}
      {tasksOpen ? (
        <TaskList scope={scope} local={tasks.value} updateLocal={tasks.update} />
      ) : (
        <Planner
          key={user?.noClass ? 'individual' : 'portal'}
          reading={reading}
          atlas={atlas}
          user={user}
          plan={plan.value}
          save={(p) => plan.update(() => p)}
          tasks={tasks.value}
          updateTasks={tasks.update}
        />
      )}
    </div>
  );
}
