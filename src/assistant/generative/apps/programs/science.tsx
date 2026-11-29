import { Bars, Curve, Figure, Metric, fmt, nums, type Programs } from '../kit';
const rad = (d: number) => (d * Math.PI) / 180;
export default {
  gangorra({ v }) {
    const [m, a, n, b] = nums(v),
      e = m * a * 9.81,
      d = n * b * 9.81,
      bal = Math.abs(e - d) < 1e-6;
    return (
      <>
        <Metric
          label="Tendência da gangorra"
          value={bal ? 'Em equilíbrio' : e > d ? 'Desce à esquerda' : 'Desce à direita'}
          note="Momento = massa × gravidade × braço (N·m)."
        />
        <Bars
          rows={[
            ['Esquerda (N·m)', e],
            ['Direita (N·m)', d],
          ]}
        />
      </>
    );
  },
  onda({ v }) {
    const [a, l, f] = nums(v),
      ys = Array.from(
        { length: 201 },
        (_, i) => a * Math.sin((2 * Math.PI * (i / 20)) / l + rad(f)),
      );
    return (
      <>
        <Metric
          label="Ciclos em dez metros"
          value={fmt(10 / l)}
          note={`Distância da crista ao vale: ${fmt(2 * a)} m. No início do trecho, y = ${fmt(ys[0])} m.`}
        />
        <Curve ys={ys} bounds={[-5, 5]} caption="Deslocamento de −5 a +5 m · posição de 0 a 10 m" />
      </>
    );
  },
  refracao({ v }) {
    const [n1, n2, i] = nums(v),
      s = (n1 * Math.sin(rad(i))) / n2,
      t = s > 1 ? undefined : Math.asin(s),
      angle = t ?? rad(i);
    return (
      <>
        <Metric
          label="Ângulo de refração"
          value={t === undefined ? 'Reflexão interna total' : `${fmt((t * 180) / Math.PI)}°`}
          note={
            t === undefined
              ? 'Não há raio refratado neste modelo.'
              : 'Ângulos medidos em relação à normal.'
          }
        />
        <Figure
          label={
            t === undefined
              ? 'Raio incidente e refletido no primeiro meio'
              : 'Raio incidente atravessando a interface'
          }
        >
          <rect x="0" y="66" width="300" height="66" fill="#dae9ed" />
          <path className="pa-axis" d="M0 66H300 M150 5V127" />
          <path
            className="pa-line"
            d={`M${150 - 60 * Math.sin(rad(i))} ${66 - 60 * Math.cos(rad(i))}L150 66 L${150 + 60 * Math.sin(angle)} ${66 + (t === undefined ? -1 : 1) * 60 * Math.cos(angle)}`}
          />
        </Figure>
      </>
    );
  },
  eco({ v }) {
    const [ms, c] = nums(v),
      speed = 331.3 + 0.606 * c;
    return (
      <Metric
        label="Distância até a superfície"
        value={`${fmt(((ms / 1000) * speed) / 2)} m`}
        note={`Velocidade aproximada ${fmt(speed)} m/s. Distância = velocidade × atraso ÷ 2.`}
      />
    );
  },
  mistura_agua({ v }) {
    const [a, t, b, u] = nums(v),
      mix = (a * t + b * u) / (a + b);
    return (
      <>
        <Metric
          label="Temperatura de equilíbrio"
          value={`${fmt(mix)} °C`}
          note={`Média ponderada por volume, para ${fmt(a + b)} L de água.`}
        />
        <Bars
          rows={[
            ['Água A', t],
            ['Mistura', mix],
            ['Água B', u],
          ]}
          format={(x) => `${fmt(x)} °C`}
        />
      </>
    );
  },
  flutuacao({ v }) {
    const [m, vol] = nums(v),
      rho = m / vol;
    return (
      <>
        <Metric
          label="No modelo de água doce"
          value={Math.abs(rho - 1) < 1e-9 ? 'Equilíbrio neutro' : rho < 1 ? 'Flutua' : 'Afunda'}
          note={`Densidade do objeto: ${fmt(rho, 4)} g/cm³. Sem bolhas ou apoio externo.`}
        />
        <Bars
          rows={[
            ['Objeto', rho],
            ['Água', 1],
          ]}
          format={(n) => `${fmt(n, 4)} g/cm³`}
        />
      </>
    );
  },
  fase_lunar({ v }) {
    const age = +v[0],
      p = (2 * Math.PI * age) / 29.5306,
      k = (1 - Math.cos(p)) / 2,
      r = 50;
    const side = p <= Math.PI ? 1 : 0,
      term = Math.abs(r * Math.cos(p)),
      sweep = Math.cos(p) >= 0 ? 1 - side : side;
    return (
      <>
        <Metric
          label="Fração iluminada"
          value={`${fmt(k * 100, 1)}%`}
          note={`${age} dias desde a Lua nova · iluminação ${p <= Math.PI ? 'crescente' : 'minguante'}. Orientação esquemática.`}
        />
        <Figure label={`Disco lunar com ${fmt(k * 100)}% de luz`}>
          <circle cx="150" cy="66" r={r} fill="#31453d" />
          <path
            fill="#e8cf88"
            d={`M150 16 A50 50 0 0 ${side} 150 116 A${term} 50 0 0 ${sweep} 150 16Z`}
          />
        </Figure>
      </>
    );
  },
  cisterna({ v }) {
    const [a, mm, f, cap] = nums(v),
      capt = (a * mm * f) / 100;
    return (
      <>
        <Metric
          label="Água armazenada"
          value={`${fmt(Math.min(capt, cap))} L`}
          note={`Recolhimento ${fmt(capt)} L · Excedente ${fmt(Math.max(0, capt - cap))} L.`}
        />
        <Bars
          rows={[
            ['Capacidade', cap],
            ['Armazenada', Math.min(capt, cap)],
          ]}
          format={(x) => `${fmt(x)} L`}
        />
      </>
    );
  },
  energia_solar({ v }) {
    const [a, h, r] = nums(v),
      e = (a * h * r) / 100;
    return (
      <>
        <Metric
          label="Energia diária estimada"
          value={`${fmt(e)} kWh`}
          note="Irradiância de referência: 1 kW/m². Desconsidera perdas adicionais e variação do tempo."
        />
        <Bars
          rows={[
            ['Sol incidente', a * h],
            ['Conversão', e],
          ]}
          format={(x) => `${fmt(x)} kWh`}
        />
      </>
    );
  },
  sombra_solar({ v }) {
    const [h, deg] = nums(v),
      l = h / Math.tan(rad(deg)),
      scale = Math.min(230 / l, 95 / h);
    return (
      <>
        <Metric
          label="Comprimento da sombra"
          value={`${fmt(l, 3)} m`}
          note={`Comprimento = altura ÷ tangente de ${deg}°.`}
        />
        <Figure label="Altura da haste e comprimento da sombra em escala comum">
          <path className="pa-axis" d="M10 115H290" />
          <path fill="#d1ddd3" d={`M32 114v${-h * scale}l${l * scale} ${h * scale}Z`} />
          <path className="pa-line" d={`M32 ${114 - h * scale}V114h${l * scale}`} />
        </Figure>
      </>
    );
  },
} satisfies Programs<'science'>;
