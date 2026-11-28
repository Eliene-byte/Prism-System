import { Curve, Figure, Metric, Table, fmt, gcd, nums, sum, type Programs } from '../kit';
import { numbers } from '../input';
export default {
  fracoes({ v }) {
    const [a, b] = nums(v),
      g = gcd(a, b),
      grupos = Math.max(1, Math.ceil(a / b));
    return (
      <>
        <Metric
          label="Fração simplificada"
          value={`${a / g}/${b / g}`}
          note={`${a}/${b} = ${fmt(a / b, 4)}. Cada faixa representa um inteiro.`}
        />
        <div className="pa-fractions" aria-hidden="true">
          {Array.from({ length: grupos }, (_, j) => (
            <div key={j} style={{ gridTemplateColumns: `repeat(${b},1fr)` }}>
              {Array.from({ length: b }, (_, i) => (
                <i data-on={i + j * b < a} key={i} />
              ))}
            </div>
          ))}
        </div>
      </>
    );
  },
  reta({ v }) {
    const [a, b, x] = nums(v),
      ys = Array.from({ length: 11 }, (_, i) => a * (i - 5) + b);
    return (
      <>
        <Metric
          label={`Valor em x = ${x}`}
          value={`y = ${fmt(a * x + b)}`}
          note={`Inclinação: ${fmt(a)}. Intercepto no eixo y: ${fmt(b)}.`}
        />
        <Curve ys={ys} x0={5} index={x + 5} caption="y em função de x · de −5 a 5" />
      </>
    );
  },
  parabola({ v }) {
    const [a, b, c] = nums(v),
      d = b * b - 4 * a * c,
      ys = Array.from({ length: 81 }, (_, i) => {
        const x = i / 8 - 5;
        return a * x * x + b * x + c;
      });
    const roots = !a
      ? !b
        ? c
          ? 'Nenhuma'
          : 'Todo x real'
        : fmt(-c / b)
      : d < 0
        ? 'Nenhuma'
        : d === 0
          ? fmt(-b / (2 * a))
          : [(-b - Math.sqrt(d)) / (2 * a), (-b + Math.sqrt(d)) / (2 * a)]
              .sort((x, y) => x - y)
              .map((x) => fmt(x, 3))
              .join(' e ');
    return (
      <>
        <Metric
          label="Raízes reais"
          value={roots}
          note={
            a
              ? `Discriminante Δ = ${fmt(d)}. Vértice em x = ${fmt(-b / (2 * a))}.`
              : 'Com a = 0, a função não é quadrática.'
          }
        />
        <Curve ys={ys} x0={40} caption="Curva no intervalo −5 ≤ x ≤ 5" />
      </>
    );
  },
  pitagoras({ v }) {
    const [a, b] = nums(v),
      scale = Math.min(248 / a, 94 / b);
    return (
      <>
        <Metric
          label="Hipotenusa"
          value={`${fmt(Math.hypot(a, b), 3)} cm`}
          note={`Área: ${fmt((a * b) / 2)} cm². c² = ${fmt(a * a)} + ${fmt(b * b)}.`}
        />
        <Figure label={`Triângulo de catetos ${fmt(a)} e ${fmt(b)} centímetros`}>
          <path className="pa-shape" d={`M26 114h${a * scale}L26 ${114 - b * scale}Z`} />
        </Figure>
      </>
    );
  },
  circulo({ v }) {
    const r = +v[0],
      rr = 9 + r * 1.25;
    return (
      <>
        <Metric
          label="Área do círculo"
          value={`${fmt(Math.PI * r * r)} cm²`}
          note={`Diâmetro ${r * 2} cm · Circunferência ${fmt(2 * Math.PI * r)} cm.`}
        />
        <Figure label={`Raio de ${r} cm`}>
          <circle className="pa-shape" cx="150" cy="66" r={rr} />
          <path className="pa-line" d={`M150 66h${rr}`} />
          <circle className="pa-point" cx="150" cy="66" r="3" />
        </Figure>
      </>
    );
  },
  estatisticas({ v }) {
    const xs = numbers(v[0]).sort((a, b) => a - b),
      n = xs.length,
      m = (xs[(n - 1) >> 1] + xs[n >> 1]) / 2;
    return (
      <>
        <Metric
          label="Média da amostra"
          value={fmt(sum(xs) / n, 4)}
          note={`${n} valores · Mediana ${fmt(m)} · Amplitude ${fmt(xs[n - 1] - xs[0])}.`}
        />
        <Curve ys={xs} caption="Amostra em ordem crescente" />
      </>
    );
  },
  dados_soma({ v }) {
    const [a, b, t] = nums(v),
      counts = Array(a + b + 1).fill(0) as number[];
    for (let i = 1; i <= a; i++) for (let j = 1; j <= b; j++) counts[i + j]++;
    const ways = counts[t] || 0;
    return (
      <>
        <Metric
          label={`Probabilidade da soma ${t}`}
          value={`${fmt((ways * 100) / (a * b))}%`}
          note={`${ways} de ${a * b} pares possíveis.`}
        />
        <Curve
          ys={counts.slice(2)}
          index={t <= a + b ? t - 2 : undefined}
          caption={`Número de pares por soma inteira · 2 a ${a + b}`}
        />
      </>
    );
  },
  mdc_mmc({ v }) {
    const [a, b] = nums(v),
      d = gcd(a, b);
    let x = Math.max(a, b),
      y = Math.min(a, b);
    const rows: string[][] = [];
    while (y) {
      rows.push([`${x} ÷ ${y}`, String(Math.floor(x / y)), String(x % y)]);
      [x, y] = [y, x % y];
    }
    return (
      <>
        <Metric
          label="MDC e MMC"
          value={`${fmt(d)} e ${fmt((a / d) * b)}`}
          note="O último divisor antes do resto zero é o MDC."
        />
        <Table
          caption="Algoritmo de Euclides"
          head={['Divisão', 'Quociente', 'Resto']}
          rows={rows}
        />
      </>
    );
  },
  progressao({ v }) {
    const [, a, r, n] = nums(v),
      xs = Array.from({ length: n }, (_, i) => (v[0] === 'PA' ? a + i * r : a * r ** i));
    return (
      <>
        <Metric
          label={`Termo ${n}`}
          value={fmt(xs[n - 1], 4)}
          note={`Soma dos ${n} termos: ${fmt(sum(xs))}.`}
        />
        <Curve ys={xs} caption={xs.map((x) => fmt(x)).join(' · ')} />
      </>
    );
  },
  bases({ v }) {
    const prefix: Record<string, string> = { '2': '0b', '8': '0o', '10': '', '16': '0x' },
      x = BigInt(prefix[v[1]] + v[0]);
    return (
      <>
        <Metric label="Valor decimal" value={x.toString(10)} note="Conversão inteira exata." />
        <Table
          caption="Uma quantidade, quatro escritas"
          head={['Base', 'Representação']}
          rows={[2, 8, 10, 16].map((b) => [b, x.toString(b).toUpperCase()])}
        />
      </>
    );
  },
} satisfies Programs<'math'>;
