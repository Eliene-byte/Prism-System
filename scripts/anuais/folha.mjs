// The compiler runs only at publication time. No randomness, account data, AI or network in the reader.
export const fmt = (n) =>
  Number(n.toFixed(3)).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
export const pct = (n, d) => fmt((100 * n) / d) + '%';
export const pick = (items, n) => items[n % items.length];
export const q = (question, answer) => ({ question, answer: String(answer) });
export const table = (caption, columns, rows) => ({
  caption,
  columns,
  rows: rows.map((row) => row.map(String)),
});
export const places = [
  'Pátio das Mangueiras',
  'Praça do Ipê',
  'Parque da Lagoa',
  'Jardim das Pedras',
  'Estação do Cedro',
  'Ponte das Garças',
  'Quintal da Escola',
  'Largo do Mercado',
  'Bosque das Figueiras',
  'Praça da Matriz',
  'Travessa do Sol',
  'Largo da Feira',
  'Pátio das Redes',
  'Praça da Fonte',
  'Jardim da Serra',
  'Largo do Coreto',
  'Vila da Estação',
  'Parque da Várzea',
  'Jardim do Museu',
  'Pátio do Cajueiro',
  'Parque do Riacho',
  'Praça da Leitura',
  'Terreiro da Roda',
  'Bosque do Poente',
];
export function context(grade, chapter, j) {
  const n = grade * 263 + chapter * 67 + j * 37;
  let state = Math.imul(n, 0x9e3779b1) >>> 0;
  return {
    grade,
    chapter,
    j,
    n,
    site: pick(places, j + chapter * 3 + grade),
    r: (lo, hi) => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return lo + Math.floor((state / 2 ** 32) * (hi - lo + 1));
    },
  };
}
export function sheet(title, lead, text, tab, tasks, extra = {}) {
  return {
    title,
    lead,
    text: Array.isArray(text) ? text : [text],
    ...(tab ? { table: tab } : {}),
    tasks,
    ...extra,
  };
}
// Several distinct operations per case. In print, the task and its reasoning stay on the same folio.
export function practice(c, topic, method, story, tab, questions) {
  const type = pick(
    ['Ler os dados', 'Resolver o caso', 'Conferir uma ideia', 'Mudar a condição'],
    c.j,
  );
  const i = c.j % questions.length;
  return sheet(
    topic + ' · ' + c.site,
    method,
    story,
    tab,
    [questions[i], questions[(i + 1) % questions.length]],
    { kind: type, origin: 'Situação didática · dados ilustrativos' },
  );
}
