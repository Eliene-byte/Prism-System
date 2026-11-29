import { unzlibSync, zlibSync } from 'fflate';
import { readTurn, type ChatTurn } from '../turn';

export const pageSize = 8,
  archiveChars = 96_000,
  pageBytes = 512 * 1024;
export type Page = { bytes: number; data: string };
// Decode only on use, bounded in *both* directions. Validate the ZLIB checksum
// (fflate's sync inflater does not) and re-validate every original turn. A bad
// page is an unknown provenance boundary, not permission to search past it.
const decoded = new WeakMap<Page, ChatTurn[] | null>();
export function openPage(page: Page): ChatTurn[] | null {
  if (decoded.has(page)) return decoded.get(page)!;
  let result: ChatTurn[] | null = null;
  try {
    if (
      !Number.isSafeInteger(page.bytes) ||
      page.bytes <= 0 ||
      page.bytes > pageBytes ||
      page.data.length > archiveChars
    )
      return null;
    const packed = Uint8Array.from(atob(page.data), (c) => c.charCodeAt(0));
    const raw = unzlibSync(packed, { out: new Uint8Array(page.bytes + 1) });
    if (raw.length !== page.bytes) return null;
    let a = 1,
      b = 0;
    for (const c of raw) {
      a = (a + c) % 65521;
      b = (b + a) % 65521;
    }
    if (new DataView(packed.buffer).getUint32(packed.length - 4) !== b * 65536 + a) return null;
    const rows: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
    if (Array.isArray(rows) && rows.length === pageSize) {
      const turns = rows.map(readTurn);
      if (turns.every((t): t is ChatTurn => !!t && t.kind !== 'artefato')) result = turns;
    }
  } catch {
    /* Leave this range unavailable. The editable tail remains intact. */
  } finally {
    decoded.set(page, result);
  }
  return result;
}
export function pack(rows: ChatTurn[]): Page | null {
  const raw = new TextEncoder().encode(JSON.stringify(rows));
  if (raw.length > pageBytes) return null;
  const packed = zlibSync(raw, { level: 3 });
  if (Math.ceil(packed.length / 3) * 4 > archiveChars) return null;
  let binary = '';
  for (let i = 0; i < packed.length; i += 8192)
    binary += String.fromCharCode(...packed.subarray(i, i + 8192));
  const page = { bytes: raw.length, data: btoa(binary) };
  decoded.set(page, rows);
  return page;
}
