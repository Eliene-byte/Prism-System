// Package only the published PDFs, never the workspace or user records. Avoid storing a second copy in Git.
import { readFileSync, writeFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import catalog from '../shared/colecao/catalogo.json' with { type: 'json' };
import { plan } from '../shared/colecao/anuais/plano.mjs';
const dir = new URL('../public/livros/', import.meta.url);
const groups = {
  infantil: '1-Educacao-Infantil',
  iniciais: '2-Fundamental-Anos-Iniciais',
  finais: '3-Fundamental-Anos-Finais',
  medio: '4-Ensino-Medio',
};
const files = Object.fromEntries(
  catalog.map((b) => [`${groups[b.stage]}/${b.id}.pdf`, readFileSync(new URL(b.id + '.pdf', dir))]),
);
files['LEIA-ME.txt'] = strToU8(
  `SISTEMA PRISMA · COLEÇÃO EXPEDIÇÕES\n17 volumes anuais · Edição 02, 2026 · ${catalog.reduce((sum, b) => sum + plan(b.id).total, 0).toLocaleString('pt-BR')} páginas\n\n` +
    catalog
      .map(
        (b) =>
          `${b.label} — ${b.title} · ${plan(b.id).total} páginas (${groups[b.stage]}/${b.id}.pdf)`,
      )
      .join('\n') +
    '\n\nInfantil: histórias e brincadeiras ilustradas para ler com companhia. Fundamental e Médio: Português, Matemática, Ciências, História e Geografia. Em cada livro do 6º ao 9º ano há 100 páginas e 5 capítulos por matéria. A tela e o PDF usam a mesma paginação. O projeto integrador fecha o livro. A plataforma também guarda as oficinas complementares, os jogos e as bancadas. Fontes e créditos acompanham as leituras e as imagens.\n\nCoordenadas municipais: seleção arredondada do cadastro municipios-brasileiros, de Kelvin S. do Prado. Licença dos dados:\n' +
    readFileSync(
      new URL('../shared/colecao/anuais/LICENCA-coordenadas.txt', import.meta.url),
      'utf8',
    ),
);
writeFileSync(
  new URL('expedicoes-prisma.zip', dir),
  zipSync(files, { level: 0, mtime: new Date(2026, 0, 1) }),
);
