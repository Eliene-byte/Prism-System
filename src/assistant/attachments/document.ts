// A draft owns only local material for the next explicit send. The source name is a
// local label; never serialize this object into history or a provider request.
export type Attachment = { name: string; text: string; doc?: LocalDocument };
export const excerptLimit = 3000,
  maxFiles = 3;
export const maxRows = 5000,
  maxCols = 40,
  maxCells = 80_000;
export type Sheet = { name: string; headers: string[]; rows: string[][] };
export type Section = { label: string; text: string };
export type LocalDocument =
  | { kind: 'text'; sections: Section[]; info: string }
  | { kind: 'table'; format: 'delimited' | 'xlsx'; sheets: Sheet[]; info: string };
export const acceptFiles = '.pdf,.docx,.txt,.md,.csv,.tsv,.xlsx';
export function localName(s: string) {
  return (
    (s.split(/[\\/]/).at(-1) || '')
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
      .trim()
      .slice(0, 100) || 'Arquivo local'
  );
}
export function sectionsOf(text: string, label = 'Trecho'): Section[] {
  const out: Section[] = [];
  for (let start = 0; start < text.length; ) {
    let end = Math.min(text.length, start + excerptLimit);
    if (end < text.length) {
      const soft = Math.max(text.lastIndexOf('\n', end - 1), text.lastIndexOf(' ', end - 1));
      if (soft > start + excerptLimit / 2) end = soft + 1;
      else if (/[\uD800-\uDBFF]/.test(text[end - 1])) end--;
    }
    const part = text.slice(start, end).trim();
    if (part) out.push({ label: `${label} · ${out.length + 1}`, text: part });
    start = end;
  }
  return out;
}
export function asSheet(name: string, data: string[][]): Sheet {
  if (!data.length) throw Error('A tabela não contém um cabeçalho.');
  const cols = data[0].length;
  if (!cols || cols > maxCols || data.length - 1 > maxRows || data.length * cols > maxCells)
    throw Error(
      `A tabela excede ${maxRows} linhas de dados, ${maxCols} colunas ou ${maxCells} células. Divida a tabela.`,
    );
  if (data.some((r) => r.length !== cols))
    throw Error(
      'Há linhas com quantidades diferentes de colunas. Confira os separadores e as aspas.',
    );
  return {
    name,
    headers: data[0].map((v, i) => v.trim() || `Coluna ${i + 1}`),
    rows: data.slice(1),
  };
}
