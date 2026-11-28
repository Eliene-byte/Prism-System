import catalog from '../catalogo.json' with { type: 'json' };
import syllabus from './programa.json' with { type: 'json' };
const subjects = ['Português', 'Matemática', 'Ciências', 'História', 'Geografia'];
const lengths = {
  infantil: [16, 20, 24, 32, 40],
  iniciais: [100, 150, 200, 250, 300],
  finais: [500, 500, 500, 500],
  medio: [600, 600, 600],
};
// One-based, closed intervals. Covers, indexes and credits are integrated into the folios,
// never extra sheets that would shift the start of another subject.
const plans = new Map(
  catalog.map((e) => {
    const early = e.stage === 'infantil',
      year = Number(e.id.split('-')[1]),
      total = lengths[e.stage][year - (e.stage === 'finais' ? 6 : 1)];
    const groups = early ? ['Roda de histórias'] : subjects;
    let cursor = 1,
      serial = 0;
    const areas = groups.map((name, s) => {
      const start = cursor;
      const titles = syllabus[e.id][s];
      const chapters = titles.map((title, k) => {
        const first = cursor;
        cursor += total / (groups.length * titles.length);
        return { serial: ++serial, index: k + 1, title, first, last: cursor - 1 };
      });
      return { name, first: start, last: cursor - 1, chapters };
    });
    return [e.id, { total, areas, count: serial }];
  }),
);
export function plan(id) {
  const p = plans.get(id);
  if (!p) throw Error('Volume desconhecido: ' + id);
  return p;
}
export function locate(id, n) {
  const p = plans.get(id);
  if (!p || !Number.isInteger(n) || n < 1 || n > p.total) return undefined;
  const area = p.areas.find((a) => n <= a.last);
  return { area, chapter: area.chapters.find((c) => n <= c.last) };
}
