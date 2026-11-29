import { ordinaryChars } from './output/limits';
// Deliberately small, unambiguous corrections for ordinary PT-BR chat prose.
// No remote proofreading service, second inference, rewriting of the question,
// blanket accent restoration (e.g. esta/está), or alteration of quoted evidence.
const spellings: Record<string, string> = {
  voçe: 'você',
  voce: 'você',
  voces: 'vocês',
  nao: 'não',
  tambem: 'também',
  possivel: 'possível',
  possiveis: 'possíveis',
  questao: 'questão',
  questoes: 'questões',
  explicacao: 'explicação',
  informacao: 'informação',
  informacoes: 'informações',
  concerteza: 'com certeza',
  derrepente: 'de repente',
  excessão: 'exceção',
  excessao: 'exceção',
  exemlpo: 'exemplo',
  exempo: 'exemplo',
  pricipal: 'principal',
  nescessário: 'necessário',
};
// Verbatim blocks can span lines. Each expression captures only its entire
// delimiter, so odd pieces of a split are always copied byte-for-byte.
const blocks =
  /(```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)|\$\$[\s\S]*?(?:\$\$|$)|\\\[[\s\S]*?(?:\\\]|$)|“[^”]*(?:”|$)|«[^»]*(?:»|$))/gu;
const literals =
  /(`[^`]*(?:`|$)|"[^"]*(?:"|$)|'[^']*'|‘[^’]*’|\$[^$]+\$|\\\([^)]*\\\)|\[[^\]]*\](?:\([^)]*\))?|(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w.-]+)/gu;
const word = /(?<![\p{L}\p{M}\p{N}_@./-])[\p{L}\p{M}]+(?![\p{L}\p{M}\p{N}_/-]|\.\w)/gu;
function correct(token: string) {
  const key = token.normalize('NFC').toLowerCase();
  if (!Object.hasOwn(spellings, key)) return token;
  const fixed = spellings[key];
  if (token === token.toUpperCase()) return fixed.toUpperCase();
  if (token === key) return fixed;
  if (token.slice(1) === token.slice(1).toLowerCase())
    return fixed[0].toUpperCase() + fixed.slice(1);
  return token;
}
function prose(line: string) {
  if (/^(?:\s*>| {4}|\t)/.test(line)) return line;
  return line
    .split(literals)
    .map((piece, i) =>
      i % 2 ? piece : piece.replace(word, correct).replace(/(\p{L})[ \t]+([,;!?])/gu, '$1$2'),
    )
    .join('');
}
export function reviewPortuguese(text: string, ask: string, maxChars = ordinaryChars) {
  // Spelling exercises, translations, code and transcription may intentionally
  // contain these exact tokens. Prefer a missed correction to a changed example.
  if (
    /\b(?:literalmente|transcreva|transcri[çc][aã]o|ortografia|soletr\p{L}*|grafia|sem corrigir|como se escreve|copie|tradu[çc][aã]o|traduz\p{L}*|c[oó]digo|em (?:ingl[eê]s|espanhol|italiano|franc[eê]s|alem[aã]o))\b/iu.test(
      ask,
    )
  )
    return text;
  const clean = text
    .split(blocks)
    .map((s, i) => (i % 2 ? s : s.split('\n').map(prose).join('\n')))
    .join('');
  return clean.length <= maxChars ? clean : text;
}
