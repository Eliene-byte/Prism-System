import { useState } from 'react';
import type { PropsOf, View } from './schema';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = (cents: number) => brl.format(cents / 100);
function Bill(props: PropsOf<'divisao'>) {
  const [amount, setAmount] = useState(String(props.total)),
    [people, setPeople] = useState(String(props.pessoas)),
    [service, setService] = useState(String(props.servico));
  const n = Number(people),
    rate = Number(service);
  const valid =
    amount !== '' &&
    +amount >= 0 &&
    +amount <= 1e7 &&
    Math.round(+amount * 100) / 100 === +amount &&
    Number.isInteger(n) &&
    n >= 1 &&
    n <= 100 &&
    service !== '' &&
    rate >= 0 &&
    rate <= 100 &&
    Math.round(rate * 100) / 100 === rate;
  // Settle in whole cents: even the last cent is accounted for in the split.
  const base = Math.round(Number(amount) * 100),
    total = base + Math.round((base * Math.round(rate * 100)) / 10000),
    share = Math.floor(total / n),
    extra = total % n;
  const split = (count: number, cents: number) =>
    `${count} ${count === 1 ? 'pessoa paga' : 'pessoas pagam'} ${money(cents)}`;
  return (
    <div className="gen-bill">
      <div className="gen-fields">
        <label>
          Total da conta (R$)
          <input
            type="number"
            min="0"
            max="10000000"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <label>
          Pessoas
          <input
            type="number"
            min="1"
            max="100"
            step="1"
            value={people}
            onChange={(e) => setPeople(e.target.value)}
          />
        </label>
        <label>
          Serviço (%)
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={service}
            onChange={(e) => setService(e.target.value)}
          />
        </label>
      </div>
      <output aria-label="Divisão por pessoa" className="gen-result">
        {valid ? (
          <>
            <span>Por pessoa</span>
            <strong>
              {money(share)}
              {extra > 0 && ` ou ${money(share + 1)}`}
            </strong>
            <small>
              {extra > 0
                ? `${split(n - extra, share)}; ${split(extra, share + 1)}. `
                : 'Em partes iguais. '}
              Total com serviço: {money(total)}.
            </small>
          </>
        ) : (
          'Informe um total de 0 a 10 milhões, de 1 a 100 pessoas e serviço de 0 a 100%. Use até duas casas decimais.'
        )}
      </output>
    </div>
  );
}
function Compare({ opcoes, linhas }: PropsOf<'comparacao'>) {
  const [a, left] = useState(0),
    [b, right] = useState(1),
    [differences, filter] = useState(false);
  const rows = linhas.filter((l) => !differences || l.valores[a] !== l.valores[b]);
  return (
    <div className="gen-compare">
      <div className="gen-fields">
        {(['Primeira opção', 'Segunda opção'] as const).map((label, i) => (
          <label key={label}>
            {label}
            <select
              value={i ? b : a}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (i) {
                  if (n === a) left(b);
                  right(n);
                } else {
                  if (n === b) right(a);
                  left(n);
                }
              }}
            >
              {opcoes.map((s, k) => (
                <option value={k} key={k}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <table className="gen-table">
        <caption className="sr-only">Comparação lado a lado</caption>
        <thead>
          <tr>
            <th scope="col">Critério</th>
            <th scope="col">{opcoes[a]}</th>
            <th scope="col">{opcoes[b]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l, i) => (
            <tr key={i}>
              <th scope="row">{l.criterio}</th>
              <td>{l.valores[a]}</td>
              <td>{l.valores[b]}</td>
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={3}>Não há diferenças nos critérios apresentados.</td>
            </tr>
          )}
        </tbody>
      </table>
      <label className="gen-check">
        <input type="checkbox" checked={differences} onChange={(e) => filter(e.target.checked)} />
        Mostrar apenas diferenças
      </label>
    </div>
  );
}
function Quiz({ perguntas }: PropsOf<'quiz'>) {
  const [index, go] = useState(0),
    [answers, answer] = useState<number[]>([]);
  const q = perguntas[index],
    picked = answers[index];
  if (!q)
    return (
      <div>
        <p role="status" className="gen-result">
          <span>Prática concluída</span>
          <strong>
            {answers.filter((a, i) => a === perguntas[i].correta).length} de {perguntas.length}{' '}
            acertos
          </strong>
        </p>
        <button
          type="button"
          className="gen-action"
          onClick={() => {
            answer([]);
            go(0);
          }}
        >
          Refazer quiz
        </button>
      </div>
    );
  return (
    <div className="gen-quiz">
      <span className="gen-eyebrow">
        Pergunta {index + 1} de {perguntas.length}
      </span>
      <fieldset>
        <legend>{q.enunciado}</legend>
        {q.opcoes.map((o, i) => (
          <button
            type="button"
            key={i}
            aria-pressed={picked === i + 1}
            disabled={picked !== undefined}
            onClick={() => answer([...answers, i + 1])}
          >
            <span aria-hidden="true">{String.fromCharCode(65 + i)}</span>
            {o}
          </button>
        ))}
      </fieldset>
      {picked !== undefined && (
        <>
          <p role="status" className="gen-hint">
            <b>{picked === q.correta ? 'Isso mesmo.' : `Resposta: ${q.opcoes[q.correta - 1]}.`}</b>{' '}
            {q.explicacao}
          </p>
          <button type="button" className="gen-action" onClick={() => go(index + 1)}>
            {index + 1 === perguntas.length ? 'Ver resultado' : 'Próxima pergunta'}
          </button>
        </>
      )}
    </div>
  );
}
export default function Interaction({
  view,
}: {
  view: Extract<View, { tool: 'divisao' | 'comparacao' | 'quiz' }>;
}) {
  switch (view.tool) {
    case 'divisao':
      return <Bill {...view.props} />;
    case 'comparacao':
      return <Compare {...view.props} />;
    case 'quiz':
      return <Quiz {...view.props} />;
  }
}
