import { useId, useState } from 'react';
import { Icon } from '../../components/Marks';
import land from './land.svg';
import type { PropsOf, View } from './schema';

const clamp = (n: number, max: number) => Math.max(0, Math.min(n, max));
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });
function Places({ pontos }: PropsOf<'mapa'>) {
  const xs = pontos.map((p) => 180 + p.longitude),
    ys = pontos.map((p) => 90 - p.latitude);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  // Start with every place in view. Keep a common frame until a place or zoom is chosen.
  const initialZoom =
    [16, 8, 4, 2, 1].find((z) => (maxX - minX) * z <= 300 && (maxY - minY) * z <= 150) ?? 1;
  const [index, select] = useState(0),
    [zoom, magnify] = useState(initialZoom),
    [center, move] = useState([(minX + maxX) / 2, (minY + maxY) / 2]);
  function pick(i: number) {
    select(i);
    move([xs[i], ys[i]]);
  }
  const place = pontos[index],
    width = 360 / zoom,
    height = 180 / zoom,
    x = clamp(center[0] - width / 2, 360 - width),
    y = clamp(center[1] - height / 2, 180 - height);
  return (
    <div className="gen-map">
      <div className="gen-spatial-toolbar">
        <span>Planisfério · {zoom}×</span>
        <div className="gen-switch">
          <button
            type="button"
            aria-label="Afastar mapa"
            disabled={zoom === 1}
            onClick={() => magnify(zoom / 2)}
          >
            <Icon name="minus" size={14} />
          </button>
          <button
            type="button"
            aria-label="Aproximar mapa"
            disabled={zoom === 16}
            onClick={() => magnify(zoom * 2)}
          >
            <Icon name="plus" size={14} />
          </button>
        </div>
      </div>
      <div className="gen-world" role="group" aria-label="Pontos no mapa">
        <svg aria-hidden="true" viewBox={`${x} ${y} ${width} ${height}`}>
          <image href={land} width="360" height="180" />
          <path
            d="M0 90 H360 M180 0 V180"
            stroke="#91a8a1"
            strokeWidth="0.6"
            strokeDasharray="4 3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {pontos.map((p, i) => {
          const px = ((180 + p.longitude - x) / width) * 100,
            py = ((90 - p.latitude - y) / height) * 100;
          return (
            px >= 0 &&
            px <= 100 &&
            py >= 0 &&
            py <= 100 && (
              <button
                type="button"
                key={i}
                className="gen-pin"
                style={{ left: `${px}%`, top: `${py}%` }}
                aria-label={`${i + 1}. ${p.nome}`}
                aria-pressed={index === i}
                onClick={() => pick(i)}
              >
                {i + 1}
              </button>
            )
          );
        })}
      </div>
      <label className="gen-place">
        Explorar lugar
        <select value={index} onChange={(e) => pick(Number(e.target.value))}>
          {pontos.map((p, i) => (
            <option value={i} key={i}>
              {i + 1}. {p.nome}
            </option>
          ))}
        </select>
      </label>
      <div className="gen-detail" role="status">
        <small>
          {decimal.format(Math.abs(place.latitude))}° {place.latitude < 0 ? 'S' : 'N'} ·{' '}
          {decimal.format(Math.abs(place.longitude))}° {place.longitude < 0 ? 'O' : 'L'}
        </small>
        <p>{place.descricao}</p>
      </div>
    </div>
  );
}
function Diagram({ etapas, ligacoes }: PropsOf<'diagrama'>) {
  const [index, pick] = useState(0),
    marker = useId();
  const nodes = etapas.map((_, i) => {
    const a = (i / etapas.length) * Math.PI * 2 - Math.PI / 2;
    return { x: 150 + Math.cos(a) * 110, y: 75 + Math.sin(a) * 52 };
  });
  const incoming = ligacoes.filter((l) => l.para === index + 1).map((l) => etapas[l.de - 1].nome),
    outgoing = ligacoes.filter((l) => l.de === index + 1).map((l) => etapas[l.para - 1].nome);
  return (
    <div className="gen-diagram">
      <div className="gen-network" role="group" aria-label="Relações entre as etapas">
        <svg viewBox="0 0 300 150" aria-hidden="true">
          <defs>
            <marker
              id={marker}
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M0 0L8 4L0 8Z" fill="#4d695c" />
            </marker>
          </defs>
          {ligacoes.map(({ de, para }, i) => {
            const a = nodes[de - 1],
              b = nodes[para - 1],
              dx = b.x - a.x,
              dy = b.y - a.y,
              length = Math.hypot(dx, dy);
            return (
              <line
                key={i}
                x1={a.x + (dx * 12) / length}
                y1={a.y + (dy * 12) / length}
                x2={b.x - (dx * 13) / length}
                y2={b.y - (dy * 13) / length}
                stroke="#4d695c"
                strokeWidth={de === index + 1 ? 2 : 1.2}
                markerEnd={`url(#${marker})`}
              />
            );
          })}
        </svg>
        {etapas.map((s, i) => (
          <button
            key={i}
            type="button"
            className="gen-pin"
            style={{ left: `${nodes[i].x / 3}%`, top: `${nodes[i].y / 1.5}%` }}
            aria-pressed={index === i}
            aria-label={`Etapa ${i + 1}: ${s.nome}`}
            onClick={() => pick(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="gen-key" role="group" aria-label="Legenda das etapas">
        {etapas.map((s, i) => (
          <button type="button" key={i} aria-pressed={index === i} onClick={() => pick(i)}>
            <b>{i + 1}</b>
            {s.nome}
          </button>
        ))}
      </div>
      <div className="gen-detail" role="status">
        <p>{etapas[index].descricao}</p>
        {incoming.length > 0 && <small>Recebe de: {incoming.join(', ')}.</small>}
        {outgoing.length > 0 && <small>Leva a: {outgoing.join(', ')}.</small>}
      </div>
    </div>
  );
}
export default function Spatial({ view }: { view: Extract<View, { tool: 'mapa' | 'diagrama' }> }) {
  return view.tool === 'mapa' ? <Places {...view.props} /> : <Diagram {...view.props} />;
}
