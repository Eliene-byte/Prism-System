import { useId } from 'react';

// Hours from *local solar noon*, not Brazilian civil time. A polar disc at equinox:
// illumination stays on the left, the marker and the land turn together about the north pole.
export function skyAt(hour: number) {
  if (hour === 0 || hour === 24) return 'Meio-dia em Macapá';
  if (hour === 6) return 'O Sol se põe em Macapá';
  if (hour === 12) return 'Meia-noite em Macapá';
  if (hour === 18) return 'O Sol nasce em Macapá';
  return hour < 6 ? 'É tarde em Macapá' : hour < 18 ? 'É noite em Macapá' : 'É manhã em Macapá';
}

export function PolarDisc({ hour }: { hour: number }) {
  const uid = useId(),
    r = 105,
    cx = 288,
    cy = 140,
    angle = ((180 - hour * 15) * Math.PI) / 180;
  const x = cx + r * Math.cos(angle),
    y = cy + r * Math.sin(angle);
  const tx = cx + (r + 21) * Math.cos(angle),
    ty = cy + (r + 21) * Math.sin(angle);
  const left = Math.cos(angle) < -0.1;
  // Keep the city label clear of the incoming rays and inside the plate, even at 320px.
  const labelY = left && ty > 86 && ty < 188 ? 199 : Math.max(19, Math.min(270, ty));
  const end = left ? tx - 17 : Math.min(tx + 22, 432);
  const labelX = left ? end - 4 : Math.min(end + 60, 477);
  return (
    <svg
      className="field-drawing"
      role="img"
      aria-labelledby={uid + '-title'}
      aria-describedby={uid + '-desc'}
      viewBox="0 0 482 284"
    >
      <title id={uid + '-title'}>Rotação da Terra vista do polo Norte</title>
      <desc
        id={uid + '-desc'}
      >{`A luz do Sol vem da esquerda. Após ${hour} ${hour === 1 ? 'hora' : 'horas'}, o disco girou ${hour * 15} graus. ${skyAt(hour)}. Modelo de equinócio, sem escala de distâncias.`}</desc>
      <defs>
        <pattern id={uid + '-night'} width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M-1 1 1-1M0 4 4 0m-1 5 2-2" stroke="#e0e5fa" opacity=".23" strokeWidth=".65" />
        </pattern>
      </defs>
      <g className="sun-beams" fill="none" stroke="#f0bf54" strokeWidth="1.25">
        {[111, 140, 169].map((v, i) => (
          <g key={v}>
            <path d={`M${i === 1 ? 65 : 45} ${v}H${i === 1 ? 143 : 153}`} />
            <path d={`m${i === 1 ? 136 : 146} ${v - 3.2} 7 3.2-7 3.2`} />
          </g>
        ))}
      </g>
      <g transform="translate(25 140)">
        <circle r="20" fill="#f0bf54" />
        {Array.from({ length: 18 }, (_, i) => (
          <path
            key={i}
            d="M0 -25v-5"
            transform={`rotate(${i * 20})`}
            stroke="#f0bf54"
            strokeWidth="1.4"
          />
        ))}
      </g>
      <text x="12" y="95" className="figure-ink">
        Luz do Sol
      </text>
      <g transform={`translate(${cx} ${cy})`}>
        <circle r="121" fill="none" stroke="#b6c6e5" strokeWidth=".75" />
        <g stroke="#c2d3e8">
          {Array.from({ length: 24 }, (_, i) => (
            <path
              key={i}
              d={`M0 -${i % 6 === 0 ? 128 : 118}V-111`}
              strokeWidth={i % 6 === 0 ? 1.6 : 1.15}
              transform={`rotate(${i * 15})`}
            />
          ))}
        </g>
        <g transform={`rotate(${-hour * 15})`} data-disc-angle={hour * 15}>
          <use
            href="/images/disco-polar.svg#hemisferio"
            x={-r}
            y={-r}
            width={r * 2}
            height={r * 2}
          />
        </g>
        <path d={`M0 -${r}a${r} ${r} 0 0 1 0 ${2 * r}Z`} fill="#252b60" fillOpacity=".68" />
        <path d={`M0 -${r}a${r} ${r} 0 0 1 0 ${2 * r}Z`} fill={`url(#${uid}-night)`} />
        <circle r={r} fill="none" stroke="#d8e8f1" strokeWidth="1.3" />
        <path d={`M0 -${r}V${r}`} stroke="#d8e8f1" strokeWidth=".85" />
        <circle r="5.2" fill="#334861" stroke="#e9e5ca" strokeWidth="1.15" />
        <circle cx="-1" cy="-1" r="1.8" fill="#f7f9f8" />
      </g>
      <g className="city-marker" stroke="#f0bf54" fill="none" strokeWidth="1.4">
        <path d={`M${x} ${y} L${tx} ${ty} L${end} ${labelY}`} />
        <circle cx={x} cy={y} r="5" fill="#f0bf54" stroke="#273653" strokeWidth="1.5" />
      </g>
      <text
        className="figure-ink place-name"
        textAnchor="end"
        x={labelX}
        y={labelY + (left ? 4 : -5)}
      >
        Macapá
      </text>
    </svg>
  );
}

export const plotShapes = [
  { cols: 6, rows: 3 },
  { cols: 9, rows: 2 },
] as const;

export function PlotTiles({ long }: { long: boolean }) {
  const uid = useId(),
    { cols, rows } = plotShapes[Number(long)],
    cell = 31,
    x = 255 - (cols * cell) / 2,
    y = 142 - (rows * cell) / 2;
  return (
    <svg
      className="field-drawing"
      viewBox="0 0 482 284"
      role="img"
      aria-labelledby={uid + '-title'}
    >
      <title
        id={uid + '-title'}
      >{`Canteiro de ${cols} por ${rows} metros. Dezoito quadrados de um metro de lado. Contorno de ${2 * (cols + rows)} metros.`}</title>
      <defs>
        <pattern
          id={uid + '-grid'}
          x={x}
          y={y}
          width={cell}
          height={cell}
          patternUnits="userSpaceOnUse"
        >
          <path d={`M${cell} 0H0v${cell}`} fill="none" stroke="#a6c2df" strokeWidth=".7" />
        </pattern>
        <g id={uid + '-plant'} fill="#53778c" stroke="#324e6c" strokeWidth=".8">
          <path d="M0 5Q-10 3-10-5Q-1-6 0 4Q2-7 10-8Q11 2 0 5Z" />
          <path d="M0 10V5m0 0-6-6m6 6 7-9" fill="none" />
        </g>
      </defs>
      <rect x="47" y="28" width="390" height="221" fill={`url(#${uid}-grid)`} />
      {Array.from({ length: cols * rows }, (_, i) => (
        <g
          key={i}
          transform={`translate(${x + (i % cols) * cell},${y + Math.floor(i / cols) * cell})`}
        >
          <rect width={cell} height={cell} fill="#c9dde4" stroke="#7190a8" strokeWidth="1" />
          <use
            href={`#${uid}-plant`}
            transform={`translate(${cell / 2} ${cell / 2}) rotate(${((i % 3) - 1) * 12})`}
          />
        </g>
      ))}
      <g stroke="#f0bf54" fill="none" strokeWidth="3">
        <rect x={x - 1.5} y={y - 1.5} width={cols * cell + 3} height={rows * cell + 3} />
      </g>
      {[
        [0, 0],
        [cols, 0],
        [0, rows],
        [cols, rows],
      ].map(([i, j]) => (
        <circle
          key={i + ':' + j}
          cx={x + i * cell}
          cy={y + j * cell}
          r="3.8"
          stroke="#293b5c"
          fill="#f0bf54"
        />
      ))}
      <g stroke="#d8e8f1" strokeWidth="1.15" fill="none">
        <path d={`M${x} ${y - 15}h${cols * cell}m0-5v10M${x} ${y - 20}v10`} />
        <path d={`M${x - 15} ${y}v${rows * cell}m-5 0h10M${x - 20} ${y}h10`} />
      </g>
      <text className="figure-ink" textAnchor="middle" x="255" y={y - 22}>
        {cols} m
      </text>
      <text className="figure-ink" textAnchor="end" x={x - 25} y="147">
        {rows} m
      </text>
    </svg>
  );
}

// One specimen, two fields of view: the lens is an enlarged use of exactly the same paths.
export function LeafLens({ edge }: { edge: boolean }) {
  const uid = useId(),
    lx = 359,
    ly = 122,
    lr = 69;
  // Feature coordinates in the drawing (midrib junction or margin).
  const px = edge ? 180 : 176,
    py = edge ? 81 : 143;
  return (
    <svg
      className="field-drawing"
      role="img"
      aria-labelledby={uid + '-title'}
      viewBox="0 0 482 284"
    >
      <title id={uid + '-title'}>
        {edge
          ? 'A lupa amplia o contorno contínuo da folha.'
          : 'A lupa amplia o encontro de uma nervura lateral com a nervura central.'}
      </title>
      <defs>
        <g id={uid + '-leaf'}>
          <path
            d="M76 222C81 169 121 92 180 81C205 77 234 76 264 53C253 94 254 114 233 145C195 201 134 222 76 222Z"
            fill="#cbdee2"
            stroke="#e9f3f5"
            strokeWidth="1.5"
          />
          <g fill="none" stroke="#54748a" strokeWidth="1.4">
            {[
              'M103 204Q99 181 110 151M118 192Q110 164 126 124M135 178Q130 147 147 104M154 161Q147 132 166 89M176 143Q172 114 187 81M195 125Q194 102 208 78M220 99Q223 85 231 73',
              'M107 201Q137 201 153 198M126 187Q159 191 183 179M145 169Q179 174 208 158M162 154Q195 156 226 140M184 135Q216 134 243 114M204 116Q227 113 251 94M225 95Q241 90 256 78',
            ].map((d) => (
              <path d={d} key={d} />
            ))}
          </g>
          <path
            d="M54 241C106 209 169 151 212 109Q242 78 264 53"
            fill="none"
            stroke="#3c5d77"
            strokeWidth="3"
          />
          <path d="M52 242Q64 236 76 223" stroke="#d8e8f1" strokeWidth="3" fill="none" />
        </g>
        <clipPath id={uid + '-glass'}>
          <circle cx={lx} cy={ly} r={lr} />
        </clipPath>
      </defs>
      <use href={`#${uid}-leaf`} />
      <g stroke="#f0bf54" fill="none" strokeWidth="1.3">
        <circle cx={px} cy={py} r={lr / 3} />
        <path d={`M${px + lr / 3} ${py}L${lx - lr} ${ly}`} />
      </g>
      <circle cx={lx} cy={ly} r={lr + 3} fill="#30477c" stroke="#cbd6ec" />
      <g clipPath={`url(#${uid}-glass)`}>
        <use
          href={`#${uid}-leaf`}
          transform={`translate(${lx} ${ly}) scale(3) translate(${-px} ${-py})`}
        />
      </g>
      <circle cx={lx} cy={ly} r={lr} fill="none" stroke="#f0bf54" strokeWidth="2" />
      <text x={lx} y="224" className="figure-ink" textAnchor="middle">
        {edge ? 'Borda da folha' : 'Nervura central'}
      </text>
    </svg>
  );
}
