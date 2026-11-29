import { useState, type CSSProperties } from 'react';
import { renderGenerativeUI, type GenerativeUIComponent } from '@assistant-ui/generative-ui/react';
import { chart, calculator, type PropsOf, type View } from './schema';

const format = new Intl.NumberFormat('pt-BR', { maximumSignificantDigits: 9 });
function Chart({ dados: original, unidade }: PropsOf<'grafico'>) {
  const [table, setTable] = useState(false),
    [index, select] = useState(0),
    [values, edit] = useState(() => original.map((d) => String(d.valor)));
  const dados = original.map((d, i) => ({ rotulo: d.rotulo, valor: Number(values[i]) }));
  const valid = (s: string) =>
    s.trim() !== '' && Number.isFinite(Number(s)) && Math.abs(Number(s)) <= 1e9;
  const low = Math.min(0, ...dados.map((d) => d.valor)),
    span = Math.max(0, ...dados.map((d) => d.valor)) - low || 1;
  return (
    <>
      <div className="gen-plot-tools">
        <span>
          Medida · <b>{unidade}</b>
        </span>
        <div className="gen-switch" role="group" aria-label="Visualização dos dados">
          <button
            type="button"
            disabled={!values.every(valid)}
            aria-pressed={!table}
            onClick={() => setTable(false)}
          >
            Barras
          </button>
          <button type="button" aria-pressed={table} onClick={() => setTable(true)}>
            Editar valores
          </button>
        </div>
      </div>
      {table ? (
        <table className="gen-table">
          <caption>Altere os valores e volte a Barras para comparar.</caption>
          <thead>
            <tr>
              <th scope="col">Categoria</th>
              <th scope="col">Valor ({unidade})</th>
            </tr>
          </thead>
          <tbody>
            {dados.map((d, i) => (
              <tr key={i}>
                <th scope="row">{d.rotulo}</th>
                <td>
                  <input
                    type="number"
                    step="any"
                    min={-1e9}
                    max={1e9}
                    aria-label={`Valor de ${d.rotulo} (${unidade})`}
                    aria-invalid={!valid(values[i])}
                    value={values[i]}
                    onChange={(e) => edit(values.map((s, j) => (j === i ? e.target.value : s)))}
                  />
                  {!valid(values[i]) && <small>Use um número entre −1 bilhão e 1 bilhão.</small>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <>
          <div
            className="gen-plot"
            style={{ '--cols': dados.length } as CSSProperties}
            role="group"
            aria-label="Barras: selecione uma medida"
          >
            {dados.map((d, i) => (
              <button
                type="button"
                key={i}
                aria-label={`${d.rotulo}: ${format.format(d.valor)} ${unidade}`}
                aria-pressed={i === index}
                onClick={() => select(i)}
              >
                <span
                  className="gen-column"
                  style={{ '--zero': `${(-low / span) * 100}%` } as CSSProperties}
                >
                  <i
                    style={{
                      height: `${(Math.abs(d.valor) / span) * 100}%`,
                      bottom: `${((Math.min(0, d.valor) - low) / span) * 100}%`,
                    }}
                  />
                </span>
                <span>{d.rotulo}</span>
              </button>
            ))}
          </div>
          <p className="gen-reading" role="status">
            <span>Medida selecionada</span>{' '}
            <b>
              {dados[index].rotulo} · {format.format(dados[index].valor)} {unidade}
            </b>
          </p>
        </>
      )}
    </>
  );
}
const operators = { somar: '+', subtrair: '−', multiplicar: '×', dividir: '÷' };
function Calculator(props: PropsOf<'calculadora'>) {
  const [a, changeA] = useState(String(props.a)),
    [b, changeB] = useState(String(props.b)),
    [op, changeOp] = useState(props.operacao);
  const x = Number(a),
    y = Number(b),
    valid = a.trim() && b.trim() && [x, y].every((n) => Number.isFinite(n) && Math.abs(n) <= 1e9);
  const result = !valid
    ? 'Informe dois números entre −1 bilhão e 1 bilhão.'
    : op === 'dividir' && !y
      ? 'Não é possível dividir por zero.'
      : format.format({ somar: x + y, subtrair: x - y, multiplicar: x * y, dividir: x / y }[op]);
  return (
    <div className="gen-calc">
      <div>
        <label>
          Primeiro valor
          <input type="number" step="any" value={a} onChange={(e) => changeA(e.target.value)} />
        </label>
        <label>
          Operação
          <select value={op} onChange={(e) => changeOp(e.target.value as typeof op)}>
            {(Object.keys(operators) as (keyof typeof operators)[]).map((k) => (
              <option key={k} value={k}>
                {operators[k]} {k}
              </option>
            ))}
          </select>
        </label>
        <label>
          Segundo valor
          <input type="number" step="any" value={b} onChange={(e) => changeB(e.target.value)} />
        </label>
      </div>
      <output aria-label="Resultado">
        <span>Resultado</span>
        <strong>{result}</strong>
      </output>
    </div>
  );
}
const library = {
  Grafico: {
    description: 'Gráfico de barras',
    properties: chart,
    streamProperties: false,
    render: (p: PropsOf<'grafico'>) => <Chart {...p} />,
  } satisfies GenerativeUIComponent<PropsOf<'grafico'>>,
  Calculadora: {
    description: 'Calculadora de duas parcelas',
    properties: calculator,
    streamProperties: false,
    render: (p: PropsOf<'calculadora'>) => <Calculator {...p} />,
  } satisfies GenerativeUIComponent<PropsOf<'calculadora'>>,
};
export default function Controlled({
  view,
}: {
  view: Extract<View, { tool: 'grafico' | 'calculadora' }>;
}) {
  return renderGenerativeUI(
    { _type: view.tool === 'grafico' ? 'Grafico' : 'Calculadora', ...view.props },
    library,
    { status: 'done', imageOrigins: [] },
  );
}
