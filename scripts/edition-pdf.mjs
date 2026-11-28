// Print the same compiled folios the HTML reader displays. Requires Playwright Chromium + ImageMagick.
import { PDFDocument } from 'pdf-lib';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import catalog from '../shared/colecao/catalogo.json' with { type: 'json' };
import plates from '../shared/colecao/pranchas.json' with { type: 'json' };
import { compile } from './anuais/compilar.mjs';
import { plan, locate } from '../shared/colecao/anuais/plano.mjs';
import { diagramSVG } from '../shared/colecao/anuais/esquemas.mjs';
import { storySVG } from '../shared/colecao/anuais/figuras.mjs';
const root = fileURLToPath(new URL('../', import.meta.url)),
  out = join(root, 'public/livros'),
  temp = mkdtempSync(join(tmpdir(), 'prisma-folios-'));
const esc = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const palette = ['#414d71', '#775435', '#365e52', '#6d4b64', '#3e6077'];
const fonts = [
  '@fontsource-variable/dm-sans/files/dm-sans-latin-standard-normal.woff2',
  '@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2',
]
  .map(
    (name, i) =>
      `@font-face{font-family:f${i};src:url(data:font/woff2;base64,${readFileSync(join(root, 'node_modules', name)).toString('base64')});font-weight:200 900}`,
  )
  .join('');
const css = `
@page{size:176mm 250mm;margin:0}*{box-sizing:border-box}html,body{padding:0;margin:0}body{font:10.3pt/1.42 f0,Arial,sans-serif;color:#262e39;print-color-adjust:exact;-webkit-print-color-adjust:exact}article{--ink:#3c6155;width:176mm;height:250mm;padding:9mm 13mm 8mm;display:flex;flex-direction:column;break-after:page}article:last-child{break-after:auto}header,footer{display:flex;align-items:center;justify-content:space-between;gap:4mm;color:#49515b;font-size:7.6pt;font-weight:650}header{border-bottom:1px solid #bbc3c2;padding-bottom:2mm}header b{letter-spacing:.13em;color:var(--ink)}footer{border-top:1px solid #bbc3c2;padding-top:2mm;margin-top:auto}footer b{color:var(--ink);font-size:10pt}main{padding:4mm 0;min-height:0}h1,h2,h3,p,figure,ul{margin:0}h1{font:750 9.4pt f0;color:var(--ink)}h2,.crumb{font:600 8.4pt f0;color:var(--ink)}.head{display:flex;align-items:center;gap:3mm;flex-wrap:wrap}.badge{display:inline-block;font:720 7.5pt f0;text-transform:uppercase;letter-spacing:.09em;border:1px solid #c1c8c7;border-radius:3mm;padding:1mm 2.5mm;color:var(--ink)}.bookname{font:520 20pt/1 f1,serif;margin:1mm 0 2mm}.title{font:540 24pt/1.03 f1,Georgia,serif;letter-spacing:-.025em;color:#202934;margin:2.5mm 0}.lead{font:500 12pt/1.35 f1,Georgia,serif;color:var(--ink);margin:0 0 3mm}.prose p+p{margin-top:2mm}.links{display:flex;flex-wrap:wrap;gap:1mm 3mm;background:#f1f3f1;padding:1.6mm 2mm;margin:2mm 0;font:600 7.6pt/1.3 f0}a{color:var(--ink);text-decoration:underline}.toc{font-size:7.3pt;margin:2mm 0;color:#454b51}.toc a{display:inline-block;margin:0 1.5mm .5mm 0}.box{margin:2.5mm 0;padding:2.5mm 3mm;background:#f1f4ed;border-left:1mm solid var(--ink)}.cap,h3{color:var(--ink);font:740 8.4pt/1.3 f0;margin-bottom:1mm}.lab{margin:3mm 0}table{width:100%;border-collapse:collapse;font-size:9pt;text-align:left}th{background:#e9e9ee;font-weight:700}th,td{border-bottom:1px solid #c6c8cd;padding:1.3mm 2mm}.questions{padding-left:5mm}.questions li+li{margin-top:1.3mm}.check{margin:3mm 0 1mm;border-top:1px solid #b7babf;padding-top:2mm;font-size:9pt}.check p+p{margin-top:1mm}.credit,.refs{font:460 7.4pt/1.25 f0;color:#4c5159}.refs{margin-top:1.5mm}.photo{display:flex;gap:3mm;align-items:center;background:#f5f2ec;padding:1.8mm;margin:2mm 0}.photo img{width:32mm;height:19mm;object-fit:contain}.photo .credit{flex:1}.folio-1 .lead{font-size:10.8pt}.folio-1 .title{font-size:18.5pt}.folio-1 .box,.folio-1 .lab{margin:1.5mm 0}.folio-1 .prose{font-size:9.5pt}.early{background:#faf8ef}.early .title{font-size:30pt;margin:5mm 0 3mm}.early .lead{font:520 17pt/1.34 f1,Georgia,serif}.early .photo{display:block;background:transparent}.early .photo img{width:100%;height:41mm}.early .credit{text-align:center}.early .box{font-size:11pt;background:#e8eee4;padding:3mm}.diagram{text-align:center;margin:1mm 0}.diagram svg{height:24mm;max-width:100%}.compact .diagram svg{height:18mm}.signs{margin:3mm 0;text-align:center}.signs svg{height:36mm;max-width:100%}.early .photo+.signs svg{height:19mm}.extension{padding:2mm 3mm;background:#f3f2f6;margin:2mm 0;font-size:9.4pt}.extension p+p{margin-top:.8mm}.compact main{padding:2mm 0}.compact .title{font-size:19pt}.compact .lead{margin:1mm 0 2mm}.compact .box,.compact .lab,.compact .check,.compact .extension{margin:1.5mm 0}.compact .working{display:none}.project ol{margin:0;padding-left:5mm;font-size:9.2pt}.early .project ol{font-size:9pt}.working{margin:4mm 0 0;border-bottom:1px dotted #b7bbc3;font-size:7.5pt;color:#666d73;padding-bottom:4mm}.early .working{display:none}
`;
const bitmaps = new Map();
function image(key) {
  if (!bitmaps.has(key)) {
    const p = join(temp, key + '.jpg');
    execFileSync('convert', [
      join(root, 'public/pranchas', key + '.webp'),
      '-resize',
      '1000x1000>',
      '-quality',
      '84',
      p,
    ]);
    bitmaps.set(key, readFileSync(p));
  }
  return `<img src="https://prisma.invalid/${key}.jpg" alt="${esc(plates[key].alt)}">`;
}
function credit(key) {
  const p = plates[key];
  return `<strong>${esc(p.title)}</strong> · ${esc(p.credit)}. <a href="${esc(p.source)}">Ficha</a> · <a href="${esc(p.file)}">Arquivo</a> · <a href="${esc(p.rights)}">Direitos</a> · <a href="${esc(p.licenseUrl)}">${p.license}</a>. ${esc(p.change)} JPEG sem recorte para impressão.`;
}
function html(e, b) {
  const idx = plan(e.id),
    early = e.stage === 'infantil';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(e.title)} · ${e.label} · Expedições</title><style>${fonts}${css}</style></head><body>${b.pages
    .map((p) => {
      const { n } = p,
        { area, chapter: ch } = locate(e.id, n),
        open = n === area.first,
        start = n === ch.first,
        links = (list) =>
          list
            .map((x) => `<a href="#p${x.first}">${esc(x.name || x.title)} · ${x.first}</a>`)
            .join(' ');
      return `<article class="folio-${n}${early ? ' early' : ''}" style="--ink:${early ? '#365e52' : palette[idx.areas.indexOf(area)]}" id="p${n}"><header><b>PRISMA / EXPEDIÇÕES</b><span>${esc(e.label)} &nbsp; / &nbsp; Edição 02</span></header><main>${n === 1 ? `<div class="bookname">${esc(e.title)}</div>${early ? '' : `<nav class="links" aria-label="Matérias">${links(idx.areas)}</nav>`}` : ''}<div class="head">${open ? `<h1>${esc(area.name)}</h1>` : `<span class="crumb">${esc(area.name)}</span>`}${start ? `<h2>${ch.index} · ${esc(ch.title)}</h2>` : `<span class="crumb">${ch.index} · ${esc(ch.title)}</span>`}</div>${open ? `<div class="toc"><b>${early ? 'Histórias' : 'Neste caderno'}:</b> ${links(area.chapters)}</div>` : ''}<span class="badge">${esc(p.kind)}</span>${p.origin ? ` <span class="refs">${esc(p.origin)}</span>` : ''}<div class="title">${esc(p.title)}</div><p class="lead">${esc(p.lead)}</p>${p.plate ? `<figure class="photo">${image(p.plate)}<figcaption class="credit">${credit(p.plate)}${p.look ? ' ' + esc(p.look) : ''}</figcaption></figure>` : ''}${p.signs ? `<figure class="signs">${storySVG(p.signs)}</figure>` : ''}<div class="prose">${p.text.map((t) => `<p>${esc(t)}</p>`).join('')}</div>${p.figure ? `<figure class="diagram">${diagramSVG(p.figure)}</figure>` : ''}${p.table ? `<div class="lab"><div class="cap">${esc(p.table.caption)}</div><table><thead><tr>${p.table.columns.map((v) => `<th scope="col">${esc(v)}</th>`).join('')}</tr></thead><tbody>${p.table.rows.map((row) => `<tr>${row.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}${p.invite ? `<section class="box"><div class="cap">Brinquem juntos</div>${esc(p.invite)}</section>` : ''}${p.worked ? `<div class="box"><div class="cap">Exemplo comentado</div><b>${esc(p.worked.question)}</b> ${esc(p.worked.answer)}</div>` : ''}${p.tasks.length ? `<div class="cap">Agora é com você</div><ol class="questions">${p.tasks.map((t) => `<li>${esc(t.question)}</li>`).join('')}</ol><div class="check"><div class="cap">Conferência comentada</div>${p.tasks.map((t, i) => `<p><b>${i + 1}.</b> ${esc(t.answer)}</p>`).join('')}</div>` : ''}${p.extension ? `<section class="extension"><div class="cap">Outra investigação</div><p>${esc(p.extension.question)}</p><p><b>Pista.</b> ${esc(p.extension.answer)}</p></section>` : ''}${p.project ? `<div class="box project"><div class="cap">Projeto integrador · ${esc(p.project.title)}</div><ol>${p.project.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>` : ''}${p.sources?.length ? `<div class="refs">${p.sources.map((s) => `<a href="${esc(s.url)}">${esc(s.label)}</a>`).join(' · ')}</div>` : ''}${!early && !open ? '<div class="working">Anotações de leitura</div>' : ''}</main><footer><span>${esc(e.title)} &nbsp; / &nbsp; ${esc(area.name)}</span><b>${n} / ${idx.total}</b></footer></article>`;
    })
    .join('')}</body></html>`;
}
mkdirSync(out, { recursive: true });
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.PRISMA_TEST_CHROMIUM || undefined,
  });
  for (const e of catalog.filter((x) => !process.argv[2] || process.argv.slice(2).includes(x.id))) {
    const p = await browser.newPage();
    await p.route('https://prisma.invalid/**', (route) =>
      route.fulfill({
        contentType: 'image/jpeg',
        body: bitmaps.get(new URL(route.request().url()).pathname.slice(1, -4)),
      }),
    );
    await p.emulateMedia({ media: 'print' });
    const compiled = compile(e.id);
    await p.setContent(html(e, compiled), { waitUntil: 'load', timeout: 120000 });
    await p.evaluate(() => document.fonts.ready);
    await p.locator('article').evaluateAll((a) =>
      a.forEach((el) => {
        if (
          el.querySelector('main').lastElementChild.getBoundingClientRect().bottom >
          el.querySelector('footer').getBoundingClientRect().top - 1
        )
          el.classList.add('compact');
      }),
    );
    const spills = await p.locator('article').evaluateAll((a) =>
      a.flatMap((el, i) => {
        const main = el.querySelector('main'),
          last = main.lastElementChild;
        return last.getBoundingClientRect().bottom >
          el.querySelector('footer').getBoundingClientRect().top - 1
          ? [i + 1]
          : [];
      }),
    );
    if (spills.length) throw Error(`${e.id}: texto excede a área imprimível: ${spills.join(', ')}`);
    const path = join(out, e.id + '.pdf');
    const bytes = await p.pdf({
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true,
      outline: true,
      timeout: 180000,
    });
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    if (doc.getPageCount() !== compiled.total) throw Error(e.id + ': paginação física divergente');
    doc.setAuthor('Sistema Prisma');
    doc.setSubject(
      'Expedições, edição 02 · ' +
        compiled.total +
        ' páginas · SHA-256: ' +
        createHash('sha256').update(JSON.stringify(compiled)).digest('hex'),
    );
    writeFileSync(path + '.tmp', await doc.save({ useObjectStreams: true, objectsPerTick: 1200 }));
    renameSync(path + '.tmp', path);
    await p.close();
    console.log(e.id, plan(e.id).total);
  }
} finally {
  await browser?.close();
  rmSync(temp, { recursive: true, force: true });
}
