import { lazy, Suspense, useId, useState, type ChangeEvent, type ComponentType } from 'react';
import type { PropsOf } from '../schema';
import { catalog, groupTitles, type AppId, type Pack } from './catalog';
import { initialValues, fieldIssue, normalize, textLimit, type Field } from './fields';
import { domainIssue } from './input';
import type { InputProps } from './kit';
import './local.css';

type ScreenProps = InputProps & { id: AppId };
function load(loader: () => Promise<{ default: Record<string, ComponentType<InputProps>> }>) {
  return lazy(async () => {
    const { default: screens } = await loader();
    return {
      default: ({ id, v }: ScreenProps) => {
        const Screen = screens[id];
        return <Screen v={v} />;
      },
    };
  });
}
const packs = {
  money: load(() => import('./programs/money')),
  math: load(() => import('./programs/math')),
  science: load(() => import('./programs/science')),
  home: load(() => import('./programs/home')),
  words: load(() => import('./programs/words')),
  creative: load(() => import('./programs/creative')),
  play: load(() => import('./programs/play')),
} satisfies Record<Pack, ComponentType<ScreenProps>>;
function Control({
  f,
  value,
  change,
  invalid,
}: {
  f: Field;
  value: string;
  change: (v: string) => void;
  invalid: boolean;
}) {
  const id = useId();
  const common = {
    id,
    value,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      change(e.target.value),
    'aria-invalid': invalid || undefined,
  };
  return (
    <div className={'pa-control pa-' + f.type}>
      <label htmlFor={id}>{f.label}</label>
      {f.type === 'select' ? (
        <select {...common}>
          {f.options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : f.type === 'lines' ? (
        <textarea {...common} rows={3} maxLength={textLimit} spellCheck={false} />
      ) : f.type === 'number' || f.type === 'range' ? (
        <>
          <input
            {...common}
            type={f.type}
            min={f.min}
            max={f.max}
            step={f.integer ? 1 : f.cents ? 0.01 : 'any'}
          />
          {f.type === 'range' && <b aria-hidden="true">{value}</b>}
        </>
      ) : (
        <input
          {...common}
          type={f.type}
          maxLength={f.type === 'text' ? 160 : undefined}
          autoComplete="off"
        />
      )}
    </div>
  );
}
export default function LocalApp({ app, valores }: PropsOf<'aplicativo'>) {
  const spec = catalog[app],
    Screen = packs[spec.group];
  const [original] = useState(() => initialValues(spec, valores)!),
    [v, set] = useState(original),
    [version, restart] = useState(0);
  const parsed = spec.fields.map((f, i) => normalize(f, v[i])),
    bad = parsed.findIndex((x) => x === undefined);
  const values = parsed as string[];
  // Reset exercises when their material changes. A tempo or weight-limit edit
  // should not erase the person's beat pattern or packed-item selections.
  const material = app === 'ritmo_grade' ? [] : app === 'mochila' ? [values[1]] : values;
  const issue = bad >= 0 ? fieldIssue(spec.fields[bad]) : domainIssue(app, values);
  const controls = spec.fields.length > 0 && (
    <div className="pa-fields">
      {spec.fields.map((f, i) => (
        <Control
          key={f.slot}
          f={f}
          value={v[i]}
          change={(s) => set(v.map((old, j) => (i === j ? s : old)))}
          invalid={parsed[i] === undefined}
        />
      ))}
    </div>
  );
  return (
    <section
      className={'prisma-app pa-group-' + spec.group}
      aria-label={spec.title}
      data-app-id={app}
    >
      <div className="pa-kicker">
        {groupTitles[spec.group]} <i aria-hidden="true" /> {spec.title}
      </div>
      <p className="pa-hint">{spec.hint}</p>
      {['cartoes', 'lacunas', 'sequenciar'].includes(app) ? (
        <details className="pa-material">
          <summary>Editar material da atividade</summary>
          {controls}
        </details>
      ) : (
        controls
      )}
      <div className="pa-body">
        {issue ? (
          <p className="pa-error" role="status">
            {issue}
          </p>
        ) : (
          <Suspense fallback={<p role="status">Abrindo o miniapp…</p>}>
            <Screen key={JSON.stringify([version, material])} id={app} v={values} />
          </Suspense>
        )}
      </div>
      <footer>
        <small>
          {spec.fields.some((_, i) => valores?.[i] == null) ? 'Inclui valores de exemplo. ' : ''}
          Ajustes locais.
        </small>
        <button
          type="button"
          onClick={() => {
            set(original);
            restart((n) => n + 1);
          }}
        >
          Restaurar início
        </button>
      </footer>
    </section>
  );
}
