import type { Area } from './catalog';
// Small original line drawings: a leaf, a construction, cartographic parallels, a spread of pages.
export function AreaDiagram({ area }: { area: Area }) {
  return (
    <svg
      className="area-diagram"
      width="106"
      height="90"
      viewBox="0 0 106 90"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      aria-hidden="true"
    >
      {area === 'natureza' ? (
        <>
          <path d="M16 86Q2 56 30 27Q56 1 98 3Q95 43 73 65Q48 87 16 86ZM13 89L86 16M23 76L21 48M36 64L34 37M49 51L48 24M60 40L62 16M29 72L55 72M43 58L67 57M56 46L79 42" />
        </>
      ) : area === 'matematica' ? (
        <>
          <path d="M5 76 47 4l44 72H5Zm17-10 25-43 26 43H22ZM47 4v72M4 76l87-1" />
          <circle cx="67" cy="49" r="31" />
          <path d="M16 85h81M99 10v67" strokeDasharray="2 4" />
        </>
      ) : area === 'humanas' ? (
        <g transform="rotate(-19 58 41)">
          <circle cx="58" cy="41" r="39" />
          <ellipse cx="58" cy="41" rx="17" ry="39" />
          <ellipse cx="58" cy="41" rx="31" ry="39" />
          <path d="M19 41h78M24 22q35 12 68 0M24 61q35-12 68 0M58 2v78" />
        </g>
      ) : (
        <>
          <path d="M3 31q27-12 47-1Q72 8 97 9v47Q75 57 50 78 28 67 3 76ZM50 30v48M10 38q21-8 32-2m-32 13q21-8 32-2m-32 13q21-8 32-2m16-23q17-13 32-15m-32 25q17-13 32-15m-32 25q17-13 32-15" />
        </>
      )}
    </svg>
  );
}
