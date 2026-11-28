import { useScopedRecord } from '../useScopedRecord';
import { editions, getEdition, type Edition } from './catalog';
export type PageMark = {
  last: number;
  done: number[];
  notes: Record<string, string>;
  project: boolean;
};
type RecordBook = { year: string; marks: Record<string, PageMark> };
const fresh = (): PageMark => ({ last: 1, done: [], notes: {}, project: false });
const obj = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const chapter = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 4;
function restore(v: unknown): RecordBook {
  const raw = obj(v),
    saved = obj(raw.marks),
    marks: Record<string, PageMark> = {};
  for (const { id } of editions) {
    if (!Object.hasOwn(saved, id)) continue;
    const r = obj(saved[id]),
      notes: Record<string, string> = {};
    for (const k of ['1', '2', '3', '4', 'projeto']) {
      const n = obj(r.notes)[k];
      if (typeof n === 'string' && n) notes[k] = n.slice(0, 2500);
    }
    marks[id] = {
      last: chapter(r.last) ? r.last : 1,
      done: Array.isArray(r.done) ? [...new Set(r.done.filter(chapter))] : [],
      project: r.project === true,
      notes,
    };
  }
  return { year: getEdition(raw.year)?.id || (raw.year === 'geral' ? 'geral' : ''), marks };
}
export function useEdition(drafts: Map<string, unknown>, scope: string, schoolYear?: string) {
  const store = useScopedRecord(drafts, 'prisma:expedicoes:v1:' + scope, 'localStorage', restore);
  function change(id: string, fn: (m: PageMark) => PageMark) {
    if (getEdition(id))
      store.update((v) => ({ ...v, marks: { ...v.marks, [id]: fn(v.marks[id] || fresh()) } }));
  }
  const mark = (id: string) => store.value.marks[id] || fresh();
  return {
    selected: getEdition(store.value.year || schoolYear),
    preference: store.value.year,
    schoolYear: getEdition(schoolYear),
    persistent: store.persistent,
    choose: (id: string) =>
      store.update((v) => ({ ...v, year: getEdition(id)?.id || (id === 'geral' ? 'geral' : '') })),
    mark,
    resume: (e: Edition) => {
      const m = mark(e.id);
      return m.done.length === 4
        ? 'projeto'
        : m.done.includes(m.last)
          ? [1, 2, 3, 4].find((i) => !m.done.includes(i))!
          : m.last;
    },
    visit: (id: string, i: number) => {
      if (chapter(i) && mark(id).last !== i) change(id, (m) => ({ ...m, last: i }));
    },
    toggle: (id: string, i: number) => {
      if (chapter(i))
        change(id, (m) => ({
          ...m,
          last: i,
          done: m.done.includes(i) ? m.done.filter((n) => n !== i) : [...m.done, i],
        }));
    },
    project: (id: string) => change(id, (m) => ({ ...m, project: !m.project })),
    note: (id: string, k: string, t: string) => {
      if (['1', '2', '3', '4', 'projeto'].includes(k))
        change(id, (m) => ({ ...m, notes: { ...m.notes, [k]: t.trim().slice(0, 2500) } }));
    },
  };
}
export type EditionStudy = ReturnType<typeof useEdition>;
