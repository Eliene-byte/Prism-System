import { sectionsOf, type LocalDocument } from './document';
import { readDelimited } from './table';
import { readWord } from './word';
import { readWorkbook } from './workbook';

function parse(ext: string, bytes: Uint8Array): LocalDocument {
  if (ext === 'docx') return readWord(bytes);
  if (ext === 'xlsx') return readWorkbook(bytes);
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw Error('O texto não está em UTF-8. Exporte o arquivo como UTF-8 e tente novamente.');
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text))
    throw Error('O conteúdo parece binário. Selecione um documento de texto.');
  if (!text.trim()) throw Error('Não há texto neste arquivo.');
  if (ext === 'csv' || ext === 'tsv')
    return {
      kind: 'table',
      format: 'delimited',
      info: 'Primeira linha usada como cabeçalho. Fórmulas são texto e não são executadas.',
      sheets: [readDelimited(text, ext === 'tsv')],
    };
  return {
    kind: 'text',
    sections: sectionsOf(text.replace(/\r\n?/g, '\n')),
    info: 'Texto local. Escolha apenas a parte que ajuda na sua pergunta.',
  };
}
self.onmessage = ({ data }: { data: { ext: string; bytes: Uint8Array } }) => {
  try {
    self.postMessage({ doc: parse(data.ext, data.bytes) });
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : 'Não foi possível abrir o arquivo.',
    });
  }
};
