import { useEffect, useState } from 'react';
import { Action, Metric, Table, clock, fmt, mins, sum, type Programs } from '../kit';
import { columns, decimal, lines } from '../input';
const stages = ['A fazer', 'Em curso', 'Feito'],
  quads = ['Reservar para depois', 'Delegar se possível', 'Planejar', 'Fazer agora'],
  week = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const wins = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
const towerNames = ['A', 'B', 'C'];
function shuffled<T>(xs: T[]) {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export default {
  foco_pomodoro: function Foco({ v }) {
    const [pause, phase] = useState(false),
      [left, remain] = useState(+v[0] * 60),
      [end, until] = useState<number | null>(null);
    useEffect(() => {
      if (end === null) return;
      function tick() {
        const n = Math.max(0, Math.ceil((end! - Date.now()) / 1000));
        remain(n);
        if (!n) until(null);
      }
      tick();
      const id = window.setInterval(tick, 250);
      return () => clearInterval(id);
    }, [end]);
    function switchPhase() {
      phase(!pause);
      remain(+v[pause ? 0 : 1] * 60);
      until(null);
    }
    return (
      <>
        <div
          role="timer"
          aria-label={pause ? 'Tempo de pausa' : 'Tempo de foco'}
          className="pa-timer"
        >
          {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}
        </div>
        <div className="pa-tools">
          <Action
            disabled={!left}
            run={() => (end === null ? until(Date.now() + left * 1000) : until(null))}
          >
            {end === null ? 'Iniciar relógio' : 'Pausar relógio'}
          </Action>
          <Action run={switchPhase}>Ir para {pause ? 'foco' : 'pausa'}</Action>
        </div>
        <Metric
          label="Etapa atual"
          value={pause ? 'Pausa' : 'Foco'}
          note={
            left === 0
              ? 'Tempo concluído. Escolha quando começar a próxima etapa.'
              : end === null
                ? 'Relógio parado.'
                : 'Relógio em andamento.'
          }
        />
      </>
    );
  },
  kanban: function Kanban({ v }) {
    const tasks = lines(v[0]),
      [at, set] = useState(() => tasks.map(() => 0));
    return (
      <>
        <div className="pa-lanes">
          {stages.map((lane, c) => (
            <div key={lane}>
              <h4>
                {lane} <small>{at.filter((k) => k === c).length}</small>
              </h4>
              {!at.includes(c) && <small>Nenhuma tarefa</small>}
              {tasks.map(
                (t, i) =>
                  at[i] === c && (
                    <div className="pa-ticket" key={i}>
                      <b>{t}</b>
                      <div className="pa-tools">
                        {[-1, 1]
                          .filter((d) => c + d >= 0 && c + d < 3)
                          .map((d) => (
                            <Action
                              key={d}
                              label={`${t}: mover para ${stages[c + d]}`}
                              run={() => set(at.map((x, j) => (j === i ? c + d : x)))}
                            >
                              {d < 0 ? '←' : '→'} {stages[c + d]}
                            </Action>
                          ))}
                      </div>
                    </div>
                  ),
              )}
            </div>
          ))}
        </div>
        <Metric
          label="Tarefas feitas"
          value={`${at.filter((x) => x === 2).length} de ${tasks.length}`}
        />
      </>
    );
  },
  agenda_blocos({ v }) {
    const xs = columns(v[2]);
    let time = mins(v[0]);
    const rows = xs.map(([t, n], i) => {
      const from = time;
      time += decimal(n);
      const end = time;
      if (i < xs.length - 1) time += +v[1];
      return [t, clock(from), clock(end)];
    });
    return (
      <>
        <Metric
          label="Fim do último bloco"
          value={clock(time)}
          note={`${fmt(time - mins(v[0]))} minutos, incluindo pausas.`}
        />
        <Table caption="Horários dos blocos" head={['Atividade', 'Início', 'Fim']} rows={rows} />
      </>
    );
  },
  prioridades: function Prioridades({ v }) {
    const xs = lines(v[0]),
      [r, set] = useState(() => xs.map(() => 0));
    return (
      <>
        <div className="pa-checklist">
          {xs.map((s, i) => (
            <fieldset key={i}>
              <legend>{s}</legend>
              {['Urgente', 'Importante'].map((w, j) => (
                <label key={w}>
                  <input
                    type="checkbox"
                    aria-label={`${s}: ${w}`}
                    checked={!!(r[i] & (1 << j))}
                    onChange={() => set(r.map((n, k) => (i === k ? n ^ (1 << j) : n)))}
                  />
                  {w}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
        <Metric
          label="Para fazer agora"
          value={`${r.filter((n) => n === 3).length} de ${xs.length}`}
          note="Itens importantes e urgentes."
        />
        <Table
          caption="Matriz de decisão"
          head={['Próxima ação', 'Itens']}
          rows={[3, 2, 1, 0].map((k) => [
            quads[k],
            xs.filter((_, i) => r[i] === k).join('; ') || '—',
          ])}
        />
      </>
    );
  },
  habitos: function Habitos({ v }) {
    const xs = lines(v[0]),
      [marks, set] = useState(() => xs.map(() => 0)),
      total = sum(marks.map((n) => week.filter((_, j) => (1 << j) & n).length));
    return (
      <>
        <div className="pa-habits">
          {xs.map((s, i) => (
            <div key={s}>
              <b>{s}</b>
              <div>
                {week.map((day, j) => (
                  <Action
                    key={day}
                    label={`${s}: ${day}`}
                    pressed={!!(marks[i] & (1 << j))}
                    run={() => set(marks.map((n, k) => (k === i ? n ^ (1 << j) : n)))}
                  >
                    {day}
                  </Action>
                ))}
              </div>
            </div>
          ))}
        </div>
        <Metric label="Registros da semana" value={`${total} de ${xs.length * 7}`} />
      </>
    );
  },
  rodizio: function Rodizio({ v }) {
    const xs: (string | null)[] = lines(v[0]);
    if (xs.length % 2) xs.push(null);
    const rounds = xs.length - 1,
      [r, round] = useState(0);
    for (let i = 0; i < r; i++) xs.splice(1, 0, xs.pop()!);
    const pairs = xs
      .slice(0, xs.length / 2)
      .map((a, i) => [a ?? 'Folga', xs[xs.length - 1 - i] ?? 'Folga']);
    return (
      <>
        <Metric label="Rodada das duplas" value={`${r + 1} de ${rounds}`} />
        <Table caption="Encontros desta rodada" head={['Participante', 'Par']} rows={pairs} />
        <div className="pa-tools">
          <Action run={() => round(r - 1)} disabled={!r}>
            Rodada anterior
          </Action>
          <Action run={() => round(r + 1)} disabled={r + 1 === rounds}>
            Próxima rodada
          </Action>
        </div>
      </>
    );
  },
  votacao: function Votacao({ v }) {
    const xs = lines(v[0]),
      [votes, set] = useState(() => xs.map(() => 0)),
      hi = Math.max(...votes);
    return (
      <>
        <Metric
          label="Liderança no placar"
          value={hi ? xs.filter((_, i) => votes[i] === hi).join(' · ') : 'Sem votos'}
          note={`${sum(votes)} votos ao todo.`}
        />
        <div className="pa-votes">
          {xs.map((s, i) => (
            <div key={s}>
              <b>{s}</b>
              <span>{votes[i]}</span>
              {[-1, 1].map((d) => (
                <Action
                  key={d}
                  label={`${d > 0 ? 'Somar' : 'Retirar'} voto: ${s}`}
                  run={() => set(votes.map((n, j) => (i === j ? n + d : n)))}
                  disabled={d < 0 ? !votes[i] : votes[i] >= 9999}
                >
                  {d > 0 ? '+' : '−'}
                </Action>
              ))}
            </div>
          ))}
        </div>
      </>
    );
  },
  jogo_velha: function Velha() {
    const [xs, set] = useState<string[]>(() => Array(9).fill('')),
      win = wins.find((w) => xs[w[0]] && w.every((i) => xs[i] === xs[w[0]])),
      draw = xs.every(Boolean),
      turn = xs.filter(Boolean).length % 2 ? 'O' : 'X';
    return (
      <>
        <div className="pa-board" role="group" aria-label="Tabuleiro três por três">
          {xs.map((v, i) => (
            <button
              type="button"
              key={i}
              aria-label={`Casa ${i + 1}: ${v || 'livre'}`}
              disabled={!!(v || win || draw)}
              data-win={win?.includes(i) ?? false}
              onClick={() => set(xs.map((s, j) => (i === j ? turn : s)))}
            >
              {v || '·'}
            </button>
          ))}
        </div>
        <Metric
          label="Partida"
          value={win ? `Vitória de ${xs[win[0]]}` : draw ? 'Empate' : `Vez de ${turn}`}
        />
      </>
    );
  },
  memoria_pares: function Pares({ v }) {
    const letters =
        v[0] === 'Formas'
          ? ['●', '◆', '▲', '★']
          : v[0] === 'Letras'
            ? ['A', 'B', 'C', 'D']
            : ['1', '2', '3', '4'],
      [cards] = useState(() => shuffled([...letters, ...letters])),
      [open, show] = useState<number[]>([]),
      [done, match] = useState<number[]>([]),
      [tries, count] = useState(0);
    function flip(i: number) {
      if (open.length === 0) show([i]);
      else if (open.length === 1) {
        count(tries + 1);
        if (cards[open[0]] === cards[i]) {
          match([...done, open[0], i]);
          show([]);
        } else show([open[0], i]);
      }
    }
    return (
      <>
        <div className="pa-memory" role="group" aria-label="Oito cartas">
          {cards.map((s, i) => {
            const visible = done.includes(i) || open.includes(i);
            return (
              <button
                key={i}
                type="button"
                aria-label={`Carta ${i + 1}: ${visible ? s : 'fechada'}`}
                data-solved={done.includes(i)}
                disabled={open.length === 2 || visible}
                onClick={() => flip(i)}
              >
                {visible ? s : '?'}
              </button>
            );
          })}
        </div>
        {open.length === 2 && <Action run={() => show([])}>Ocultar e tentar outro par</Action>}
        <Metric
          label="Pares encontrados"
          value={`${done.length / 2} de 4`}
          note={`${tries} tentativas. ${done.length === 8 ? 'Jogo completo!' : open.length === 2 ? 'As cartas diferem.' : 'Escolha duas cartas.'}`}
        />
      </>
    );
  },
  torres_hanoi: function Hanoi({ v }) {
    const n = +v[0],
      [ts, set] = useState<number[][]>(() => [Array.from({ length: n }, (_, i) => n - i), [], []]),
      [from, pick] = useState<number | null>(null),
      [moves, count] = useState(0),
      [msg, say] = useState('Selecione a origem.'),
      end = ts[2].length === n;
    function touch(i: number) {
      if (from === null) {
        if (ts[i].length) {
          pick(i);
          say('Agora selecione o destino.');
        } else say('Essa torre está vazia.');
        return;
      }
      if (i === from) {
        pick(null);
        say('Seleção desfeita.');
        return;
      }
      const disk = ts[from].at(-1)!,
        top = ts[i].at(-1);
      if (top !== undefined && disk > top) {
        say('Um disco maior não cabe sobre um menor.');
        return;
      }
      set(ts.map((xs, j) => (j === from ? xs.slice(0, -1) : j === i ? [...xs, disk] : xs)));
      pick(null);
      count(moves + 1);
      say('Selecione a próxima origem.');
    }
    return (
      <>
        <div className="pa-towers" role="group" aria-label="Torres">
          {ts.map((xs, i) => (
            <button
              key={i}
              type="button"
              disabled={end}
              aria-pressed={from === i}
              aria-label={`Torre ${towerNames[i]}: ${xs.join(', ') || 'vazia'}`}
              onClick={() => touch(i)}
            >
              <span aria-hidden="true">
                {xs
                  .slice()
                  .reverse()
                  .map((d) => (
                    <i key={d} style={{ width: 25 + (70 * d) / n + '%' }} />
                  ))}
              </span>
              Torre {towerNames[i]}
            </button>
          ))}
        </div>
        <Metric
          label="Movimentos"
          value={String(moves)}
          note={end ? `Torre concluída! Mínimo possível: ${2 ** n - 1}.` : msg}
        />
      </>
    );
  },
} satisfies Programs<'play'>;
