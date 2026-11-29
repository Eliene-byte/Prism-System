import { useEffect, useRef, useState } from 'react';
import { Action, Figure, Metric, fmt, mod, nums, type Programs } from '../kit';
import { lines } from '../input';
const hex = (xs: number[]) =>
  '#' +
  xs
    .map((x) => Math.round(x).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
function rgb(h: number) {
  const a = 0.62 * Math.min(0.46, 1 - 0.46),
    channel = (n: number) => {
      const k = mod(n + h / 30, 12);
      return 255 * (0.46 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    };
  return hex([channel(0), channel(8), channel(4)]);
}
function luminance(s: string) {
  const ch = [1, 3, 5]
    .map((i) => parseInt(s.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return ch[0] * 0.2126 + ch[1] * 0.7152 + ch[2] * 0.0722;
}
const inks = [
  ['Musgo', '#3d684c'],
  ['Ocre', '#bf8a47'],
  ['Lago', '#577b9b'],
  ['Borracha', '#ffffff'],
];
const notes = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'];
export default {
  mistura_rgb({ v }) {
    const cor = hex(nums(v));
    return (
      <>
        <div className="pa-swatch" style={{ backgroundColor: cor }} aria-hidden="true" />
        <Metric label="Cor resultante" value={cor} note={`RGB (${v.join(', ')})`} />
      </>
    );
  },
  contraste({ v }) {
    const [a, b] = v.map(luminance),
      r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    return (
      <>
        <div
          className="pa-proof"
          role="img"
          aria-label="Amostra das cores escolhidas"
          style={{ color: v[0], backgroundColor: v[1] }}
        >
          <span aria-hidden="true">Aa</span>
        </div>
        <Metric
          label="Razão de contraste"
          value={`${fmt(r)}:1`}
          note={`AA normal (4,5:1): ${r >= 4.5 ? 'atinge' : 'não atinge'}. AA grande (3:1): ${r >= 3 ? 'atinge' : 'não atinge'}.`}
        />
      </>
    );
  },
  paleta({ v }) {
    const offsets =
        v[1] === 'Tríade' ? [0, 120, 240] : v[1] === 'Análoga' ? [0, -30, 30] : [0, 180],
      cs = offsets.map((d) => mod(+v[0] + d, 360));
    return (
      <>
        <Metric
          label="Cores da harmonia"
          value={v[1]}
          note="Saturação fixa em 62% e luminosidade em 46%."
        />
        <div className="pa-palette">
          {cs.map((h) => (
            <div key={h}>
              <i style={{ backgroundColor: rgb(h) }} />
              <b>{rgb(h)}</b>
              <small>{h}°</small>
            </div>
          ))}
        </div>
      </>
    );
  },
  recorte({ v }) {
    const [w, h] = nums(v),
      [rw, rh] = v[2].split(':').map(Number),
      k = Math.floor(Math.min(w / rw, h / rh)),
      x = k * rw,
      y = k * rh,
      s = Math.min(272 / w, 108 / h);
    return (
      <>
        <Metric
          label="Recorte central em pixels"
          value={k ? `${x} × ${y}` : 'Resolução insuficiente'}
          note={
            k
              ? `Mantém ${fmt((100 * x * y) / (w * h))}% dos pixels na razão exata ${v[2]}.`
              : 'Não cabe um múltiplo inteiro dessa proporção.'
          }
        />
        <Figure label="Quadro original e recorte central">
          <rect
            x={(300 - w * s) / 2}
            y={(132 - h * s) / 2}
            width={w * s}
            height={h * s}
            fill="#dce3dc"
          />
          {k > 0 && (
            <rect
              className="pa-shape"
              x={(300 - x * s) / 2}
              y={(132 - y * s) / 2}
              width={x * s}
              height={y * s}
            />
          )}
        </Figure>
      </>
    );
  },
  tipografia({ v }) {
    const [b, r] = nums(v);
    return (
      <>
        <Metric label="Maior corpo na escala" value={`${fmt(b * r ** 3, 1)} px`} />
        <div className="pa-type">
          {[0, 1, 2, 3].map((i) => (
            <div key={i}>
              <small>
                Nível {i + 1} · {fmt(b * r ** i, 1)} px
              </small>
              <span style={{ fontSize: b * r ** i }}>{v[2]}</span>
            </div>
          ))}
        </div>
      </>
    );
  },
  pixel_art: function PixelArt() {
    const [ink, setInk] = useState(0),
      [pixels, set] = useState<number[]>(() => Array(64).fill(3)),
      [focus, setFocus] = useState(0),
      grid = useRef<HTMLDivElement>(null);
    return (
      <>
        <div className="pa-tools" role="group" aria-label="Tintas">
          {inks.map(([name, color], i) => (
            <Action key={name} pressed={i === ink} run={() => setInk(i)}>
              <i className="pa-dot" style={{ backgroundColor: color }} />
              {name}
            </Action>
          ))}
        </div>
        <div className="pa-pixels" ref={grid} role="group" aria-label="Tela de oito por oito">
          {pixels.map((p, i) => (
            <button
              key={i}
              type="button"
              tabIndex={i === focus ? 0 : -1}
              aria-label={`Linha ${1 + (i >> 3)}, coluna ${1 + (i % 8)}: ${p === 3 ? 'vazia' : inks[p][0]}`}
              style={{ backgroundColor: inks[p][1] }}
              onFocus={() => setFocus(i)}
              onKeyDown={(e) => {
                const d: { [k: string]: number } = {
                  ArrowLeft: -1,
                  ArrowRight: 1,
                  ArrowUp: -8,
                  ArrowDown: 8,
                };
                if (Object.hasOwn(d, e.key)) {
                  e.preventDefault();
                  grid.current
                    ?.querySelectorAll('button')
                    [Math.max(0, Math.min(63, i + d[e.key]))]?.focus();
                }
              }}
              onClick={() => set(pixels.map((x, j) => (i === j ? ink : x)))}
            />
          ))}
        </div>
        <Metric
          label="Quadrados pintados"
          value={`${pixels.filter((x) => x !== 3).length} de 64`}
        />
      </>
    );
  },
  ritmo_grade: function Ritmo({ v }) {
    const [steps, set] = useState([true, false, true, false, true, false, true, false]),
      [cursor, seek] = useState(0),
      [playing, play] = useState(false),
      ms = 30000 / +v[0];
    useEffect(() => {
      if (!playing) return;
      const id = window.setInterval(() => seek((i) => (i + 1) % 8), ms);
      return () => clearInterval(id);
    }, [playing, ms]);
    return (
      <>
        <div className="pa-beats" role="group" aria-label="Oito passos do ritmo">
          {steps.map((on, i) => (
            <button
              type="button"
              key={i}
              aria-label={`Passo ${i + 1}`}
              aria-pressed={on}
              data-cursor={playing && cursor === i}
              onClick={() => set(steps.map((x, j) => (i === j ? !x : x)))}
            >
              {i + 1}
              <span aria-hidden="true">{on ? '●' : '·'}</span>
            </button>
          ))}
        </div>
        <div className="pa-tools">
          <Action run={() => play(!playing)}>{playing ? 'Pausar ritmo' : 'Percorrer ritmo'}</Action>
        </div>
        <Metric
          label="Batidas na sequência"
          value={`${steps.filter(Boolean).length} de 8`}
          note={`${fmt(ms)} ms por colcheia. Sequência visual, sem som.`}
        />
      </>
    );
  },
  escala_musical({ v }) {
    const root = notes.indexOf(v[0]),
      scale = (v[1] === 'Maior' ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10]).map(
        (s) => notes[(root + s) % 12],
      );
    return (
      <>
        <Metric
          label="Notas da escala"
          value={scale.join(' · ')}
          note="Teclas em ordem cromática; equivalências enarmônicas aparecem com sustenidos."
        />
        <ol className="pa-keys" aria-label="Doze semitons">
          {notes.map((n) => (
            <li key={n} data-active={scale.includes(n)}>
              {n}
              <small>{scale.indexOf(n) >= 0 ? `${scale.indexOf(n) + 1}º` : '—'}</small>
            </li>
          ))}
        </ol>
      </>
    );
  },
  storyboard: function Storyboard({ v }) {
    const scenes = lines(v[0]),
      [i, set] = useState(0);
    return (
      <>
        <div className="pa-story">
          <small>ROTEIRO · QUADRO {String(i + 1).padStart(2, '0')}</small>
          <p>{scenes[i]}</p>
        </div>
        <div className="pa-tools">
          <Action run={() => set(i - 1)} disabled={!i}>
            Cena anterior
          </Action>
          <Action run={() => set(i + 1)} disabled={i + 1 === scenes.length}>
            Próxima cena
          </Action>
        </div>
        <Metric label="Cena em exibição" value={`${i + 1} de ${scenes.length}`} />
      </>
    );
  },
  roseta({ v }) {
    const [n, w, r] = nums(v);
    return (
      <>
        <Figure label={`Roseta com ${n} pétalas e giro de ${r} graus`}>
          <g transform={`translate(150 66) rotate(${r})`}>
            {Array.from({ length: n }, (_, i) => (
              <ellipse
                key={i}
                transform={`rotate(${(360 * i) / n})`}
                cy="-28"
                cx="0"
                rx={w}
                ry="27"
                stroke="#775b38"
                fill="#d7aa64"
                fillOpacity=".55"
              />
            ))}
          </g>
          <circle cx="150" cy="66" r="5" fill="#365540" />
        </Figure>
        <Metric
          label="Ângulo entre pétalas"
          value={`${fmt(360 / n, 2)}°`}
          note={`${n} repetições completam uma volta.`}
        />
      </>
    );
  },
} satisfies Programs<'creative'>;
