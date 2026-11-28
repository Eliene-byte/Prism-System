// Package only the published PDFs, never the workspace or user records. Avoid storing a second copy in Git.
import { readFileSync, writeFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import catalog from '../shared/colecao/catalogo.json' with { type: 'json' };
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
  'SISTEMA PRISMA · COLEÇÃO EXPEDIÇÕES\n17 volumes temáticos interdisciplinares · Edição 01, 2026\n\n' +
    catalog.map((b) => `${b.label} — ${b.title} (${groups[b.stage]}/${b.id}.pdf)`).join('\n') +
    '\n\nCada livro inclui sumário, quatro capítulos com ateliês, projeto, pistas de revisão, descrição das atividades sem tela e créditos das imagens. As licenças e links das fontes de cada prancha constam no próprio PDF. Os materiais são originais do Prisma, não uma reprodução de coleção comercial.\n',
);
writeFileSync(
  new URL('expedicoes-prisma.zip', dir),
  zipSync(files, { level: 0, mtime: new Date(2026, 0, 1) }),
);
