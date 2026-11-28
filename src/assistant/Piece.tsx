import { aiModes, type AIMode } from './aiMode';
import { useRef, useState } from 'react';
import Dialog from '../components/Dialog';
import { Icon } from '../components/Marks';
import { formats, type Artifact } from './artifacts';
import paperStyles from './paper.css?inline';
import './paper.css';

const number = (n: number) => String(n).padStart(2, '0');
// Export only our own React-rendered, text-only paper. Never put provider HTML in a document.
function downloadPaper(paper: HTMLElement, art: Artifact) {
  const doc = document.implementation.createHTMLDocument(art.titulo);
  doc.documentElement.lang = 'pt-BR';
  const meta = (attrs: Record<string, string>) => {
    const m = doc.createElement('meta');
    Object.entries(attrs).forEach(([k, v]) => m.setAttribute(k, v));
    doc.head.prepend(m);
  };
  meta({ name: 'viewport', content: 'width=device-width,initial-scale=1' });
  meta({
    'http-equiv': 'Content-Security-Policy',
    content: "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
  });
  meta({ charset: 'utf-8' });
  const style = doc.createElement('style');
  style.textContent =
    paperStyles +
    'body{background:#f4f4f7;margin:0 auto;padding:clamp(8px,3vw,36px);max-width:850px}';
  doc.head.append(style);
  const copy = paper.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[hidden]').forEach((el) => el.removeAttribute('hidden'));
  if (art.tipo === 'slides') {
    const pages = Array.from(copy.querySelectorAll('section'));
    pages.forEach((page, i) => {
      page.id = `slide-${i + 1}`;
      page.tabIndex = -1;
      const nav = doc.createElement('nav');
      nav.setAttribute('aria-label', `Navegação do slide ${i + 1}`);
      for (const [n, caption] of [
        [i - 1, 'Slide anterior'],
        [i + 1, 'Próximo slide'],
      ] as const) {
        if (n >= 0 && n < pages.length) {
          const a = doc.createElement('a');
          a.href = `#slide-${n + 1}`;
          a.textContent = caption;
          nav.append(a);
        }
      }
      page.append(nav);
    });
  }
  doc.body.append(copy);
  const url = URL.createObjectURL(
    new Blob(['<!doctype html>\n', doc.documentElement.outerHTML], {
      type: 'text/html;charset=utf-8',
    }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download =
    (art.titulo
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64) || 'criacao-prisma') + '.html';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export function Piece({
  art,
  aiMode,
  revise,
  close,
}: {
  art: Artifact;
  aiMode?: AIMode;
  revise?: () => void;
  close: () => void;
}) {
  const [slide, setSlide] = useState(0),
    [notice, setNotice] = useState(''),
    paper = useRef<HTMLElement>(null);
  const info = formats[art.tipo],
    slides = art.tipo === 'slides';
  return (
    <Dialog title="Ateliê de criações" className="piece-dialog" onDismiss={close}>
      <div className="piece-toolhead">
        <span className="studio-tag">
          <Icon name={info.icon} size={14} />
          {info.label}
        </span>
        <span>
          {aiMode ? 'Criado com IA · ' + aiModes[aiMode].label : 'Exemplo do estúdio · sem IA'}
        </span>
      </div>
      <article ref={paper} className={`piece-paper paper-${art.tipo} ink-${art.cor}`}>
        <header>
          <span className="paper-folio">
            ESTÚDIO PRISMA <i>/</i> {info.label}
          </span>
          <h2>{art.titulo}</h2>
          <p>{art.chamada}</p>
          <div className="paper-glyph" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </header>
        <div className="paper-blocks">
          {art.blocos.map((b, i) =>
            art.tipo === 'cartoes' ? (
              <details key={i}>
                <summary>
                  <span className="paper-index">{number(i + 1)}</span>
                  <b>{b.titulo}</b>
                  <span className="paper-flip" aria-hidden="true">
                    +
                  </span>
                </summary>
                <p>{b.texto}</p>
              </details>
            ) : (
              <section key={i} hidden={slides && i !== slide}>
                <span className="paper-index">
                  {slides ? 'SLIDE · ' : ''}
                  {number(i + 1)}
                </span>
                <h3>{b.titulo}</h3>
                <p>{b.texto}</p>
              </section>
            ),
          )}
        </div>
      </article>
      {slides && (
        <div className="piece-pager">
          <button
            className="ai-secondary"
            disabled={!slide}
            onClick={() => setSlide(slide - 1)}
            aria-label="Slide anterior"
          >
            <Icon name="left" />
          </button>
          <span aria-live="polite">
            Slide {slide + 1} de {art.blocos.length}
          </span>
          <button
            className="ai-secondary"
            disabled={slide + 1 === art.blocos.length}
            onClick={() => setSlide(slide + 1)}
            aria-label="Próximo slide"
          >
            <Icon name="right" />
          </button>
        </div>
      )}
      <div className="piece-actions">
        {revise && (
          <button className="ai-secondary" onClick={revise}>
            <Icon name="pencil" size={15} />
            Pedir nova versão
          </button>
        )}
        <button
          className="ai-primary"
          onClick={() => {
            if (paper.current) {
              downloadPaper(paper.current, art);
              setNotice('Arquivo HTML preparado. Ele abre sem internet.');
            }
          }}
        >
          <Icon name="download" size={16} />
          Baixar em HTML
        </button>
      </div>
      <p className="piece-notice" role="status">
        {notice ||
          (art.tipo === 'cartoes'
            ? 'Abra um cartão para conferir a resposta. O arquivo baixado também funciona assim.'
            : 'O arquivo inclui a obra inteira e pode ser lido ou impresso sem internet.')}
      </p>
    </Dialog>
  );
}
