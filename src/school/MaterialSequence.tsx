import { useState } from 'react';
import { catalog, formats } from '../portal/catalog';
import { editions, bookHref } from '../collection/catalog';
import { Icon } from '../components/Marks';
import { Field } from './Shared';

const sequenceMaterials = [
  ...catalog.map((r) => ({ ...r, label: formats[r.format].label })),
  ...editions.map((b) => ({
    id: b.id,
    title: b.title,
    label: 'Livro · ' + b.label,
    href: bookHref(b.id),
  })),
];
const byResource = new Map(sequenceMaterials.map((r) => [r.id, r]));

export function SequenceEditor({
  steps,
  change,
  busy,
}: {
  steps: string[];
  change: (s: string[]) => void;
  busy: boolean;
}) {
  const [pick, setPick] = useState('');
  const move = (i: number, delta: number) => {
    const next = [...steps];
    [next[i], next[i + delta]] = [next[i + delta], next[i]];
    change(next);
  };
  return (
    <section className="sequence-editor">
      <p className="portal-kicker">ROTEIRO MULTIMÍDIA · OPCIONAL</p>
      <h2>Sequência de materiais</h2>
      <p>
        Organize até seis passos para a turma. O roteiro acompanha a publicação, mas não vale
        pontos.
      </p>
      <div className="sequence-add">
        <Field label="Material da sequência">
          <select
            value={pick}
            disabled={busy || steps.length >= 6}
            onChange={(e) => setPick(e.target.value)}
          >
            <option value="">Escolha no acervo…</option>
            {sequenceMaterials
              .filter((r) => !steps.includes(r.id))
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label} · {r.title}
                </option>
              ))}
          </select>
        </Field>
        <button
          type="button"
          className="btn btn-outline"
          disabled={busy || !pick || steps.includes(pick) || steps.length >= 6}
          onClick={() => {
            change([...steps, pick]);
            setPick('');
          }}
        >
          <Icon name="plus" size={14} /> Adicionar passo
        </button>
      </div>
      {!!steps.length && (
        <ol className="sequence-list">
          {steps.map((id, i) => {
            const r = byResource.get(id)!;
            return (
              <li key={id}>
                <b>{String(i + 1).padStart(2, '0')}</b>
                <span>
                  <small>{r.label}</small>
                  {r.title}
                </span>
                <div className="sequence-order">
                  {([-1, 1] as const).map((d) => (
                    <button
                      type="button"
                      key={d}
                      disabled={busy || !steps[i + d]}
                      aria-label={`${d === -1 ? 'Antecipar' : 'Adiar'} passo: ${r.title}`}
                      onClick={() => move(i, d)}
                    >
                      <Icon name={d === -1 ? 'up' : 'down'} size={16} />
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={'Remover passo: ' + r.title}
                    onClick={() => change(steps.filter((s) => s !== id))}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <small role="status">{steps.length} de 6 passos selecionados</small>
    </section>
  );
}
export function MaterialSequence({ steps = [] }: { steps?: string[] }) {
  const resources = steps.flatMap((id) => {
    const r = byResource.get(id);
    return r ? [r] : [];
  });
  if (!resources.length) return null;
  return (
    <section className="published-sequence" aria-label="Sequência de materiais">
      <span className="portal-kicker">ROTEIRO DA TURMA</span>
      <h2>Sequência de materiais</h2>
      <p>Siga a ordem proposta. Abrir um material não entrega a atividade.</p>
      <ol className="sequence-list">
        {resources.map((r, i) => (
          <li key={r.id}>
            <b>{String(i + 1).padStart(2, '0')}</b>
            <a href={r.href}>
              <span>
                <small>{r.label}</small>
                {r.title}
              </span>
              <Icon name="arrow" size={16} />
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
