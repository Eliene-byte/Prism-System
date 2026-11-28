import { AnnualIndex, AnnualProgress, default as AnnualReader } from './AnnualReader';
import { SaveResponse } from './Notebook';
import { plan, locate } from '../../shared/colecao/anuais/plano.mjs';
import { useEffect, useState } from 'react';
import volumes from '../../shared/colecao/volumes.json' with { type: 'json' };
import workshops from '../../shared/colecao/oficinas.json' with { type: 'json' };
import images from '../../shared/colecao/pranchas.json' with { type: 'json' };
import { Icon } from '../components/Marks';
import { stages } from '../content';
import { navigate, type StageFilter } from '../navigation';
import {
  bookHref,
  coverSrc,
  editions,
  editionNo,
  getEdition,
  hasGames,
  modes,
  shortStage,
  type Edition,
} from './catalog';
import type { EditionStudy } from './useEdition';
import { YearOptions } from './YearOptions';
import { Games } from './Games';
import { Bench } from './Bench';
import Dialog from '../components/Dialog';
import { Voice } from './Voice';
import './books.css';
const book = (e: Edition) => volumes[e.id as keyof typeof volumes];
const plate = (id: string) => images[id as keyof typeof images];
const number = (n: number) => String(n).padStart(2, '0');
function Credit({ id }: { id: string }) {
  const p = plate(id);
  return (
    <div className="ed-credit">
      <strong>{p.title}</strong>
      <p>
        {p.credit} · {p.collection}. {p.change} Na capa, o enquadramento pode variar.
      </p>
      <div>
        <a href={p.source}>Ficha de origem</a> · <a href={p.file}>Arquivo da edição</a> ·{' '}
        <a href={p.rights}>Registro dos direitos</a> · <a href={p.licenseUrl}>{p.license}</a>
      </div>
    </div>
  );
}
function PlateViewer({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const p = plate(id);
  return (
    <>
      <button className="ed-plate-trigger" onClick={() => setOpen(true)}>
        <Icon name="search" size={15} />
        Examinar imagem inteira
      </button>
      {open && (
        <Dialog
          title="Prancha da coleção"
          onDismiss={() => setOpen(false)}
          className="edition-figure-dialog"
        >
          <div className="edition-ui dialog-content">
            <span className="ed-eyebrow">ARQUIVO VISUAL / PRISMA</span>
            <h2>{p.title}</h2>
            <figure>
              <img src={coverSrc(id)} alt={p.alt} width={p.width} height={p.height} />
              <figcaption>{p.alt}</figcaption>
            </figure>
            <Credit id={id} />
          </div>
        </Dialog>
      )}
    </>
  );
}
function Download({ e }: { e: Edition }) {
  return (
    <a
      className="ed-button light"
      href={'/livros/' + e.id + '.pdf'}
      download={'Prisma-' + e.id + '.pdf'}
    >
      <Icon name="download" size={16} />
      Baixar livro em PDF
    </a>
  );
}
function LegacyProgress({ e, study }: { e: Edition; study: EditionStudy }) {
  const m = study.mark(e.id);
  return (
    <div className="ed-progress">
      <span>
        <b>{m.done.length}</b> de 4 oficinas complementares concluídas
        {m.project ? ' · projeto registrado' : ''}
      </span>
      <progress
        value={m.done.length}
        max={4}
        aria-label={'Oficinas complementares de ' + e.title}
      />
    </div>
  );
}
function Cover({ e, small = false }: { e: Edition; small?: boolean }) {
  return (
    <div
      className={'ed-cover ' + e.stage + (small ? ' small' : '')}
      aria-hidden="true"
      data-plate={e.cover}
    >
      <div className="ed-binding" />
      <img src={coverSrc(e.cover)} alt="" loading={small ? 'lazy' : 'eager'} />
      <span className="cover-head">
        PRISMA <i /> EXPEDIÇÕES
      </span>
      <span className="cover-imprint">
        {e.label} <i /> Vol. {editionNo(e)}
      </span>
      <span className="cover-number">{editionNo(e)}</span>
    </div>
  );
}
function YearPicker({ study }: { study: EditionStudy }) {
  const [pick, setPick] = useState(study.selected?.id || '');
  return (
    <form
      className="ed-picker"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (getEdition(pick)) {
          study.choose(pick);
          navigate(bookHref(pick));
        }
      }}
    >
      <label>
        Qual é o seu ano?
        <select value={pick} required onChange={(ev) => setPick(ev.target.value)}>
          <option value="">Selecione um nível, ano ou série</option>
          <YearOptions />
        </select>
      </label>
      <button className="ed-button" disabled={!pick}>
        Estudar neste ano <Icon name="arrow" size={16} />
      </button>
    </form>
  );
}
function Shelf({ study, stage }: { study: EditionStudy; stage: StageFilter }) {
  const visible = stages.filter((s) => stage === 'all' || s.id === stage);
  return (
    <div className="edition-ui shelf-room">
      <header className="series-hero">
        <div>
          <span className="ed-eyebrow">
            <i />
            ACERVO EDITORIAL · SISTEMA PRISMA
          </span>
          <h1>
            Coleção <em>Expedições</em>
          </h1>
          <p>
            Um livro para cada ano: histórias ilustradas na infância, cinco matérias no Fundamental
            e estudos de caso no Médio. A leitura cresce com o estudante.
          </p>
          <div className="series-count">
            <b>17</b> volumes <i /> <b>4</b> etapas <i />{' '}
            {editions.reduce((sum, b) => sum + plan(b.id).total, 0).toLocaleString('pt-BR')} páginas
            · Tela e PDF
          </div>
          <a
            className="ed-text collection-download"
            download="Expedicoes-Prisma-17-livros.zip"
            href="/livros/expedicoes-prisma.zip"
          >
            <Icon name="download" size={16} />
            Baixar os 17 livros (ZIP)
          </a>
          <small className="zip-note">Com conexão · ou baixe cada PDF na ficha do livro.</small>
        </div>
        <div className="series-art" aria-hidden="true">
          <img src={coverSrc('patos')} alt="" />
          <span>
            GRAVURA / GOYŌ HASHIGUCHI <b>01 / 20</b>
          </span>
        </div>
      </header>
      <section className="shelf-choose">
        <div>
          <span className="ed-eyebrow">MINHA MESA</span>
          <h2>Aprender no seu ritmo</h2>
          <p>
            A escolha adapta sua mesa de estudos. Você ainda pode consultar todos os outros livros.
          </p>
        </div>
        <YearPicker key={study.selected?.id || 'geral'} study={study} />
        {(study.selected || study.preference === 'geral') && (
          <div className="picker-actions">
            {study.selected && (
              <button
                className="ed-text"
                onClick={() => {
                  study.choose('geral');
                  navigate('#/inicio');
                }}
              >
                Voltar à mesa sem ano
              </button>
            )}
            {study.schoolYear && study.preference !== '' && (
              <button
                className="ed-text"
                onClick={() => {
                  study.choose('');
                  navigate('#/inicio');
                }}
              >
                Seguir o ano da turma · {study.schoolYear.label}
              </button>
            )}
          </div>
        )}
      </section>
      <div className="ed-section-head">
        <div>
          <span className="ed-eyebrow">CATÁLOGO / EDIÇÃO 02</span>
          <h2>Livros por ano</h2>
        </div>
        <span>
          {stage === 'all' ? 17 : editions.filter((b) => b.stage === stage).length} volumes
        </span>
      </div>
      <nav className="ed-filters" aria-label="Etapas dos livros">
        {[{ id: 'all', name: 'Todas as etapas' }, ...stages].map((s) => (
          <a
            key={s.id}
            href={s.id === 'all' ? '#/livros' : '#/livros?etapa=' + s.id}
            aria-current={s.id === stage ? 'page' : undefined}
          >
            {s.name}
          </a>
        ))}
      </nav>
      {visible.map((s) => (
        <section key={s.id} className="ed-row">
          <header>
            <span>{s.number}</span>
            <div>
              <h3>{s.fullName}</h3>
              <p>{modes[s.id].name}</p>
            </div>
          </header>
          <div className="edition-grid">
            {editions
              .filter((b) => b.stage === s.id)
              .map((b) => (
                <a className="edition-card" href={bookHref(b.id)} key={b.id}>
                  <Cover e={b} small />
                  <div>
                    <span className="ed-eyebrow">
                      {b.label}
                      {study.selected?.id === b.id ? ' · MEU ANO' : ''}
                    </span>
                    <h4>{b.title}</h4>
                    <p>{b.focus}</p>
                    <small className="edition-length">
                      {plan(b.id).total} páginas · {plan(b.id).count} capítulos
                    </small>
                    <span className="card-foot">
                      Consultar livro <Icon name="arrow" size={14} />
                    </span>
                  </div>
                </a>
              ))}
          </div>
        </section>
      ))}
      <p className="edition-colophon">
        Atividades Prisma e trechos literários com fonte identificada. Os níveis da Educação
        Infantil organizam a coleção, não são uma tabela obrigatória de idades. Os percursos por
        matéria não equivalem a uma certificação de cobertura curricular. Na abertura:{' '}
        <i>Patos na água</i>, de Goyō Hashiguchi, na adaptação CC0 do Twenty Twenty-Two.
      </p>
    </div>
  );
}
function TopLine({ e, home = false }: { e: Edition; home?: boolean }) {
  return (
    <nav className="ed-topline" aria-label="Navegação da coleção">
      <a href="#/livros">
        <Icon name="back" size={15} />
        {home ? 'Trocar de ano' : 'Todos os livros'}
      </a>
      <span>
        {shortStage[e.stage]} <i /> {e.label}
      </span>
      {home && (
        <a href="#/inicio/portal">
          Portal completo <Icon name="diagonal" size={13} />
        </a>
      )}
    </nav>
  );
}
function Opening({ e, study, home = false }: { e: Edition; study: EditionStudy; home?: boolean }) {
  const b = book(e),
    mode = modes[e.stage],
    mark = study.mark(e.id),
    dest = study.resume(e),
    early = e.stage === 'infantil';
  return (
    <div className={'edition-ui volume-room edition-' + e.stage + (home ? ' ed-home' : '')}>
      <TopLine e={e} home={home} />
      <header className="volume-hero">
        <div className="volume-copy">
          <span className="ed-eyebrow">
            <i />
            {home ? 'MINHA MESA' : 'COLEÇÃO EXPEDIÇÕES'} / {mode.name}
          </span>
          <div className="volume-flag">
            {shortStage[e.stage]} <span>·</span> {e.label}
          </div>
          <h1>{e.title}</h1>
          <p>{home ? mode.intro : b.intro}</p>
          <div className="annual-spec">
            <strong>{plan(e.id).total} páginas</strong>
            <span>·</span>
            {early
              ? '4 histórias ilustradas'
              : `${plan(e.id).areas.length} matérias · ${plan(e.id).count} capítulos`}
          </div>
          <div className="ed-actions">
            <a className="ed-button" href={bookHref(e.id, dest)}>
              <Icon name="book" size={17} />
              {mark.page ? 'Continuar leitura' : mode.action}
            </a>
            {hasGames(e) && (
              <a className="ed-button play" href={bookHref(e.id, 'brincar')}>
                <Icon name="sprout" size={17} />
                Brincar agora
              </a>
            )}
            {!hasGames(e) && (
              <a className="ed-button light" href={bookHref(e.id, 'bancada')}>
                <Icon name="flask" size={16} />
                Testar um modelo
              </a>
            )}
          </div>
        </div>
        <div className="cover-frame">
          <Cover e={e} />
          <PlateViewer id={e.cover} />
        </div>
      </header>
      {study.selected?.id !== e.id && (
        <div className="adopt-book">
          <span>
            <b>Você está consultando o {e.label}.</b> Abrir um livro não troca seu ano.
          </span>
          <button className="ed-button light" onClick={() => study.choose(e.id)}>
            Usar este ano na minha mesa
          </button>
        </div>
      )}
      {early && (
        <section className="welcome-band">
          <span className="welcome-symbol">
            <Icon name="voice" size={27} />
          </span>
          <div>
            <h2>Olá, vamos brincar?</h2>
            <p>Você pode apontar, tocar ou pedir ajuda. Não tem pressa.</p>
          </div>
          <Voice clip="boas-vindas" label="Ouvir boas-vindas" />
        </section>
      )}
      <div className="ed-index-grid">
        <div>
          <AnnualIndex e={e} study={study} />
          <details className="ed-disclosure legacy-sections">
            <summary>Oficinas da primeira edição · 4 percursos extras</summary>
            <section className="ed-index">
              <div className="ed-section-head">
                <div>
                  <span className="ed-eyebrow">CADERNO COMPLEMENTAR / EDIÇÃO 01</span>
                  <h2>Oficinas e ateliês</h2>
                </div>
              </div>
              <ol>
                {b.chapters.map((c, i) => (
                  <li key={c.title}>
                    <a href={bookHref(e.id, i + 1)}>
                      <span className="chapter-n">{number(i + 1)}</span>
                      <span>
                        <small>{c.area}</small>
                        <strong>{c.title}</strong>
                      </span>
                      {mark.done.includes(i + 1) ? (
                        <span className="ed-complete">
                          <Icon name="check" />
                          <span className="sr-only">Concluído</span>
                        </span>
                      ) : (
                        <Icon name="right" size={15} />
                      )}
                    </a>
                  </li>
                ))}
              </ol>
              <LegacyProgress e={e} study={study} />
              <a className="ed-text" href={bookHref(e.id, study.resumeLegacy(e))}>
                Retomar caderno complementar <Icon name="arrow" size={15} />
              </a>
            </section>
          </details>
          <a className="index-project" href={bookHref(e.id, 'projeto')}>
            <Icon name="flag" size={20} />
            <span>
              <small>Projeto final</small>
              <strong>{b.project.title}</strong>
            </span>
            <Icon name="right" size={15} />
          </a>
        </div>
        <aside className="volume-side">
          <span className="ed-eyebrow">FICHA DE LEITURA</span>
          <h2>{mode.name}</h2>
          <p>{mode.intro}</p>
          <AnnualProgress e={e} study={study} />
          {hasGames(e) && e.stage !== 'infantil' && (
            <a className="ed-text" href={bookHref(e.id, 'bancada')}>
              <Icon name="flask" />
              Testar um modelo
            </a>
          )}
          <Download e={e} />
          <small>
            Livro integral · {plan(e.id).total} páginas.{' '}
            {early
              ? 'Histórias para brincar com um adulto.'
              : `${plan(e.id).total / 5} páginas por matéria, em cinco capítulos.`}{' '}
            O projeto fecha o livro; as oficinas extras ficam na plataforma.
          </small>
          {home && (
            <a className="ed-text" href={bookHref(e.id)}>
              Abrir ficha do livro <Icon name="arrow" size={15} />
            </a>
          )}
        </aside>
      </div>
      <details className="ed-disclosure">
        <summary>Créditos e descrição da imagem de capa</summary>
        <p>{plate(e.cover).alt}</p>
        <Credit id={e.cover} />
      </details>
    </div>
  );
}
function PlateLab({ e }: { e: Edition }) {
  const b = book(e),
    p = plate(b.plate);
  return (
    <section className="plate-lab">
      <div>
        <span className="ed-eyebrow">CADERNO VISUAL · SEGUNDA PRANCHA</span>
        <h2>{p.title}</h2>
        <p>{b.look}</p>
      </div>
      <figure>
        <img src={coverSrc(b.plate)} alt={p.alt} width={p.width} height={p.height} loading="lazy" />
        <figcaption>{p.credit}</figcaption>
      </figure>
      <details className="ed-disclosure">
        <summary>Fonte e direitos da prancha</summary>
        <Credit id={b.plate} />
      </details>
    </section>
  );
}
function Atelier({ e, n }: { e: Edition; n: number }) {
  const w = workshops[e.id as keyof typeof workshops][n - 1];
  return (
    <section className="chapter-atelier">
      <span className="ed-eyebrow">ATELIÊ DO CAPÍTULO {number(n)}</span>
      <h2>{w.title}</h2>
      <p>{w.document}</p>
      <ul className="clue-strip" aria-label="Pistas do ateliê">
        {w.clues.map((s, i) => (
          <li key={s}>
            <small>Pista {i + 1}</small>
            <strong>{s}</strong>
          </li>
        ))}
      </ul>
      <h3>{e.stage === 'infantil' ? 'Experimentem juntos' : 'Uma nova situação'}</h3>
      <p>{w.question}</p>
      <details className="ed-disclosure">
        <summary>
          {e.stage === 'infantil' ? 'Pista para o adulto' : 'Conferir o raciocínio do ateliê'}
        </summary>
        <p>{w.answer}</p>
      </details>
      <p className="atelier-extend">
        <b>Experimente também.</b> {w.extend}
      </p>
    </section>
  );
}
function Chapter({ e, n, study }: { e: Edition; n: number; study: EditionStudy }) {
  const b = book(e),
    c = b.chapters[n - 1],
    mode = modes[e.stage],
    early = e.stage === 'infantil',
    done = study.mark(e.id).done.includes(n);
  useEffect(() => {
    study.visit(e.id, n);
  }, [e.id, n]);
  return (
    <div className={'edition-ui chapter-room edition-' + e.stage}>
      <a className="ed-back" href={bookHref(e.id)}>
        <Icon name="back" size={16} />
        {e.title} · Sumário
      </a>
      <header className="chapter-head">
        <span className="ed-eyebrow">
          {e.label} / Caderno complementar · {mode.read}
        </span>
        <p className="chapter-tag">
          Capítulo {number(n)} <i /> {c.area}
        </p>
        <h1>{c.title}</h1>
      </header>
      <div className="chapter-layout">
        <div className="chapter-main">
          {n === 1 && (
            <div className="chapter-source">
              <img src={coverSrc(e.cover)} alt={plate(e.cover).alt} />
              <PlateViewer id={e.cover} />
            </div>
          )}
          <section className="chapter-reading" aria-label={mode.read}>
            {c.read.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </section>
          <section className="chapter-task">
            <Icon name={mode.icon} size={24} />
            <div>
              <span className="ed-eyebrow">PRÁTICA {number(n)}</span>
              <h2>{mode.do}</h2>
              <p>{c.task}</p>
            </div>
          </section>
          {early ? (
            <details className="ed-disclosure mediation">
              <summary>{mode.review}</summary>
              <p>
                <b>{c.question}</b>
              </p>
              <p>{c.answer}</p>
            </details>
          ) : (
            <section className="ed-review">
              <span className="ed-eyebrow">RETOME O RACIOCÍNIO</span>
              <h2>{mode.review}</h2>
              <p>{c.question}</p>
              <SaveResponse
                study={study}
                e={e}
                section={String(n)}
                label={e.stage === 'medio' ? 'Minha justificativa' : 'Meu registro'}
              />
              <details className="ed-disclosure">
                <summary>Comparar com a resposta comentada</summary>
                <p>{c.answer}</p>
              </details>
            </section>
          )}
          <Atelier e={e} n={n} />
          {n === 2 && <PlateLab e={e} />}
          <div className="chapter-end">
            <button
              className="ed-button light"
              aria-pressed={done}
              onClick={() => study.toggle(e.id, n)}
            >
              <Icon name="check" />
              {done ? 'Concluído · desmarcar' : 'Marcar capítulo como concluído'}
            </button>
            <a className="ed-button" href={bookHref(e.id, n === 4 ? 'projeto' : n + 1)}>
              {n === 4 ? 'Ir ao projeto final' : 'Próximo capítulo'} <Icon name="arrow" />
            </a>
          </div>
        </div>
        <aside className="chapter-rail">
          <span className="ed-eyebrow">OFICINAS COMPLEMENTARES</span>
          <h2>{e.title}</h2>
          <nav aria-label="Oficinas da primeira edição">
            {b.chapters.map((u, i) => (
              <a
                key={u.title}
                aria-current={i + 1 === n ? 'page' : undefined}
                href={bookHref(e.id, i + 1)}
              >
                <b>{number(i + 1)}</b>
                {u.title}
              </a>
            ))}
          </nav>
          <LegacyProgress e={e} study={study} />
          {hasGames(e) && (
            <a className="ed-button play" href={bookHref(e.id, 'brincar')}>
              <Icon name="sprout" />
              Ir brincar
            </a>
          )}
          {e.stage !== 'infantil' && (
            <a className="ed-button light" href={bookHref(e.id, 'bancada')}>
              <Icon name="flask" />
              Bancada do ano
            </a>
          )}
          <Download e={e} />
        </aside>
      </div>
    </div>
  );
}
function Project({ e, study }: { e: Edition; study: EditionStudy }) {
  const b = book(e),
    early = e.stage === 'infantil',
    done = study.mark(e.id).project;
  return (
    <div className={'edition-ui project-room edition-' + e.stage}>
      <a className="ed-back" href={bookHref(e.id)}>
        <Icon name="back" size={16} />
        Voltar ao sumário
      </a>
      <header className="chapter-head">
        <span className="ed-eyebrow">PROJETO FINAL · {e.label}</span>
        <p className="chapter-tag">{e.title}</p>
        <h1>{b.project.title}</h1>
      </header>
      <div className="project-layout">
        <div>
          <h2>{early ? 'Para fazer juntos' : 'Da leitura à produção'}</h2>
          <ol className="project-steps">
            {b.project.steps.map((s, i) => (
              <li key={s}>
                <b>{number(i + 1)}</b>
                <p>{s}</p>
              </li>
            ))}
          </ol>
          <h2>{early ? 'Memória do encontro' : 'Revisão do projeto'}</h2>
          <p>
            {early
              ? 'Que gesto, escolha ou pausa da criança ajudou você a conduzir o encontro? Isso vale mais do que terminar depressa.'
              : 'O produto responde à pergunta? Mostra uma evidência dos capítulos? Alguém que não participou consegue entender sua conclusão?'}
          </p>
          <SaveResponse
            study={study}
            e={e}
            section="projeto"
            label={early ? 'Registro opcional do adulto' : 'Meu registro de projeto'}
          />
          <div className="ed-actions">
            <button className="ed-button" aria-pressed={done} onClick={() => study.project(e.id)}>
              <Icon name="check" />
              {done ? 'Projeto registrado · desmarcar' : 'Registrar projeto realizado'}
            </button>
            <Download e={e} />
          </div>
        </div>
        <aside className="project-aside">
          <span className="ed-eyebrow">GLOSSÁRIO DE BOLSO</span>
          <h2>Palavras para levar</h2>
          {b.lexicon.map((x) => (
            <p key={x}>
              <b>{x.split(': ')[0]}</b>
              <br />
              {x.split(': ')[1]}
            </p>
          ))}
          <AnnualProgress e={e} study={study} />
        </aside>
      </div>
      <PlateLab e={e} />
    </div>
  );
}
export default function Books({
  detail,
  stage,
  study,
  home = false,
}: {
  detail: string;
  stage: StageFilter;
  study: EditionStudy;
  home?: boolean;
}) {
  const [id, part, num, ...excess] = detail.split('/'),
    e = home ? study.selected : getEdition(id);
  let view;
  if (!id && !home) view = <Shelf study={study} stage={stage} />;
  else if (
    !e ||
    (!home &&
      (excess.length > 0 ||
        (part === 'pagina'
          ? !/^[1-9]\d{0,2}$/.test(num || '') || !locate(id, Number(num))
          : num !== undefined ||
            (part && !['1', '2', '3', '4', 'brincar', 'bancada', 'projeto'].includes(part))))) ||
    (e && part === 'brincar' && !hasGames(e)) ||
    (e?.stage === 'infantil' && part === 'bancada')
  )
    view = (
      <section className="edition-ui">
        <h1>Página não encontrada nesta coleção.</h1>
        <a className="ed-button" href="#/livros">
          Consultar os 17 volumes
        </a>
      </section>
    );
  else if (!part || home) view = <Opening key={e.id} e={e} study={study} home={home} />;
  else if (part === 'pagina')
    view = <AnnualReader key={e.id} e={e} study={study} n={Number(num)} />;
  else if (part === 'bancada') view = <Bench key={e.id} edition={e} />;
  else if (part === 'brincar') view = <Games key={e.id} edition={e} />;
  else if (part === 'projeto') view = <Project key={e.id} e={e} study={study} />;
  else view = <Chapter key={e.id + part} e={e} study={study} n={Number(part)} />;
  return (
    <>
      {view}
      {!study.persistent && (
        <p role="status" className="edition-colophon">
          Não foi possível gravar no navegador. Os registros desta coleção ficam só nesta sessão.
        </p>
      )}
    </>
  );
}
