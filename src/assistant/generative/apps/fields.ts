// Public setup data. The order of slots in an existing app is a stored/wire contract. No JSX, request, parser for executable code or DOM here:
// the same bounds apply at receipt, during local editing and when restoring a turn.
export type Seed = string | number | null;
type Base = { slot: string; label: string; initial: string };
export type Field = Base &
  (
    | { type: 'number' | 'range'; min: number; max: number; integer: boolean; cents?: boolean }
    | { type: 'select'; options: readonly string[] }
    | { type: 'text' | 'lines' | 'color' | 'date' | 'time' }
  );
export type Spec = { title: string; hint: string; fields: Field[] };
export const app = (title: string, hint: string, ...fields: Field[]): Spec => ({
  title,
  hint,
  fields,
});
export const n = (slot: string, label: string, initial: number, min = 0, max = 1e7): Field => ({
  slot,
  label,
  initial: String(initial),
  min,
  max,
  type: 'number',
  integer: false,
});
export const cash = (slot: string, label: string, initial: number): Field => ({
  slot,
  label,
  initial: String(initial),
  type: 'number',
  min: 0,
  max: 1e7,
  integer: false,
  cents: true,
});
export const whole = (
  slot: string,
  label: string,
  initial: number,
  min: number,
  max: number,
): Field => ({ slot, label, initial: String(initial), min, max, type: 'number', integer: true });
export const range = (
  slot: string,
  label: string,
  initial: number,
  min: number,
  max: number,
): Field => ({ slot, label, initial: String(initial), min, max, type: 'range', integer: true });
export const pick = (slot: string, label: string, ...options: string[]): Field => ({
  slot,
  label,
  initial: options[0],
  type: 'select',
  options,
});
export const field = (
  type: 'text' | 'lines' | 'time' | 'date' | 'color',
  slot: string,
  label: string,
  initial: string,
): Field => ({ slot, label, initial, type });
export const textLimit = 1200;
export function normalize(f: Field, seed: Seed): string | undefined {
  if (seed === null) return f.initial;
  if (f.type === 'number' || f.type === 'range') {
    const value =
      typeof seed === 'number'
        ? seed
        : /^-?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(seed.trim())
          ? Number(seed.trim().replace(',', '.'))
          : NaN;
    if (
      Number.isFinite(value) &&
      (value === 0 || Math.abs(value) >= 1e-6) &&
      value >= f.min &&
      value <= f.max &&
      (!f.cents || Math.round(value * 100) / 100 === value) &&
      (!f.integer || Number.isInteger(value))
    )
      return String(value);
    return;
  }
  if (typeof seed !== 'string' || seed.length > textLimit) return;
  switch (f.type) {
    case 'select':
      return f.options.includes(seed) ? seed : undefined;
    case 'color':
      return /^#[a-f\d]{6}$/i.test(seed) ? seed.toLowerCase() : undefined;
    case 'time':
      return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(seed) ? seed : undefined;
    case 'date': {
      if (!/^(?:19|20)\d\d-\d\d-\d\d$/.test(seed)) return;
      const day = new Date(`${seed}T00:00:00Z`);
      return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === seed
        ? seed
        : undefined;
    }
    case 'text':
      return seed.trim() && seed.length <= 160 && !/[\r\n]/.test(seed) ? seed : undefined;
    case 'lines':
      return seed.trim() ? seed : undefined;
  }
}
export function initialValues(spec: Spec, seeds: Seed[] = []) {
  if (seeds.length > spec.fields.length) return;
  const values: string[] = [];
  for (const [i, f] of spec.fields.entries()) {
    const value = normalize(f, seeds[i] ?? null);
    if (value === undefined) return;
    values.push(value);
  }
  return values;
}

export function fieldIssue(f: Field) {
  if (f.type === 'number' || f.type === 'range')
    return `${f.label}: use um ${f.integer ? 'inteiro' : 'número'} entre ${f.min.toLocaleString('pt-BR', { maximumFractionDigits: 6 })} e ${f.max.toLocaleString('pt-BR')}${f.cents ? ', com até duas casas decimais' : ''}.`;
  if (f.type === 'date') return `${f.label}: use uma data válida de 1900 a 2099.`;
  return `Confira o campo ${f.label}.`;
}
