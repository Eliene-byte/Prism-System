"""Audit the exported corpus independently of Chromium. Run npm run build, then
python -m pip install pymupdf && python scripts/conferir-livros.py from the repo.
"""
from pathlib import Path
import json
import re
from zipfile import ZipFile
import pymupdf

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'


def norm(text):
    # Font substitution and line breaks must not change the actual words.
    return re.sub(r'[^\w]', '', text).casefold()


def validate(archive, book):
    book_id = book['id']
    path = PUBLIC / 'livros' / (book_id + '.pdf')
    corpus = json.loads((PUBLIC / 'leitura' / (book_id + '.json')).read_text())
    entries = [s for s in archive.namelist() if s.endswith('/' + path.name)]
    assert len(entries) == 1 and archive.read(entries[0]) == path.read_bytes(), book_id
    with pymupdf.open(path) as pdf:
        assert len(pdf) == corpus['total'] == len(corpus['pages']), book_id
        outline = []
        for area in corpus['areas']:
            outline.append([1, area['name'], area['first']])
            outline.extend([2, f"{c['index']} · {c['title']}", c['first']] for c in area['chapters'])
        assert pdf.get_toc() == outline, f'{book_id}: índice impresso divergente'
        for page, folio in zip(pdf, corpus['pages']):
            text = norm(page.get_text())
            fields = [folio['title'], folio['lead'], *folio['text']]
            fields.extend(folio[k] for k in ('invite', 'look') if k in folio)
            fields.extend(folio.get('project', {}).get('steps', []))
            tab = folio.get('table', {})
            fields.extend(tab.get('columns', []))
            fields.extend(cell for row in tab.get('rows', []) for cell in row)
            for qa in folio['tasks'] + [folio[k] for k in ('worked', 'extension') if k in folio]:
                fields.extend([qa['question'], qa['answer']])
            key = f"{book_id} · p. {folio['n']}"
            assert text.endswith(str(folio['n']) + str(len(pdf))), key
            for item in fields:
                assert norm(item) in text, f'{key}: texto ausente: {item[:60]}'
            if folio.get('plate'):
                assert page.get_images(), f'{key}: prancha ausente'
            urls = {link.get('uri') for link in page.get_links()}
            for source in folio.get('sources', []):
                assert source['url'] in urls, f'{key}: referência ausente'
        print(f'{book_id}: {len(pdf)} páginas · {len(outline)} marcadores')
        return len(pdf)


if __name__ == '__main__':
    catalog = json.loads((ROOT / 'shared/colecao/catalogo.json').read_text())
    with ZipFile(PUBLIC / 'livros/expedicoes-prisma.zip') as archive:
        assert archive.testzip() is None and len(archive.infolist()) == len(catalog) + 1
        total = sum(validate(archive, book) for book in catalog)
    print(f'{len(catalog)} volumes, {total} páginas conferidas com a edição digital.')
