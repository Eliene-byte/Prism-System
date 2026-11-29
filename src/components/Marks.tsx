import type { CSSProperties } from 'react';

const paths = {
  copy: (
    <>
      <rect x="8" y="8" width="12" height="13" rx="2" />
      <path d="M16 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2" />
    </>
  ),
  sidebar: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M9 4v16" />
    </>
  ),
  compose: (
    <>
      <path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" />
      <path d="m11 11 7.5-7.5a1.8 1.8 0 0 1 2.5 2.5L13.5 13.5l-3.4 1z" />
    </>
  ),
  tune: (
    <>
      <path d="M3 7h5m4 0h9M3 17h10m4 0h4" />
      <circle cx="10" cy="7" r="2" />
      <circle cx="15" cy="17" r="2" />
    </>
  ),
  voice: (
    <>
      <path d="M3 9h4l5-4v14l-5-4H3zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
    </>
  ),
  pause: <path d="M8 5v14m8-14v14" />,
  talk: (
    <>
      <path d="M18.5 12.5a3 3 0 0 1-3 3H9L4 19v-4.8a3 3 0 0 1-1.5-2.6V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3z" />
      <path d="M8 8h5m-5 3h3m3 7h3.5L21 21v-4a3 3 0 0 0 1-2.2V9" />
    </>
  ),
  send: (
    <>
      <path d="m3 10 18-7-5 18-4.8-6.5L3 10Z M11.2 14.5 21 3" />
    </>
  ),
  shield: (
    <>
      <path d="m12 2 8 3v6c0 5.4-3.7 8.8-8 11-4.3-2.2-8-5.6-8-11V5z" />
      <path d="m8 11 3 3 5-5" />
    </>
  ),
  school: (
    <>
      <path d="m2 11 10-8 10 8M5 9v12h14V9M2 21h20M10 21v-6h4v6M7 13h1m8 0h1" />
      <circle cx="12" cy="9" r="1.7" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m16.4 7.6-2.8 6-6 2.8 2.8-6zM10.4 10.4l3.2 3.2" />
    </>
  ),
  flask: (
    <>
      <path d="M9 3h6m-5 0v6.5L4.5 18a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V3M8 14h8" />
      <path d="M10 17h.01m3.5 1.5h.01" />
    </>
  ),
  map: (
    <>
      <path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16" />
    </>
  ),
  sprout: (
    <>
      <path d="M12 21v-8M5 20.5q7-3 14 0M12 15C7 15 4 12 4 7c5 0 8 3 8 8Zm0-3c0-5 3-8 8-8 0 5-3 8-8 8Z" />
    </>
  ),
  flag: (
    <>
      <path d="M5 22V3m0 1c4-3 9 3 15 0l-2.6 4L20 12c-6 3-11-3-15 0" />
    </>
  ),
  desk: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.2" />
      <rect x="14" y="3" width="7" height="7" rx="1.2" />
      <rect x="3" y="14" width="7" height="7" rx="1.2" />
      <rect x="14" y="14" width="7" height="7" rx="1.2" />
    </>
  ),
  books: (
    <>
      <rect x="3" y="4" width="4.5" height="16" rx=".7" />
      <path d="M3 7h4.5M3 17h4.5" />
      <rect x="9" y="4" width="4.5" height="16" rx=".7" />
      <path d="m15 5 4-1 3.5 15.5-4 .9zM15.7 8l4-1" />
    </>
  ),
  practice: (
    <>
      <rect x="4.5" y="4.5" width="15" height="17" rx="2" />
      <rect x="8.5" y="2.5" width="7" height="4" rx="1" fill="var(--icon-paper, none)" />
      <path d="m8 13 2.4 2.4L16 10" />
    </>
  ),
  notes: (
    <>
      <path d="M6 3h13a1.5 1.5 0 0 1 1.5 1.5V20H6zM8.5 3v17M3 6h4.5M3 10h4.5M3 14h4.5M3 18h4.5M11.5 8H17m-5.5 4h4" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5.5" width="18" height="16" rx="2" />
      <path d="M7.5 3v5m9-5v5M3 10h18M7 14h2m3 0h2m-7 4h2" />
    </>
  ),
  cap: (
    <>
      <path d="m2 9 10-5 10 5-10 5zM6 11v5c3.8 3 8.2 3 12 0v-5M22 9v7" />
    </>
  ),
  spark: (
    <>
      <path d="m12 2 2.4 7.4L22 12l-7.6 2.5L12 22l-2.5-7.5L2 12l7.5-2.6z" />
    </>
  ),
  pencil: (
    <>
      <path d="m4 16 11.6-11.6a2 2 0 0 1 2.8 0l1.4 1.4a2 2 0 0 1 0 2.8L8.2 20.2 3 21zM13.7 6.3l4 4M4.4 16.2l3.8 3.8" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  chart: (
    <>
      <path d="M3 3v18h18M7 16v-4m5 4V8m5 8V5" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="11" r="8" />
      <ellipse cx="12" cy="11" rx="4" ry="8" transform="rotate(20 12 11)" />
      <path d="M5 8.5c5 2.5 9 4 14.5 5M8 22h8m-4-3v3" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 1.5v3m0 15v3m-10.5-10.5h3m15 0h3M4.5 4.5l2 2m11 11 2 2m0-15-2 2m-11 11-2 2" />
    </>
  ),
  trash: (
    <>
      <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21v-2c0-6 16-6 16 0v2" />
    </>
  ),

  arrow: (
    <>
      <path d="M4 12h15m-6-6 6 6-6 6" />
    </>
  ),
  back: (
    <>
      <path d="M20 12H5m6-6-6 6 6 6" />
    </>
  ),
  diagonal: (
    <>
      <path d="M5.5 18.5 18 6M6.5 6H18v11.5" />
    </>
  ),
  play: <path d="m8 5 11 7-11 7z" />,
  forward: (
    <>
      <path d="m5 6 6 6-6 6m7-12 6 6-6 6" />
    </>
  ),
  replay: (
    <>
      <path d="M4 10a8 8 0 1 1 .6 6M4 4v6h6" />
    </>
  ),
  up: (
    <>
      <path d="M12 20V4m-6 6 6-6 6 6" />
    </>
  ),
  down: <path d="m6 9 6 6 6-6" />,
  left: <path d="m14.5 5-7 7 7 7" />,
  right: <path d="m9 5 7 7-7 7" />,
  book: (
    <>
      <path d="M3 4.8c3.2-1.1 6.4-.6 9 1.3 2.7-1.9 5.9-2.4 9-1.3V19c-3.3-1-6.3-.6-9 1.2-2.8-1.8-5.7-2.2-9-1.2Z" />
      <path d="M12 6.2v14" />
    </>
  ),
  feather: (
    <>
      <path d="M19.2 3.8c-3.7-.5-7.7 1.2-9.9 4.2-2.1 2.9-2.5 6-2.1 9 3.4.6 6.5-.5 9-3.2 2.5-2.7 3.4-6.1 3-10Z" />
      <path d="m3.5 21 11.6-12.3M9 15l4.4-.4" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 10 5-10 5L2 8Zm-9 9.5 9 4.5 9-4.5M3 17l9 4.5 9-4.5" />
    </>
  ),
  menu: (
    <>
      <path d="M3 6.5h18M3 12h18M3 17.5h18" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  check: <path d="m4.5 12.5 5.1 5L20 6.5" />,
  search: (
    <>
      <circle cx="10" cy="10" r="6.5" />
      <path d="m15 15 6 6" />
    </>
  ),
  bookmark: <path d="M6 3.5h12v17l-6-4-6 4Z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6.5V12l3.8 2.2" />
    </>
  ),
  download: (
    <>
      <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
    </>
  ),
  monitor: (
    <>
      <rect x="2.5" y="4" width="19" height="13" rx="1.6" />
      <path d="M12 17v3.5m-4 .5h8" />
    </>
  ),
  lamp: (
    <>
      <path d="M8.6 15.5c-.2-2.5-2.8-3.2-2.8-7A6.2 6.2 0 0 1 18.2 8.5c0 3.8-2.6 4.5-2.8 7Zm.9 3h5m-4 2h3" />
    </>
  ),
  file: (
    <>
      <path d="M5 2.8h9l5 5V21H5zM13.5 3v5.5H19M8.5 12h7m-7 3.5h5" />
    </>
  ),
} as const;

export type IconName = keyof typeof paths;

export function Icon({
  name,
  size = 18,
  className = '',
  style,
}: {
  name: keyof typeof paths;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      {paths[name]}
    </svg>
  );
}

export function PrismMark({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 43 44" fill="none" aria-hidden="true">
      <path d="m21.2 1.6-20 32.6 21.7-6.1Z" fill="currentColor" />
      <path d="m21.2 1.6 1.7 26.5 18.3 6.2Z" fill="currentColor" opacity=".76" />
      <path d="m1.2 34.2 21.7-6.1 18.3 6.2-19.4 8.1Z" fill="currentColor" />
      <g stroke="var(--logo-line, #f8f7ef)" strokeWidth=".9" fill="none">
        <path d="m21.2 1.6 1.7 26.5 18.3 6.2m-40-.1 21.7-6.1" />
        <path d="m17.7 7.4 1.2 21.8M14 13.5l.7 16.8m-4.6-10.5.5 11.7" opacity=".7" />
      </g>
    </svg>
  );
}

export function Brand() {
  return (
    <span className="brand">
      <PrismMark className="brand-mark" />
      <span className="brand-type">
        <span className="brand-kicker">Sistema </span>
        <span className="brand-name">Prisma</span>
      </span>
    </span>
  );
}

export function Geometry({ kind }: { kind: 'prisma' | 'medidas' }) {
  if (kind === 'medidas')
    return (
      <svg
        role="img"
        aria-label="Retângulo de três metros de comprimento e dois metros de largura"
        viewBox="0 0 360 215"
        className="diagram"
      >
        <defs>
          <pattern id="quadriculado" width="12" height="12" patternUnits="userSpaceOnUse">
            <path d="M12 0H0v12" fill="none" stroke="var(--grid-ink, #899b7c)" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width="360" height="215" fill="url(#quadriculado)" />
        <rect
          x="75"
          y="47"
          width="180"
          height="120"
          fill="var(--plot-face, #8ba777)"
          fillOpacity=".23"
          stroke="var(--plot-ink, #31583d)"
          strokeWidth="2"
        />
        <g fill="none" stroke="var(--plot-ink, #597252)" strokeWidth="1.3">
          <path d="M75 27h180M75 21v12m180-12v12M275 47v120m-5-120h10m-10 120h10" />
        </g>
        <g fill="var(--plot-ink, #31583d)" fontWeight="550" fontSize="20">
          <text x="148" y="20">
            3 m
          </text>
          <text x="284" y="111">
            2 m
          </text>
        </g>
      </svg>
    );
  return (
    <svg
      role="img"
      aria-label="Feixe de luz branca passando por um prisma e se separando em diferentes cores"
      viewBox="0 0 360 215"
      className="diagram"
    >
      <defs>
        <pattern id="papel-diagrama" width="17" height="17" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".8" fill="#859477" opacity=".45" />
        </pattern>
      </defs>
      <rect width="360" height="215" fill="url(#papel-diagrama)" />
      <path
        d="m158 34 62 124h-126z"
        fill="#e4e9d9"
        fillOpacity=".78"
        stroke="#39583d"
        strokeWidth="1.8"
      />
      <path
        d="m158 34 18-10 63 124-19 10m19-10H114"
        fill="none"
        stroke="#73886b"
        strokeWidth="1.3"
      />
      <path d="M2 130 119 112l75 1" stroke="#b49b65" strokeWidth="5.6" fill="none" />
      <path d="m2 130 117-18 75 1" stroke="#fffdf1" strokeWidth="3.1" fill="none" />
      {['#b6624b', '#cb884e', '#c5aa53', '#809360', '#588a88', '#677596', '#92728d'].map(
        (color, i) => (
          <path
            key={color}
            d={`M${196 + i * 0.6} ${113 + i * 1.15} L355 ${132 + i * 9}`}
            stroke={color}
            strokeWidth="3.5"
            fill="none"
          />
        ),
      )}
      <text
        x="28"
        y="109"
        fill="#58604e"
        fontWeight="550"
        fontSize="16"
        transform="rotate(-9 28 109)"
      >
        Luz branca
      </text>
    </svg>
  );
}
