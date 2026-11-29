import { Icon as GlyphIcon, type Glyph } from '../ui/Icon';

// Lesson and navigation vocabulary; each alias points at the same glyph used in chat.
const aliases = {
  desk: 'grid',
  menu: 'mobileMenu',
  person: 'user',
  send: 'up',
  voice: 'speaker',
} as const satisfies Record<string, Glyph>;
export type IconName = Glyph | keyof typeof aliases;
export function Icon({
  name,
  size = 18,
  ...props
}: Omit<Parameters<typeof GlyphIcon>[0], 'name'> & { name: IconName }) {
  const glyph = name in aliases ? aliases[name as keyof typeof aliases] : (name as Glyph);
  return <GlyphIcon name={glyph} size={size} {...props} />;
}

export function PrismMark({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 43 44" fill="none" aria-hidden="true">
      <path d="m21.2 1.6-20 32.6 21.7-6.1Z" fill="currentColor" />
      <path d="m21.2 1.6 1.7 26.5 18.3 6.2Z" fill="currentColor" opacity=".76" />
      <path d="m1.2 34.2 21.7-6.1 18.3 6.2-19.4 8.1Z" fill="currentColor" />
      <g stroke="var(--logo-line, var(--ui-rail))" strokeWidth=".9" fill="none">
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
        <span className="sr-only">Sistema </span>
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
