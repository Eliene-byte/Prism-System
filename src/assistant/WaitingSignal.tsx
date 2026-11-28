import { useId, type Ref } from 'react';

const glass = 'm43 8 17 30-24 8-13-7z';
const beams = [
  ['m4 35 28-10 21 2', '#d4e6cc'],
  ['m53 27 30-12', '#f5c786'],
  ['m54 30 30-4', '#a4deb7'],
  ['m55 32 28 6', '#a1cbe2'],
  ['m55 34 23 12', '#cbb5db'],
] as const;
// One travelling highlight, not a progress bar. A provider event changes only
// the caption. The sweep keeps its phase until this pending row unmounts.
export function WaitingSignal({
  message,
  anchor,
  example = false,
}: {
  message: string;
  anchor?: Ref<HTMLDivElement>;
  example?: boolean;
}) {
  const id = useId(),
    surface = `${id}-surface`,
    light = `${id}-light`,
    aperture = `${id}-aperture`;
  return (
    <div className="chat-thinking" ref={anchor} aria-hidden={example ? undefined : true}>
      <svg
        className="wait-optic"
        width="76"
        height="48"
        viewBox="0 0 88 56"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient
            id={surface}
            x1="20"
            y1="4"
            x2="68"
            y2="54"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#294e41" />
            <stop offset="1" stopColor="#162f2b" />
          </linearGradient>
          <linearGradient id={light}>
            <stop stopColor="#ffffed" stopOpacity="0" />
            <stop offset=".54" stopColor="#ffffed" />
            <stop offset="1" stopColor="#ffffed" stopOpacity="0" />
          </linearGradient>
          <mask id={aperture} maskUnits="userSpaceOnUse" x="0" y="0" width="88" height="56">
            <path d={glass} fill="white" opacity=".34" />
            <g stroke="white" strokeWidth="2.5" strokeLinecap="round">
              {beams.map(([d]) => (
                <path key={d} d={d} />
              ))}
            </g>
          </mask>
        </defs>
        <rect
          x=".5"
          y=".5"
          width="87"
          height="55"
          rx="12"
          fill={`url(#${surface})`}
          stroke="#315346"
        />
        <path
          d="M8 11h5m-2.5-2.5v5M77 46h4m-2-2v4"
          stroke="#a4c3af"
          strokeOpacity=".38"
          strokeWidth=".8"
        />
        <path d={glass} fill="#8baea0" stroke="#d5e8d7" strokeLinejoin="round" />
        <path d="m43 8-7 38 24-8z" fill="#4e7a68" stroke="#c4dec7" strokeLinejoin="round" />
        <g strokeLinecap="round" strokeWidth="1.6">
          {beams.map(([d, color]) => (
            <path key={d} d={d} stroke={color} />
          ))}
        </g>
        <g mask={`url(#${aperture})`}>
          <rect
            className="wait-sweep"
            x="-28"
            y="0"
            width="27"
            height="56"
            fill={`url(#${light})`}
          />
        </g>
      </svg>
      <div className="wait-caption">
        <b>{example ? 'Exemplo de espera' : 'Assistente Prisma'}</b>
        <span>{message}</span>
      </div>
    </div>
  );
}
