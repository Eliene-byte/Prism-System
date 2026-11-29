import { unzipSync } from 'fflate';
import { SaxesParser } from 'saxes';
import { sectionsOf, type LocalDocument } from './document';

// Read only body paragraphs in the disposable values worker. No embedded
// files, headers, comments, revision deletions, macros or external relations.
export function readWord(bytes: Uint8Array): LocalDocument {
  const part = 'word/document.xml';
  let entries = 0,
    size: number | undefined;
  const parts = unzipSync(bytes, {
    filter(f) {
      if (++entries > 300) throw Error('O DOCX contém partes demais.');
      if (f.name !== part) return false;
      if (
        size !== undefined ||
        Math.max(f.originalSize, f.compression === 0 ? f.size : 0) > 2 * 1024 * 1024
      )
        throw Error('O texto descompactado do DOCX excede o limite.');
      size = f.originalSize;
      return true;
    },
  });
  if (!parts[part] || parts[part].length !== size)
    throw Error('Não foi encontrado o corpo de um documento Word (.docx).');
  const word = new Set([
    'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
    'http://purl.oclc.org/ooxml/wordprocessingml/main',
  ]);
  const parser = new SaxesParser({ xmlns: true }),
    path: string[] = [];
  let text = '',
    truncated = false;
  function append(s: string) {
    const room = 60000 - text.length;
    if (s.length > room) truncated = true;
    text += s.slice(0, room);
  }
  const blocked = new Set(['del', 'moveFrom', 'drawing', 'pict', 'object']);
  let skip = 0;
  parser.on('doctype', () => {
    throw Error('Este tipo de XML não é aceito.');
  });
  parser.on('opentag', (t) => {
    if (path.length >= 80) throw Error('A estrutura do documento é muito profunda.');
    const key = word.has(t.uri) ? t.local : '';
    if (!path.length && key !== 'document') throw Error('Estrutura de DOCX inválida.');
    path.push(key);
    if (blocked.has(key)) skip++;
    if (!skip && path[1] === 'body' && path.at(-2) === 'r' && ['tab', 'br', 'cr'].includes(key))
      append(key === 'tab' ? '\t' : '\n');
  });
  parser.on('text', (s) => {
    if (!skip && path[1] === 'body' && path.at(-2) === 'r' && path.at(-1) === 't') append(s);
  });
  parser.on('closetag', () => {
    const key = path.pop()!;
    if (!skip && path[1] === 'body' && key === 'p') append('\n');
    if (blocked.has(key)) skip--;
  });
  parser.write(new TextDecoder('utf-8', { fatal: true }).decode(parts[part])).close();
  const sections = sectionsOf(text, 'Texto do Word');
  if (!sections.length) throw Error('O DOCX não contém parágrafos de texto legível.');
  return {
    kind: 'text',
    sections,
    info:
      'Texto do corpo do DOCX, sem imagens, comentários ou formatação. Confira o trecho antes de enviar.' +
      (truncated ? ' Limite de 60.000 caracteres atingido.' : ''),
  };
}
