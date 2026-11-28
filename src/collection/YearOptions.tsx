import { stages } from '../content';
import { editions } from './catalog';
export function YearOptions() {
  return (
    <>
      {stages.map((s) => (
        <optgroup key={s.id} label={s.name}>
          {editions
            .filter((b) => b.stage === s.id)
            .map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
        </optgroup>
      ))}
    </>
  );
}
