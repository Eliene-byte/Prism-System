// A hint about the requested deliverable, not a classifier for miniapps.
// The explicit composer choice works for any wording or file type.
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const formatInRequest =
  /\b(?:em (?:(?:formato|forma) (?:de )?)?|no formato (?:de )?|como (?:um )?arquivo )\.?(html5?|css|js|javascript|ts|typescript|py|python|markdown|md|svg|xml|json|csv|tsv|ya?ml|sql|txt|texto|codigo|pdf|docx|xlsx|pptx)\b/;
export function requestedContent(ask: string): 'text' | 'document' | undefined {
  const q = fold(ask);
  const only = /\b(?:apenas|somente|so) (?:o |em )?(texto|codigo)\b/.exec(q)?.[1];
  if (
    !only &&
    /\b(?:crie|gere|monte|faca|quero) (?:um |uma )?(?:miniapp|interface interativa)\b/.test(q) &&
    !/\b(?:sem|nao quero) (?:um )?miniapp\b/.test(q)
  )
    return;
  const format = formatInRequest.exec(q)?.[1];
  if (
    only === 'codigo' ||
    (format && format !== 'texto') ||
    /\b(?:crie|criar|gere|gerar|escreva|escrever|monte|faca|produza|desenvolva|quero|preciso de|entregue|mostre|envie|exporte|salve)\s+(?:(?:o|a|um|uma|meu|minha|seu|sua)\s+)?(?:site|website|landing[ -]page|pagina (?:de vendas?|para vender|web|html)|html5?|json|csv|svg|xml|yaml|markdown|arquivo|codigo(?:-fonte)?|script|texto|poema|conto|roteiro|carta|redacao)\b/.test(
      q,
    )
  )
    return 'document';
  if (only || format) return 'text';
}
export const salesSampleUrl = '/materiais/pagina-de-vendas.html';
export const asksForSalesPage = (ask: string) =>
  /\b(?:pagina (?:de vendas?|para vender)|site de vendas?|landing[ -]page)\b/.test(fold(ask));
export const contentInstruction =
  ' Entregue o conteúdo pedido, não um plano de como fazê-lo. Para um site, entregue o arquivo HTML completo com CSS incorporado, salvo pedido diferente. Preserve requisitos e convenções existentes. Em interfaces, use controles acessíveis por teclado e um layout que funcione no celular. Se faltar espaço, simplifique a apresentação para fechar o documento antes de acrescentar detalhes. Para código ou dados, use um bloco cercado com a linguagem por arquivo. Para texto, escreva o próprio texto no formato pedido. Se um formato não puder ser produzido, entregue uma alternativa útil em texto, sem simular anexos, links ou publicações. Sem ferramentas, miniapps ou pesquisa externa. Não afirme ter consultado fontes. Use exemplos identificados como tais quando faltarem detalhes; não invente fatos.';

// Only local filenames/extensions. A language label or a filename supplied by
// a worker is never used as a download path or a browser content type.
const names = {
  html: 'index.html',
  css: 'estilos.css',
  js: 'script.js',
  ts: 'script.ts',
  jsx: 'componente.jsx',
  tsx: 'componente.tsx',
  json: 'dados.json',
  csv: 'dados.csv',
  tsv: 'dados.tsv',
  yaml: 'dados.yaml',
  xml: 'dados.xml',
  svg: 'imagem.svg',
  md: 'documento.md',
  py: 'programa.py',
  sql: 'consulta.sql',
  txt: 'resposta.txt',
} as const;
type Extension = keyof typeof names;
const alias: Record<string, Extension> = {
  html5: 'html',
  javascript: 'js',
  typescript: 'ts',
  markdown: 'md',
  python: 'py',
  yml: 'yaml',
  text: 'txt',
  plaintext: 'txt',
  texto: 'txt',
};
function language(label: string): Extension | undefined {
  const l = label.toLowerCase();
  return Object.hasOwn(names, l)
    ? (l as Extension)
    : Object.hasOwn(alias, l)
      ? alias[l]
      : undefined;
}
function rawFormat(text: string, ask: string): Extension | undefined {
  const s = text.trim();
  if (/^(?:<!doctype\s+html\b|<html\b)/i.test(s) && /<\/html>$/i.test(s)) return 'html';
  if (/^(?:<\?xml[^>]*>\s*)?<svg\b/i.test(s) && /<\/svg>$/i.test(s)) return 'svg';
  if (/^<\?xml\b/.test(s) && s.endsWith('>')) return 'xml';
  if (s.startsWith('{') || s.startsWith('[')) {
    try {
      JSON.parse(s);
      return 'json';
    } catch {
      /* Keep the original text. */
    }
  }
  // Trust a named fence first; these few signatures also support common raw
  // replies. Otherwise preserve all bytes as .txt rather than guessing a type.
  const hint = language(formatInRequest.exec(fold(ask))?.[1] || '');
  if (hint === 'md' && !/^(?:`{3,}|~{3,})/.test(s)) return 'md';
  if (hint === 'py' && /^(?:#|from |import |def |class |print\()/.test(s)) return hint;
  if (
    (hint === 'js' || hint === 'ts') &&
    /^(?:const |let |var |import |export |function |class |console\.)/.test(s)
  )
    return hint;
  if (hint === 'css' && /^[^{}<>`~]+\{[^{}]*:[^{}]+\}/.test(s)) return hint;
  if (hint === 'sql' && /^(?:select|insert|create|update|with)\b/i.test(s)) return hint;
  // For unfenced tabular data, require the requested format and at least two
  // rows with the same separator. Never name a prose explanation index.html.
  if (/\b(?:csv|tsv)\b/i.test(ask)) {
    const rows = s.split(/\r?\n/);
    const tsv = /\btsv\b/i.test(ask);
    if (
      rows.length >= 2 &&
      (tsv ? ['\t'] : [',', ';']).some((sep) => rows.every((r) => r.includes(sep)))
    )
      return tsv ? 'tsv' : 'csv';
  }
}
export type ContentFile = { name: string; text: string };
// Extract downloads only from a final, accepted answer. Keep all surrounding
// prose in the reply. A closing fence must match the opener (including length);
// offsets preserve the source's indentation, blank lines and CRLF bytes.
export function contentFiles(
  text: string,
  ask = '',
): { files: ContentFile[]; standalone: boolean } {
  const raw = rawFormat(text, ask);
  if (raw) return { files: [{ name: names[raw], text }], standalone: true };
  const files: ContentFile[] = [];
  let open: { mark: string; label: string; from: number; start: number } | undefined,
    standalone = false;
  for (const m of text.matchAll(/^ {0,3}(`{3,}|~{3,})([^\r\n]*)(?:\r?\n|$)/gm)) {
    const [, mark, info] = m;
    if (!open) {
      open = { mark, label: info.trim(), start: m.index, from: m.index + m[0].length };
    } else if (!info.trim() && mark[0] === open.mark[0] && mark.length >= open.mark.length) {
      const body = text.slice(open.from, m.index);
      if (body.trim()) {
        const ext = language(open.label) ?? rawFormat(body, ask) ?? 'txt';
        const base = names[ext];
        const name = files.some((f) => f.name === base)
          ? base.replace('.', `-${files.length + 1}.`)
          : base;
        files.push({ name, text: body });
        standalone = !text.slice(0, open.start).trim() && !text.slice(m.index + m[0].length).trim();
        if (files.length === 8) break; // The full answer is still available as text.
      }
      open = undefined;
    }
  }
  return { files, standalone };
}
