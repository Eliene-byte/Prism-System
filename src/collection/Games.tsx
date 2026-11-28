import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Marks';
import { bookHref, type Edition } from './catalog';
import { Voice, guidance } from './Voice';
const names = {
  parear: 'Ache o par',
  contar: 'Um a um',
  padrao: 'Trilha de formas',
  ritmo: 'Eco do jardim',
};
type Game = keyof typeof names;
const forms = ['flor', 'folha', 'lua', 'estrela'] as const;
type Shape = (typeof forms)[number];
const soundName = { flor: 392, folha: 294, lua: 330, estrela: 440 };
const art = {
  flor: (
    <>
      <g fill="#e88459" stroke="#733b32" strokeWidth="1.5">
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="32" cy="18" rx="9.5" ry="13" transform={`rotate(${a} 32 32)`} />
        ))}
      </g>
      <circle cx="32" cy="32" r="8.5" fill="#ffdd84" stroke="#733b32" strokeWidth="2" />
    </>
  ),
  folha: (
    <>
      <path
        d="M10 51C3 24 26 8 56 7c0 28-13 51-42 46Z"
        fill="#75b49b"
        stroke="#284c43"
        strokeWidth="2"
      />
      <path d="m8 57 36-37m-22 24 1-13m9 3 10-1" fill="none" stroke="#284c43" strokeWidth="2.5" />
    </>
  ),
  lua: (
    <path
      d="M44 7a26 26 0 1 0 11 40C33 52 21 23 44 7Z"
      fill="#b6acd9"
      stroke="#564a7b"
      strokeWidth="2"
    />
  ),
  estrela: (
    <path
      d="m32 5 8 17 19 3-13 14 3 20-17-9-17 9 3-20L5 25l19-3Z"
      fill="#ecc85c"
      stroke="#715422"
      strokeWidth="2"
    />
  ),
};
function Symbol({ s }: { s: Shape }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {art[s]}
    </svg>
  );
}
const available = (e: Edition): Game[] =>
  e.id === 'nivel-1'
    ? ['parear']
    : e.id === 'nivel-2'
      ? ['ritmo', 'parear']
      : e.id === 'nivel-3'
        ? ['contar', 'parear', 'padrao']
        : e.id === 'nivel-4'
          ? ['padrao', 'parear', 'ritmo']
          : e.id === 'nivel-5'
            ? ['contar', 'padrao', 'ritmo', 'parear']
            : ['padrao', 'contar', 'ritmo', 'parear'];
const prompts = {
  parear: 'Qual figura tem a mesma forma?',
  contar: 'Quantas figuras há no grupo?',
  padrao: 'Quem vem depois?',
  ritmo: 'Faça o eco, no seu tempo.',
};
export function Games({ edition: e }: { edition: Edition }) {
  const games = available(e),
    [game, setGame] = useState<Game>(games[0]);
  return (
    <div className="edition-ui play-room">
      <a className="ed-back" href={bookHref(e.id)}>
        <Icon name="back" size={16} /> Voltar ao livro
      </a>
      <header className="play-head">
        <span className="ed-eyebrow">ATELIÊ DO BRINCAR · {e.label}</span>
        <h1>Brincar de descobrir</h1>
        <p>Pode apontar, tocar ou pedir que alguém toque por você.</p>
      </header>
      {games.length > 1 && (
        <div className="ed-filters" role="group" aria-label="Escolher brincadeira">
          {games.map((g) => (
            <button key={g} aria-pressed={g === game} onClick={() => setGame(g)}>
              {names[g]}
            </button>
          ))}
        </div>
      )}
      <GameBoard key={game + e.id} game={game} edition={e} />
    </div>
  );
}
function GameBoard({ game, edition }: { game: Game; edition: Edition }) {
  const [round, setRound] = useState(0),
    [feedback, setFeedback] = useState<'' | 'retry' | 'ok'>(''),
    [marked, setMarked] = useState<number[]>([]),
    [input, setInput] = useState<Shape[]>([]),
    [lit, setLit] = useState(-1),
    [ended, setEnded] = useState(false);
  const timers = useRef<number[]>([]),
    ctx = useRef<AudioContext | null>(null),
    token = useRef(0);
  const level = Number(edition.id.split('-')[1]) + (edition.stage === 'infantil' ? 0 : 5),
    k = round % 3,
    target = forms[(round + level - 1) % 4],
    other = forms[(round + level) % 4],
    third = forms[(round + level + 1) % 4],
    choices = level <= 2 ? [target, other] : [target, other, third],
    sequence: Shape[] =
      level <= 3 ? [target, other] : level === 4 ? [target, target, other] : [target, other, third],
    path = [...sequence, ...sequence, ...sequence.slice(0, k)],
    patternAnswer = sequence[k % sequence.length],
    count = Math.min(7, (level === 1 ? 1 : Math.max(1, level - 3)) + k),
    counts = [count, count + 1, Math.max(1, count - 1) === count ? count + 2 : count - 1],
    echo: Shape[] =
      level <= 2
        ? k === 1
          ? [other, target]
          : k === 2
            ? [target, target]
            : [target, other]
        : k === 1
          ? [other, target, other]
          : [target, other, target];
  const rotate = <T,>(xs: T[]) => {
    const pos = (round + 1) % xs.length;
    return [...xs.slice(pos), ...xs.slice(0, pos)];
  };
  function stopSeq() {
    token.current++;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setLit(-1);
  }
  useEffect(
    () => () => {
      token.current++;
      timers.current.forEach(clearTimeout);
      if (ctx.current) void ctx.current.close().catch(() => {});
    },
    [],
  );
  function tone(s: Shape) {
    const ac = ctx.current;
    if (!ac || ac.state !== 'running') return;
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.frequency.value = soundName[s];
    o.connect(g);
    g.connect(ac.destination);
    g.gain.setValueAtTime(0.0001, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.08, ac.currentTime + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.25);
    o.start();
    o.stop(ac.currentTime + 0.27);
  }
  async function playSeq() {
    stopSeq();
    const turn = token.current;
    try {
      if (!ctx.current && typeof AudioContext !== 'undefined') ctx.current = new AudioContext();
      await ctx.current?.resume();
    } catch {
      /* visual echo is always available */
    }
    if (token.current !== turn) return;
    echo.forEach((s, i) => {
      timers.current.push(
        window.setTimeout(() => {
          setLit(i);
          tone(s);
        }, i * 800),
      );
    });
    timers.current.push(window.setTimeout(() => setLit(-1), echo.length * 800));
  }
  function advance() {
    stopSeq();
    setInput([]);
    setMarked([]);
    setFeedback('');
    if (round === 2) setEnded(true);
    else setRound(round + 1);
  }
  function answer(ok: boolean) {
    setFeedback(ok ? 'ok' : 'retry');
  }
  function pick(s: Shape) {
    if (feedback === 'ok') return;
    if (game !== 'ritmo') {
      answer(s === (game === 'padrao' ? patternAnswer : target));
      return;
    }
    stopSeq();
    const draft = [...input, s];
    tone(s);
    if (s !== echo[input.length]) {
      setInput([]);
      answer(false);
    } else {
      setInput(draft);
      setFeedback(draft.length === echo.length ? 'ok' : '');
    }
  }
  const shown = game === 'parear' ? [target] : game === 'padrao' ? path : echo;
  if (ended)
    return (
      <section className="game-finish">
        <Icon name="sprout" size={45} />
        <h2>Fim desta brincadeira!</h2>
        <p>Vocês exploraram três pistas. Querem brincar de novo ou voltar à história?</p>
        <button
          className="ed-button"
          onClick={() => {
            setEnded(false);
            setRound(0);
          }}
        >
          <Icon name="replay" /> Jogar de novo
        </button>{' '}
        <a className="ed-button light" href={bookHref(edition.id)}>
          Voltar à história
        </a>
      </section>
    );
  return (
    <section className="game-board" aria-label={names[game]}>
      <div className="game-title">
        <div>
          <span className="ed-eyebrow">
            {names[game]} · PISTA {round + 1} DE 3
          </span>
          <h2>{prompts[game]}</h2>
        </div>
        <Voice key={game} clip={game} label="Ouvir como brincar" />
      </div>
      <p className="game-directions">
        {
          {
            parear: 'Encontre outra figura igual à de cima.',
            contar: 'Marque cada figura. Depois, escolha o número.',
            padrao: 'Siga o caminho com o dedo. Qual peça falta?',
            ritmo: 'Ouça ou veja a sequência e toque nas figuras na mesma ordem.',
          }[game]
        }
      </p>
      {game === 'contar' ? (
        <div className="count-targets" role="group" aria-label="Figuras para marcar">
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              aria-label={'Marcar figura ' + (i + 1)}
              aria-pressed={marked.includes(i)}
              onClick={() =>
                setMarked(marked.includes(i) ? marked.filter((x) => x !== i) : [...marked, i])
              }
            >
              <Symbol s={target} />
              {marked.includes(i) && <b aria-hidden="true">✓</b>}
            </button>
          ))}
          <span aria-live="polite">{marked.length} marcada(s)</span>
        </div>
      ) : (
        <div
          className={'game-prompt prompt-' + game}
          role="img"
          aria-label={
            (game === 'parear' ? 'Modelo: ' : 'Sequência: ') +
            shown.join(', ') +
            (game === 'padrao' ? ', espaço vazio' : '')
          }
        >
          {shown.map((s, i) => (
            <span key={i} className={i === lit ? 'is-lit' : ''}>
              <Symbol s={s} />
            </span>
          ))}
          {game === 'padrao' && <b>?</b>}
        </div>
      )}
      {game === 'ritmo' && (
        <div className="echo-controls">
          <button className="ed-button light" onClick={() => void playSeq()}>
            <Icon name="play" />
            Ouvir a sequência
          </button>
          <span aria-live="polite">Seu eco: {input.join(' · ') || 'aguardando'}</span>
        </div>
      )}
      <div className="game-answers" role="group" aria-label="Escolha uma resposta">
        {game === 'contar'
          ? rotate(counts).map((n) => (
              <button
                key={n}
                disabled={feedback === 'ok'}
                aria-label={'Escolher número ' + n}
                onClick={() => answer(n === count)}
              >
                <strong>{n}</strong>
                <span className="pips" aria-hidden="true">
                  {'●'.repeat(n)}
                </span>
              </button>
            ))
          : rotate(game === 'ritmo' ? [target, other] : choices).map((s) => (
              <button
                key={s}
                aria-label={'Escolher ' + s}
                disabled={feedback === 'ok'}
                onClick={() => pick(s)}
              >
                <Symbol s={s} />
                <span>{s}</span>
              </button>
            ))}
      </div>
      <div role="status" className={'game-feedback ' + feedback}>
        {feedback === 'retry'
          ? guidance.tente
          : feedback === 'ok'
            ? 'Você encontrou! Mostre como pensou.'
            : ''}
      </div>
      {feedback && (
        <div className="ed-actions">
          <Voice
            key={feedback}
            clip={feedback === 'ok' ? 'conseguiu' : 'tente'}
            label="Ouvir incentivo"
          />
          {feedback === 'ok' && (
            <button className="ed-button" onClick={advance}>
              {round === 2 ? 'Encerrar a brincadeira' : 'Próxima pista'}
              <Icon name="arrow" />
            </button>
          )}
        </div>
      )}
      <details className="ed-disclosure">
        <summary>Ler a orientação da voz</summary>
        <p>{guidance[game]}</p>
      </details>
    </section>
  );
}
