import { useState } from 'react';
import { Icon } from '../components/Marks';
import { fmt, type Attempt, type Work } from './model';
// Staff-only, aggregate and tied to this frozen instrument. A missing release is never a zero.
export function ItemInsights({ w, attempts }: { w: Work; attempts: Attempt[] }) {
  const [selected, setSelected] = useState(0);
  const q = w.items[selected];
  if (!q) return null;
  const released = attempts.filter((a) => a.released && typeof a.earned[selected] === 'number');
  const total = released.length * q.points,
    earned = released.reduce((n, a) => n + a.earned[selected]!, 0);
  return (
    <section className="item-insights" aria-labelledby="insight-title">
      <span className="portal-kicker">
        <Icon name="chart" size={15} /> LEITURA PEDAGÓGICA
      </span>
      <h2 id="insight-title">Análise por questão</h2>
      <p>
        Compare as respostas já devolvidas nesta publicação. Entregas pendentes não contam como
        zero.
      </p>
      <label className="insight-pick">
        Questão para analisar
        <select value={selected} onChange={(e) => setSelected(Number(e.target.value))}>
          {w.items.map((q, i) => (
            <option key={q.id} value={i}>
              {i + 1}. {q.skill}
            </option>
          ))}
        </select>
      </label>
      <div className="insight-readout" aria-live="polite">
        <h3>{q.prompt}</h3>
        {released.length ? (
          <>
            <dl>
              <div>
                <dt>Pontos obtidos</dt>
                <dd>
                  {fmt(earned)} / {fmt(total)}
                </dd>
              </div>
              <div>
                <dt>Aproveitamento</dt>
                <dd>{fmt((100 * earned) / total)}%</dd>
              </div>
            </dl>
            {q.kind === 'objetiva' && (
              <ul aria-label="Distribuição das alternativas">
                {q.choices.map((c, i) => {
                  const n = released.filter((a) => a.answers[selected] === i).length;
                  return (
                    <li key={i}>
                      <span>
                        {String.fromCharCode(65 + i)} · {c}
                        {q.correct === i ? ' (correta)' : ''}
                      </span>
                      <meter
                        aria-label={`Alternativa ${String.fromCharCode(65 + i)}`}
                        min={0}
                        max={released.length}
                        value={n}
                      />
                      <strong>
                        {n} de {released.length}
                      </strong>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        ) : (
          <p>Ainda não há pontuação liberada para esta questão.</p>
        )}
        <small>
          Base: {released.length}{' '}
          {released.length === 1 ? 'devolutiva liberada' : 'devolutivas liberadas'} ·{' '}
          {attempts.filter((a) => !a.released).length} aguardando correção.
        </small>
      </div>
    </section>
  );
}
