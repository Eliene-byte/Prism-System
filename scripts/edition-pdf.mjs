// Rebuild the printable edition from the same editorial source as the reader.
// npm run livros:pdf (Playwright Chromium; PRISMA_TEST_CHROMIUM may point to a local installation).
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import catalog from '../shared/colecao/catalogo.json' with { type: 'json' };
import books from '../shared/colecao/volumes.json' with { type: 'json' };
import plates from '../shared/colecao/pranchas.json' with { type: 'json' };
import workshops from '../shared/colecao/oficinas.json' with { type: 'json' };
import labs from '../shared/colecao/bancadas.json' with { type: 'json' };
const playOnPaper = {
  'nivel-1':
    'Mostre um modelo grande desenhado e duas figuras à escolha. Convide a criança a olhar ou apontar a figura de mesma forma.',
  'nivel-2':
    'Combine dois gestos. Faça um gesto de cada vez, aguarde e acolha o eco da criança. Invertam os papéis, sem tempo marcado.',
  'nivel-3':
    'Desenhe três flores grandes. Marque uma vez cada flor e descubra a quantidade fazendo um gesto ou apontando o número.',
  'nivel-4':
    'Desenhe dois círculos e um triângulo. Repita o trio e cubra o último triângulo. Procurem a parte que falta, sem exigir o nome.',
  'nivel-5':
    'Desenhe cinco cartas. Conte tocando cada uma uma única vez; cubra uma para representar a entrega e conte o grupo restante.',
};
const root = fileURLToPath(new URL('../', import.meta.url)),
  out = join(root, 'public/livros');
const esc = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const data = (mime, file) => `data:${mime};base64,${readFileSync(file).toString('base64')}`;
const fonts = [
  '@fontsource-variable/dm-sans/files/dm-sans-latin-standard-normal.woff2',
  '@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2',
]
  .map(
    (f, i) =>
      `@font-face{font-family:f${i};src:url(${data('font/woff2', join(root, 'node_modules', f))});font-weight:200 900}`,
  )
  .join('');
const stages = {
  infantil: 'Educação Infantil',
  iniciais: 'Ensino Fundamental · Anos Iniciais',
  finais: 'Ensino Fundamental · Anos Finais',
  medio: 'Ensino Médio',
};
const modes = {
  infantil: ['História para ler junto', 'Brincar com um adulto', 'Conversa com quem acompanha'],
  iniciais: ['Leitura de campo', 'Mãos à obra', 'Pare e pense'],
  finais: ['Investigação', 'Oficina de campo', 'Analise as evidências'],
  medio: ['Estudo de caso', 'Laboratório de ideias', 'Sustente uma conclusão'],
};
const tmp = mkdtempSync(join(tmpdir(), 'prisma-impressao-')),
  bitmaps = new Map();
function img(key) {
  if (!bitmaps.has(key)) {
    const jpg = join(tmp, key + '.jpg');
    execFileSync('convert', [
      join(root, 'public/pranchas', key + '.webp'),
      '-resize',
      '1400x1400>',
      '-quality',
      '88',
      jpg,
    ]);
    bitmaps.set(key, data('image/jpeg', jpg));
  }
  return `<img src="${bitmaps.get(key)}" alt="${esc(plates[key].alt)}">`;
}
function reference(key) {
  const p = plates[key];
  return `<p class="credit"><b>${esc(p.title)}</b> — ${esc(p.credit)}. ${esc(p.collection)}. <a href="${esc(p.file)}">Arquivo de origem</a> · <a href="${esc(p.source)}">Ficha da imagem</a> · <a href="${esc(p.rights)}">Direitos na edição consultada</a> · <a href="${esc(p.licenseUrl)}">${esc(p.license)}</a>. ${esc(p.change)} Reprodução JPEG para impressão, sem recorte no livro.</p>`;
}
function html(meta, index) {
  const b = books[meta.id],
    early = meta.stage === 'infantil',
    labels = modes[meta.stage],
    folio = String(index + 1).padStart(2, '0');
  const page = (i, body, cls = '') =>
    `<article class="${cls}"><header>SISTEMA PRISMA <span>EXPEDIÇÕES &nbsp; / &nbsp; VOLUME ${folio}</span></header><main>${body}</main><footer>${esc(meta.label)} &nbsp; / &nbsp; ${esc(meta.title)} <b>${String(i).padStart(2, '0')} / 12</b></footer></article>`;
  function studioPage(i) {
    const w = workshops[meta.id][i];
    return page(
      2 * i + 4,
      `<span class="k">Ateliê do capítulo 0${i + 1} &nbsp; / &nbsp; Prática acompanhada</span><h2>${esc(w.title)}</h2><p class="intro">${esc(w.document)}</p><ul class="clues">${w.clues.map((v, j) => `<li><small>PISTA 0${j + 1}</small>${esc(v)}</li>`).join('')}</ul><h3>${early ? 'Experimentem juntos' : 'Uma nova situação'}</h3><p>${esc(w.question)}</p><h3>${early ? 'Memória em desenho ou palavras' : 'Caderno de tentativa'}</h3><div class="workspace large"></div><div class="practice"><h3>${early ? 'Pista para quem acompanha' : 'Conferência comentada'}</h3><p>${esc(w.answer)}</p></div><h3>Experimente também</h3><p>${esc(w.extend)}</p>`,
    );
  }
  return `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><title>${esc(meta.title)} · ${esc(meta.label)} · Sistema Prisma</title><style>${fonts}
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;color:#242b36;font:11.5pt/1.55 f0,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}article{width:210mm;height:297mm;padding:13mm 17mm 12mm;display:flex;flex-direction:column;break-after:page}article:last-child{break-after:auto}header,footer{display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:1px solid #aaa5b7;padding-bottom:2.4mm;color:#49445c;font:700 8.3pt f0;letter-spacing:.11em}footer{border:0;border-top:1px solid #aaa5b7;margin-top:auto;padding:3mm 0 0;letter-spacing:.04em}main{padding:7mm 0 4mm}.k{display:block;color:#574485;font-size:8.7pt;letter-spacing:.13em;font-weight:750;text-transform:uppercase}h1,h2,h3,p{margin:0}h1,h2{font:510 31pt/1.04 f1,Georgia,serif;letter-spacing:-.025em;margin:3mm 0 5mm}h1{font-size:47pt}h3{font-size:13pt;margin:5mm 0 1.5mm}p+p{margin-top:3mm}.cover{background:#f5f1e8}.cover main{padding-top:11mm}.cover figure{margin:7mm 0 5mm}.cover img{width:100%;height:99mm;object-fit:contain;background:#e8e4dc}.cover figcaption,.small{font-size:9pt;color:#4d505a}.cover .intro{max-width:155mm;font-size:13pt}.toc{display:grid;grid-template-columns:1fr 1fr;gap:2.5mm 8mm;margin-bottom:4mm}.toc p{margin:0}.toc b{color:#695193}.lab{background:#f4f2f7;padding:4mm 5mm}.lab img{width:100%;height:66mm;object-fit:contain;display:block;margin:2mm 0}.section{border-top:1px solid #c0b9ca;margin-top:6mm;padding-top:4mm}.practice{background:#f1f3eb;padding:4mm 5mm;margin:5mm 0}.practice h3{margin:0 0 2mm}.workspace{height:24mm;border:1px dashed #b8b4bf;margin-top:4mm}.large{height:37mm}.clues{display:flex;gap:2mm;padding:0;list-style:none}.clues li{flex:1;background:#eeeaf5;padding:3mm;border-top:1mm solid #9385aa}.clues small{display:block;font:700 8pt f0;color:#4b4863}.chapter .reading{font:460 15pt/1.38 f1,Georgia,serif}.early .reading{font:540 17pt/1.4 f0}.project li{margin-bottom:4mm}.credit{font-size:8.9pt;line-height:1.4}.credit a{color:#483e78}.answers{font-size:10.4pt;line-height:1.4}.answers h3{font-size:11.2pt;margin:3mm 0 1mm}
</style></head><body>${page(1, `<span class="k">Coleção interdisciplinar &nbsp; / &nbsp; ${esc(meta.label)}</span><h1>${esc(meta.title)}</h1><b>${stages[meta.stage]} &nbsp; • &nbsp; ${esc(meta.focus)}</b><figure>${img(meta.cover)}<figcaption>${esc(plates[meta.cover].title)} · crédito e fonte na página 12.</figcaption></figure><p class="intro">${esc(b.intro)}</p>`, 'cover')}
${page(2, `<span class="k">Ponto de partida</span><h2>Mapa de leitura</h2><div class="toc">${b.chapters.map((c, i) => `<p><b>0${i + 1}</b> &nbsp; ${esc(c.title)} <small>· p. ${2 * i + 3}–${2 * i + 4}</small></p>`).join('')}</div><p class="small">Projeto final na página 11. Pistas de revisão e créditos na página 12.</p><h3>Prancha para investigar</h3><div class="lab">${img(b.plate)}<p class="small">${esc(plates[b.plate].title)} — ${esc(plates[b.plate].credit)}.</p><p>${esc(b.look)}</p></div><h3>Palavras para levar</h3>${b.lexicon.map((x) => `<p>${esc(x)}</p>`).join('')}`)}
${b.chapters.map((c, i) => page(2 * i + 3, `<span class="k">Capítulo 0${i + 1} &nbsp; / &nbsp; ${esc(c.area)}</span><h2>${esc(c.title)}</h2><div class="reading">${c.read.map((x) => `<p>${esc(x)}</p>`).join('')}</div><div class="practice"><h3>${labels[1]}</h3><p>${esc(c.task)}</p></div><h3>${labels[2]}</h3><p>${esc(c.question)}</p><p class="small">${early ? 'Vale apontar, olhar, gesticular ou responder em voz alta. Se quiser, o adulto pode registrar a experiência abaixo.' : 'Experimente responder antes de consultar as pistas na página 12. Use este espaço ou seu caderno.'}</p><div aria-hidden="true" class="workspace"></div>`, `chapter${early ? ' early' : ''}`) + studioPage(i)).join('')}
${page(11, `<span class="k">Projeto integrador &nbsp; / &nbsp; Oficina final</span><h2>${esc(b.project.title)}</h2><ol>${b.project.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><section class="section"><h3>${early ? 'Para o adulto observar' : 'Critérios de revisão'}</h3><p>${early ? 'Que iniciativa partiu da criança? Que gesto, escolha ou pausa ajudou o adulto a acompanhar? Não é necessário completar todos os passos de uma vez.' : 'Seu produto responde à pergunta do volume? Inclui ao menos uma pista ou medida dos capítulos? Outra pessoa consegue entender como você chegou à conclusão?'}</p></section><h3>${early ? 'Memória do encontro' : 'Registro do projeto'}</h3><div class="workspace"></div><div class="practice"><h3>${early ? 'Brincadeira sem tela' : 'Bancada em papel'}</h3><p>${esc(early ? playOnPaper[meta.id] : labs[meta.id].paper)}</p></div>`, 'project')}
${page(12, `<span class="k">Fechamento &nbsp; / &nbsp; Consulta</span><h2>Pistas e referências</h2><div class="answers">${b.chapters.map((c, i) => `<h3>0${i + 1} · ${esc(c.title)}</h3><p>${esc(c.answer)}</p>`).join('')}</div><div class="section"><h3>Créditos das pranchas</h3>${[meta.cover, b.plate].map(reference).join('')}<p class="small">Texto e atividades originais · Sistema Prisma, 2026. Livro temático de estudo e mediação. As fontes visuais não são coautoras nem endossam a coleção.</p></div>`)}</body></html>`;
}
mkdirSync(out, { recursive: true });
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.PRISMA_TEST_CHROMIUM || undefined,
  });
  const page = await browser.newPage();
  await page.emulateMedia({ media: 'print' });
  for (const [i, m] of catalog.entries()) {
    await page.setContent(html(m, i), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const spills = await page
      .locator('article')
      .evaluateAll((p) =>
        p.flatMap((x, i) =>
          x.querySelector('footer').getBoundingClientRect().bottom >
          x.getBoundingClientRect().bottom - 12
            ? [i + 1]
            : [],
        ),
      );
    if (spills.length) throw Error(`${m.id}: conteúdo não cabe nas páginas ${spills}`);
    await page.pdf({
      path: join(out, m.id + '.pdf'),
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true,
      outline: true,
    });
    console.log(m.id, m.title);
  }
} finally {
  await browser?.close();
  rmSync(tmp, { recursive: true, force: true });
}
