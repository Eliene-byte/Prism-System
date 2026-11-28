import { plan } from '../../shared/colecao/anuais/plano.mjs';
import { useEffect, useRef, useState } from 'react';
import { foldText, getBook, getLesson, getStage, matchesLesson, orderedLessons } from '../content';
import { labs, missions } from '../learning/experiments';
import { labHref, type StageFilter } from '../navigation';
import type { ReadingState, StudyNote } from '../useReading';
import { EmptyState, PageHeading, StageSelect } from './ReadingRoom';
import { Icon } from './Marks';
import { editions, bookHref, shortStage } from '../collection/catalog';
import type { EditionStudy } from '../collection/useEdition';
import PublicPack from './PublicPack';

export function SearchPanel({
  reading,
  onFollow,
}: {
  reading: ReadingState;
  onFollow: () => void;
}) {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);
  const results = orderedLessons.filter((l) => matchesLesson(l, query));
  const term = foldText(query.trim());
  const volumes =
    term.length < 2
      ? []
      : editions.flatMap((b) => {
          const outline = plan(b.id);
          // For a discipline/chapter query, take the reader to its first real folio.
          for (const area of outline.areas) {
            const chapter = area.chapters.find((ch) => foldText(ch.title).includes(term));
            const target = foldText(area.name).includes(term) ? area : chapter;
            if (target)
              return [
                {
                  b,
                  href: bookHref(b.id, 'pagina/' + target.first),
                  hint: `${area.name} · p. ${target.first}`,
                },
              ];
          }
          return foldText(
            `expedições livro ${b.title} ${b.focus} ${b.label} ${shortStage[b.stage]}`,
          ).includes(term)
            ? [{ b, href: bookHref(b.id), hint: `${outline.total} páginas` }]
            : [];
        });
  const online =
    term.length >= 2 &&
    foldText(
      'Prisma Online O que cabe em um pixel? fotografia RGB ciências tecnologia cores xícara gata Chelsea lupa',
    ).includes(term);
  const benches =
    term.length < 2
      ? []
      : Object.entries(labs).filter(([id, lab]) =>
          foldText(
            `laboratório ${lab.title} ${lab.subject} ${getStage(lab.stage).name} ${missions
              .filter((m) => m.lab === id)
              .map((m) => `${m.title} ${m.goal}`)
              .join(' ')}`,
          ).includes(term),
        );
  return (
    <div className="dialog-content">
      <h2>Buscar no material</h2>
      <label className="search-field dialog-search">
        <Icon name="search" size={18} />
        <span className="sr-only">Buscar aula, disciplina ou laboratório</span>
        <input
          ref={input}
          type="search"
          placeholder="Busque aula, disciplina ou laboratório…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <span className="results-count" role="status">
        {results.length} {results.length === 1 ? 'caderno encontrado' : 'cadernos encontrados'}
        {volumes.length > 0 && ` · ${volumes.length} livro(s) por ano`}
        {online && ' · 1 material Prisma Online'}
        {benches.length > 0 &&
          ` · ${benches.length} ${benches.length === 1 ? 'laboratório' : 'laboratórios'}`}
      </span>
      <div className="search-results">
        {results.map((lesson) => {
          const book = getBook(lesson.id);
          return (
            <a
              key={lesson.id}
              href={reading.resume(lesson.id)}
              onClick={onFollow}
              className={`tone-${book.tone}`}
            >
              <span className="result-icon">
                <Icon name="book" size={20} />
              </span>
              <span>
                <strong>{lesson.title}</strong>
                <small>
                  {book.discipline} · {getStage(lesson.stage).name}
                </small>
              </span>
              <Icon name="arrow" size={16} />
            </a>
          );
        })}
        {volumes.map(({ b, href, hint }) => (
          <a key={b.id} href={href} onClick={onFollow}>
            <span className="result-icon">
              <Icon name="books" size={20} />
            </span>
            <span>
              <strong>{b.title}</strong>
              <small>
                Livro · {shortStage[b.stage]} · {b.label} · {hint}
              </small>
            </span>
            <Icon name="arrow" size={16} />
          </a>
        ))}
        {online && (
          <a href="#/prisma-online" onClick={onFollow} className="tone-sage">
            <span className="result-icon">
              <Icon name="book" size={20} />
            </span>
            <span>
              <strong>O que cabe em um pixel?</strong>
              <small>Prisma Online · Ciências e Tecnologia · Fundamental II</small>
            </span>
            <Icon name="arrow" size={16} />
          </a>
        )}
        {benches.map(([id, lab]) => (
          <a href={labHref(id)} onClick={onFollow} key={id} className="tone-sage">
            <span className="result-icon">
              <Icon name="flask" size={20} />
            </span>
            <span>
              <strong>{lab.title}</strong>
              <small>Laboratório · {getStage(lab.stage).name}</small>
            </span>
            <Icon name="arrow" size={16} />
          </a>
        ))}
      </div>
      <a
        className="portal-inline search-catalog"
        href={
          '#/acervo' +
          (query.trim() ? '?busca=' + encodeURIComponent(query.trim().slice(0, 160)) : '')
        }
        onClick={onFollow}
      >
        <Icon name="layers" size={15} /> Buscar também em filmes e práticas{' '}
        <Icon name="arrow" size={14} />
      </a>
      {!online && !results.length && !benches.length && !volumes.length && (
        <div className="empty-search">
          <p>Nenhum caderno ou laboratório com esse termo. Experimente “folhas” ou “matemática”.</p>
          <button
            className="text-link"
            onClick={() => {
              setQuery('');
              input.current?.focus();
            }}
          >
            Limpar busca
          </button>
        </div>
      )}
    </div>
  );
}

export function Notes({
  reading,
  onEdit,
}: {
  reading: ReadingState;
  onEdit: (note?: StudyNote) => void;
}) {
  const [query, setQuery] = useState('');
  const searching = reading.shelf.notes.length > 0 && !!query.trim();
  const notes = reading.shelf.notes.filter((n) =>
    foldText(`${n.title} ${n.body}`).includes(foldText(query.trim())),
  );
  return (
    <div>
      <PageHeading
        kicker="CADERNO PESSOAL"
        title="Minhas anotações"
        description="Guarde suas perguntas, hipóteses e descobertas em um só lugar."
      >
        <button className="btn btn-green" onClick={() => onEdit()}>
          <Icon name="plus" size={16} /> Nova anotação
        </button>
      </PageHeading>
      {reading.shelf.notes.length > 0 && (
        <div className="notes-search">
          <label className="search-field">
            <Icon name="search" size={17} />
            <span className="sr-only">Buscar nas anotações</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar nas anotações"
            />
          </label>
          <span className="available-count">
            {notes.length} {notes.length === 1 ? 'anotação' : 'anotações'}
          </span>
        </div>
      )}
      {notes.length ? (
        <div className="note-grid">
          {notes.map((note) => (
            <button key={note.id} className="written-note" onClick={() => onEdit(note)}>
              <span className="note-date">
                <Icon name="pencil" size={14} />
                {new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' }).format(
                  note.updated,
                )}
              </span>
              <h2>{note.title}</h2>
              <p>{note.body}</p>
              <span className="note-source">
                <Icon name="book" size={14} />
                {note.lessonId ? getLesson(note.lessonId).title : 'Anotação livre'}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          icon="notes"
          title={searching ? 'Nenhuma anotação encontrada.' : 'A primeira página é sua.'}
          text={
            searching
              ? 'Tente uma palavra diferente no título ou no texto.'
              : 'Escreva uma pergunta antes de começar a aula ou use “Anotar” enquanto estuda.'
          }
        >
          <button className="btn btn-outline" onClick={() => (searching ? setQuery('') : onEdit())}>
            {searching ? 'Limpar busca' : 'Escrever minha primeira anotação'}
          </button>
        </EmptyState>
      )}
    </div>
  );
}

export function NoteEditor({
  reading,
  note,
  lessonId,
  onClose,
}: {
  reading: ReadingState;
  note?: StudyNote;
  lessonId: string;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(note?.title || ''),
    [body, setBody] = useState(note?.body || ''),
    [source, setSource] = useState(note?.lessonId || lessonId),
    [confirm, setConfirm] = useState(false);
  return (
    <form
      className="dialog-content form-stack"
      onSubmit={(event) => {
        event.preventDefault();
        if (!title.trim() || !body.trim()) return;
        reading.saveNote({ title: title.trim(), body: body.trim(), lessonId: source }, note?.id);
        onClose();
      }}
    >
      <div className="section-eyebrow">
        <span /> CADERNO PESSOAL
      </div>
      <h2>{note ? 'Editar anotação' : 'Nova anotação'}</h2>
      <label>
        Título
        <input
          maxLength={90}
          required
          value={title}
          placeholder="O que você quer registrar?"
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        Caderno relacionado
        <select value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="">Anotação livre</option>
          {orderedLessons.map((l) => (
            <option key={l.id} value={l.id}>
              {l.title}
            </option>
          ))}
        </select>
      </label>
      <div className="form-field">
        <label htmlFor="note-body">Minha anotação</label>
        <textarea
          id="note-body"
          rows={6}
          maxLength={10000}
          required
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Escreva com as suas palavras…"
        />
      </div>
      {confirm ? (
        <div className="delete-confirm">
          <strong>Excluir esta anotação?</strong>
          <p>O texto será removido deste navegador.</p>
          <button type="button" className="btn btn-outline" onClick={() => setConfirm(false)}>
            Manter
          </button>{' '}
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              if (note) reading.deleteNote(note.id);
              onClose();
            }}
          >
            Sim, excluir
          </button>
        </div>
      ) : (
        <div className="form-actions">
          {note ? (
            <button
              type="button"
              className="text-link delete-action"
              onClick={() => setConfirm(true)}
            >
              <Icon name="trash" size={15} /> Excluir
            </button>
          ) : (
            <button type="button" className="text-link" onClick={onClose}>
              Cancelar
            </button>
          )}
          <button className="btn btn-green" disabled={!title.trim() || !body.trim()} type="submit">
            Salvar anotação <Icon name="check" size={16} />
          </button>
        </div>
      )}
    </form>
  );
}

export function Profile({
  reading,
  study,
  onClose,
}: {
  reading: ReadingState;
  study: EditionStudy;
  onClose: () => void;
}) {
  const [name, setName] = useState(reading.shelf.profile.name),
    [stage, setStage] = useState<StageFilter>(reading.shelf.profile.stage);
  return (
    <form
      className="dialog-content form-stack"
      onSubmit={(e) => {
        e.preventDefault();
        reading.saveProfile(name, stage);
        onClose();
      }}
    >
      <div className="section-eyebrow">
        <span /> PERFIL NESTE DISPOSITIVO
      </div>
      <h2>Meu espaço de estudo</h2>
      <p className="field-intro">
        Não é preciso criar uma conta. Você pode usar um apelido e escolher a etapa exibida na sua
        mesa.
      </p>
      <label>
        Como quer ser chamado?
        <input
          maxLength={40}
          value={name}
          placeholder="Estudante"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="form-label">
        Minha etapa
        <StageSelect stage={stage} onChange={setStage} />
      </div>
      <div className="profile-year">
        <strong>Minha mesa por ano</strong>
        <p>
          {study.selected
            ? `${study.selected.label} · ${study.selected.title}`
            : 'Mesa geral, sem ano escolhido.'}
        </p>
        <a className="text-link" href="#/livros" onClick={onClose}>
          Escolher ou trocar meu ano <Icon name="arrow" size={14} />
        </a>
      </div>
      <a href="#/educador" className="text-link" onClick={onClose}>
        Consultar ficha do estudo individual <Icon name="arrow" size={14} />
      </a>
      <PublicPack />
      <p className="local-notice">
        <Icon name="monitor" size={15} /> Estas preferências ficam apenas neste navegador.
      </p>
      <div className="form-actions">
        <button type="button" className="text-link" onClick={onClose}>
          Cancelar
        </button>
        <button className="btn btn-green" type="submit">
          Salvar preferências <Icon name="check" size={15} />
        </button>
      </div>
    </form>
  );
}
