import { useEffect, useState } from 'react';
import { getStage } from '../content';
import { Icon } from '../components/Marks';
import { EmptyState, StageSelect } from '../components/ReadingRoom';
import { navigate, type StageFilter } from '../navigation';
import type { ReadingState } from '../useReading';
import {
  areaIds,
  areas,
  catalog,
  formats,
  libraryHref,
  selectResources,
  type Area,
  type Format,
} from './catalog';

export function ResourceLibrary({
  detail,
  stage,
  reading,
  initialQuery = '',
  typeFilter = 'todos',
}: {
  detail: string;
  initialQuery?: string;
  typeFilter?: string;
  stage: StageFilter;
  reading: ReadingState;
}) {
  const area: Area | 'todas' = Object.hasOwn(areas, detail) ? (detail as Area) : 'todas';
  const format = Object.hasOwn(formats, typeFilter) ? (typeFilter as Format) : 'todos';
  const [query, setQuery] = useState(initialQuery);
  useEffect(() => setQuery(initialQuery), [initialQuery]);
  const selection = selectResources(area, stage, query),
    items = selection.filter((r) => format === 'todos' || r.format === format);
  function reset() {
    setQuery('');
    navigate(libraryHref());
  }
  return (
    <div className="resource-room portal-ui">
      <header className="portal-title">
        <span className="portal-kicker">BIBLIOTECA DIGITAL / SISTEMA PRISMA</span>
        <h1>
          Acervo multimídia<span>.</span>
        </h1>
        <p>Escolha o que estudar e como aprender: ler, assistir, experimentar ou praticar.</p>
        <a className="portal-inline" href="#/livros">
          <Icon name="book" size={15} /> Procurando o livro do seu ano? Conheça a coleção Expedições{' '}
          <Icon name="arrow" size={14} />
        </a>
      </header>
      <div className="resource-tools">
        <label className="search-field">
          <Icon name="search" size={17} />
          <span className="sr-only">Buscar no acervo multimídia</span>
          <input
            type="search"
            maxLength={160}
            placeholder="Busque um assunto ou material…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Área do acervo"
          value={area}
          onChange={(e) =>
            navigate(libraryHref(e.target.value as Area | 'todas', stage, query, format))
          }
        >
          <option value="todas">Todas as áreas</option>
          {areaIds.map((id) => (
            <option key={id} value={id}>
              {areas[id].label}
            </option>
          ))}
        </select>
        <StageSelect
          stage={stage}
          onChange={(v) => navigate(libraryHref(area, v, query, format))}
        />
      </div>
      <div className="resource-types" role="group" aria-label="Formato do material">
        {(['todos', ...Object.keys(formats)] as (Format | 'todos')[]).map((f) => (
          <button
            key={f}
            aria-pressed={format === f}
            onClick={() => navigate(libraryHref(area, stage, query, f))}
          >
            {f === 'todos' ? 'Todos' : formats[f].plural}{' '}
            <span>
              {f === 'todos' ? selection.length : selection.filter((r) => r.format === f).length}
            </span>
          </button>
        ))}
      </div>
      <div className="resource-caption">
        <h2>{area === 'todas' ? 'Todos os materiais' : areas[area].label}</h2>
        <span role="status">
          {items.length} de {catalog.length} materiais
        </span>
      </div>
      {items.length ? (
        <div className="resource-grid">
          {items.map((r) => (
            <a
              className={'resource-tile area-' + r.area}
              key={r.id}
              onClick={() =>
                history.replaceState(history.state, '', libraryHref(area, stage, query, format))
              }
              href={r.format === 'caderno' ? reading.resume(r.lesson) : r.href}
            >
              <div className="resource-flap">
                <span>
                  <Icon name={formats[r.format].icon} size={17} />
                  {formats[r.format].label}
                </span>
                <Icon name="diagonal" size={15} />
              </div>
              <div className="resource-copy">
                <small>
                  {r.subject} · {getStage(r.stage).name}
                </small>
                <h3>{r.title}</h3>
                <p>{r.blurb}</p>
                <span>
                  {r.format === 'caderno' && reading.shelf.progress[r.lesson]
                    ? reading.shelf.progress[r.lesson].done
                      ? 'Caderno concluído'
                      : 'Continuar leitura'
                    : r.info}
                </span>
              </div>
            </a>
          ))}
        </div>
      ) : (
        <EmptyState
          icon="search"
          title="Nenhum material nesta seleção."
          text="Tente outra palavra, etapa ou formato."
        >
          <button className="portal-button" onClick={reset}>
            Limpar seleção
          </button>
        </EmptyState>
      )}
    </div>
  );
}
