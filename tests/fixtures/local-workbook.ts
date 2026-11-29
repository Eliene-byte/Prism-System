import { strToU8, zipSync } from 'fflate';
// Tiny OOXML fixture, generated in memory: two visible worksheets, one hidden,
// inline/shared strings, decimal raw values and saved (and absent) formula results.
export function workbookFixture(overrides: Record<string, string> = {}) {
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
    rns = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    pns = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const worksheet = (rows: string[]) =>
    `<worksheet xmlns="${ns}"><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r}</row>`).join('')}</sheetData></worksheet>`;
  const t = (addr: string, v: string) => `<c r="${addr}" t="inlineStr"><is><t>${v}</t></is></c>`,
    v = (addr: string, x: string) => `<c r="${addr}"><v>${x}</v></c>`;
  const files: Record<string, string> = {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${[1, 2, 3].map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${pns}"><Relationship Id="rId1" Type="${rns}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${ns}" xmlns:r="${rns}"><sheets><sheet name="Chuva" sheetId="1" r:id="r1"/><sheet name="Contagem" sheetId="2" r:id="r2"/><sheet name="Rascunho oculto" sheetId="3" state="hidden" r:id="r3"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${pns}">${[1, 2, 3].map((i) => `<Relationship Id="r${i}" Type="${rns}/worksheet" Target="${i === 2 ? '/xl/' : ''}worksheets/sheet${i}.xml"/>`).join('')}<Relationship Id="s" Type="${rns}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
    'xl/sharedStrings.xml': `<sst xmlns="${ns}"><si><r><t>Local</t></r><r><t> &amp; semana</t></r></si></sst>`,
    'xl/worksheets/sheet1.xml': worksheet([
      '<c r="A1" t="s"><v>0</v></c>' + t('B1', 'Chuva (mm)'),
      ...Array.from(
        { length: 7 },
        (_, i) => t('A' + (i + 2), `Ponto ${i + 1}`) + v('B' + (i + 2), String(i + 0.5)),
      ),
    ]),
    'xl/worksheets/sheet2.xml': worksheet([
      t('A1', 'Quantidade') + t('C1', 'Revisão'),
      '<c r="A2"><f>SUM(2,3)</f><v>5</v></c><c r="C2"><f>SUM(2,3)</f></c>',
    ]),
    'xl/worksheets/sheet3.xml': worksheet([t('A1', 'Texto oculto de ensaio')]),
    ...overrides,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, s]) => [k, strToU8(s)])));
}
