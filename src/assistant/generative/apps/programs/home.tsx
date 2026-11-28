import { useState } from 'react';
import {
  Bars,
  Figure,
  Metric,
  Table,
  brl,
  clock,
  fmt,
  mins,
  nums,
  sum,
  type Programs,
} from '../kit';
import { columns, decimal } from '../input';
export default {
  porcoes({ v }) {
    const fator = +v[1] / +v[0],
      rows = columns(v[2]).map(([q, u, n]) => [n, `${fmt(decimal(q) * fator, 3)} ${u}`]);
    return (
      <>
        <Metric
          label="Fator da receita"
          value={`${fmt(fator, 4)} ×`}
          note={`De ${v[0]} para ${v[1]} porções.`}
        />
        <Table caption="Quantidades ajustadas" head={['Ingrediente', 'Quantidade']} rows={rows} />
      </>
    );
  },
  cafe({ v }) {
    const [agua, r] = nums(v);
    return (
      <Metric
        label="Pó de café"
        value={`${fmt(agua / r, 1)} g`}
        note={`Na proporção 1:${r}, divida ${fmt(agua)} g de água por ${r}.`}
      />
    );
  },
  tinta({ v }) {
    const [a, b, d, r, l] = nums(v),
      litros = ((a - b) * d) / r,
      latas = Math.ceil(litros / l);
    return (
      <>
        <Metric
          label="Latas inteiras"
          value={String(latas)}
          note={`${fmt(a - b)} m² líquidos × ${d} demãos. Você precisa de ${fmt(litros, 3)} L.`}
        />
        <Bars
          rows={[
            ['Necessário', litros],
            ['Nas latas', latas * l],
          ]}
          format={(x) => `${fmt(x, 3)} L`}
        />
      </>
    );
  },
  piso({ v }) {
    const [x, y, p, c] = nums(v),
      area = x * y * (1 + p / 100),
      n = Math.ceil(area / c);
    return (
      <>
        <Metric
          label="Caixas necessárias"
          value={String(n)}
          note={`Piso de ${fmt(x * y)} m²; com margem: ${fmt(area)} m². A compra cobre ${fmt(n * c)} m².`}
        />
        <Bars
          rows={[
            ['Área útil', x * y],
            ['Com margem', area],
            ['Em caixas', n * c],
          ]}
          format={(x) => `${fmt(x)} m²`}
        />
      </>
    );
  },
  aparelho({ v }) {
    const [w, h, d, t] = nums(v),
      e = (w * h * d) / 1000;
    return (
      <Metric
        label="Custo estimado"
        value={brl(e * t)}
        note={`${fmt(e)} kWh em ${d} dias. Consumo diário: ${fmt((w * h) / 1000, 3)} kWh.`}
      />
    );
  },
  mochila: function Mochila({ v }) {
    const rows = columns(v[1]),
      [packed, set] = useState(() => rows.map(() => true));
    const kg = sum(rows.map((r, i) => (packed[i] ? decimal(r[1]) : 0))) / 1000,
      dif = +v[0] - kg;
    return (
      <>
        <Metric
          label="Peso na mochila"
          value={`${fmt(kg, 3)} kg`}
          note={`${dif < 0 ? 'Acima do limite' : 'Ainda cabem'}: ${fmt(Math.abs(dif), 3)} kg.`}
        />
        <div className="pa-checklist">
          {rows.map(([nome, peso], i) => (
            <label key={i}>
              <input
                type="checkbox"
                checked={packed[i]}
                onChange={() => set(packed.map((p, j) => (i === j ? !p : p)))}
              />
              {nome} · {peso} g
            </label>
          ))}
        </div>
      </>
    );
  },
  custo_viagem({ v }) {
    const [km, r, p, ped] = nums(v),
      l = km / r;
    return (
      <>
        <Metric
          label="Custo do trajeto"
          value={brl(l * p + ped)}
          note={`${fmt(l, 2)} litros para ${fmt(km)} km.`}
        />
        <Bars
          rows={[
            ['Combustível', l * p],
            ['Pedágios', ped],
          ]}
          format={brl}
        />
      </>
    );
  },
  chegada({ v }) {
    const [, d, s, p] = nums(v),
      dur = Math.round((d / s) * 60) + p;
    return (
      <Metric
        label="Chegada prevista"
        value={clock(mins(v[0]) + dur)}
        note={`${Math.floor(dur / 60)} h ${dur % 60} min no total, incluindo as paradas.`}
      />
    );
  },
  fusos({ v }) {
    const [, a, b] = nums(v),
      d = b - a;
    return (
      <Metric
        label="Hora no destino"
        value={clock(mins(v[0]) + d * 60)}
        note={`Diferença: ${d >= 0 ? '+' : ''}${fmt(d, 3)} h em relação à origem.`}
      />
    );
  },
  canteiro({ v }) {
    const [w, h, e] = nums(v),
      cols = Math.floor(w / e),
      rows = Math.floor(h / e),
      s = Math.min(272 / w, 108 / h);
    const dx = (300 - w * s) / 2,
      dy = (132 - h * s) / 2;
    return (
      <>
        <Metric
          label="Mudas no canteiro"
          value={fmt(cols * rows)}
          note={`${cols} colunas × ${rows} fileiras de células completas. O verde marca a área ocupada.`}
        />
        <Figure label={`Canteiro com ${cols} colunas e ${rows} fileiras de mudas`}>
          <rect x={dx} y={dy} width={w * s} height={h * s} fill="#eee6cc" stroke="#877445" />
          <rect x={dx} y={dy} width={cols * e * s} height={rows * e * s} fill="#a0c5a6" />
          {rows * cols <= 180 &&
            Array.from({ length: rows * cols }, (_, i) => (
              <circle
                key={i}
                cx={dx + ((i % cols) + 0.5) * e * s}
                cy={dy + (Math.floor(i / cols) + 0.5) * e * s}
                r={Math.min(3, e * s * 0.23)}
                fill="#375c43"
              />
            ))}
        </Figure>
      </>
    );
  },
} satisfies Programs<'home'>;
