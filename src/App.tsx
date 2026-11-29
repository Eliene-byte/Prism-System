import { AISettings } from './assistant/AIChooser';
import { plan as annualPlan } from '../shared/colecao/anuais/plano.mjs';
import { Fragment, lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { getLesson, lessons, stages } from './content';
import { areaHref, pageNames, useRoute, type Route, type View } from './navigation';
import { useReading, type ReadingState, type StudyNote } from './useReading';
import { Brand, Icon, type IconName } from './components/Marks';
import Dialog from './components/Dialog';
import { useEdition } from './collection/useEdition';
import { bookHref, getEdition } from './collection/catalog';
import { useAtlas } from './learning/useAtlas';
import { Pathway } from './components/Pathway';
import { FieldLab } from './components/FieldLab';
import { Educator } from './components/Educator';
import { Desk } from './components/StudyDesk';
import { Activities, Library, Reader } from './components/ReadingRoom';
import { NoteEditor, Notes, Profile, SearchPanel } from './components/StudyTools';

import { api, materials, schoolHref, type User } from './school/model';
const Books = lazy(() => import('./collection/Books'));
const IndependentStudy = lazy(() => import('./portal/IndependentStudy'));
const ResourceLibrary = lazy(() =>
  import('./portal/ResourceLibrary').then((m) => ({ default: m.ResourceLibrary })),
);
const FilmRoom = lazy(() => import('./portal/Film').then((m) => ({ default: m.FilmRoom })));
const PrismaOnline = lazy(() => import('./material/PrismaOnline'));
// An old tab without a pack may request a chunk retired by a deployment. Do
// not leave a blank page or reload in a loop. Recovery is a deliberate reload
// of the same URL, not a redirect or a replay of anything the person typed.
const AssistantRoom = lazy(() =>
  import('./assistant/AssistantRoom').catch(() => ({ default: ChatLoadNotice })),
);
function ChatLoadNotice() {
  return (
    <main className="chat-load-notice">
      <Brand />
      <h1>O Chat Prisma não carregou.</h1>
      <p>
        Isso pode acontecer após uma atualização ou se a conexão cair. Com internet, recarregue para
        abrir o chat desta versão da plataforma.
      </p>
      <div>
        <button type="button" className="btn btn-green" onClick={() => window.location.reload()}>
          Recarregar o chat
        </button>
        <a className="text-link" href={areaHref('inicio')}>
          Voltar ao portal
        </a>
      </div>
    </main>
  );
}
const TrailRoom = lazy(() => import('./trail/TrailRoom'));
const SchoolRoom = lazy(() => import('./school/SchoolRoom'));

const destinations: {
  view: Exclude<View, 'aula'>;
  label: string;
  icon: IconName;
}[] = [
  { view: 'inicio', label: 'Mesa de estudos', icon: 'desk' },
  { view: 'estudo-livre', label: 'Estudo livre', icon: 'sprout' },
  { view: 'escola', label: 'Escola conectada', icon: 'school' },
  { view: 'livros', label: 'Livros por ano', icon: 'book' },
  { view: 'acervo', label: 'Acervo multimídia', icon: 'layers' },
  { view: 'cadernos', label: 'Meus cadernos', icon: 'books' },
  { view: 'prisma-online', label: 'Prisma Online', icon: 'book' },
  { view: 'laboratorios', label: 'Laboratórios', icon: 'flask' },
  { view: 'atividades', label: 'Atividades', icon: 'practice' },
  { view: 'percurso', label: 'Meu percurso', icon: 'compass' },
  { view: 'trilha', label: 'Trilha e tarefas', icon: 'map' },
  { view: 'assistente', label: 'Chat Prisma', icon: 'talk' },
  { view: 'anotacoes', label: 'Minhas anotações', icon: 'notes' },
  { view: 'salvos', label: 'Cadernos salvos', icon: 'bookmark' },
];
type Panel =
  | { kind: 'search' | 'profile' | 'menu' }
  | { kind: 'note'; lessonId: string; note?: StudyNote };

function Navigation({
  route,
  reading,
  onFollow,
  rail,
  simple = false,
  yearProgress,
  childYear,
  user,
}: {
  user: User | null;
  route: Route;
  reading: ReadingState;
  onFollow?: () => void;
  rail?: { compact: boolean; toggle: () => void };
  simple?: boolean;
  yearProgress?: { label: string; done: number; total: number };
  childYear?: string;
}) {
  const railLabel = rail?.compact ? 'Mostrar barra lateral' : 'Recolher barra lateral';
  const reportActive = user
    ? route.view === 'escola' && route.detail === 'relatorios'
    : route.view === 'educador';
  const completed =
    yearProgress?.done ?? Object.values(reading.shelf.progress).filter((p) => p.done).length;
  const total = yearProgress?.total ?? lessons.length;
  return (
    <>
      <div className="portal-rail-head">
        <a
          className="brand-link"
          href={areaHref('inicio')}
          onClick={onFollow}
          title="Sistema Prisma — mesa de estudos"
        >
          <Brand />
        </a>
        {rail && (
          <button
            type="button"
            className="rail-switch"
            aria-controls="portal-destinations"
            aria-expanded={!rail.compact}
            aria-label={railLabel}
            title={railLabel}
            onClick={rail.toggle}
          >
            <Icon name="sidebar" size={20} />
          </button>
        )}
      </div>
      <div className="nav-groups" id={rail ? 'portal-destinations' : undefined}>
        <nav
          className="main-nav"
          aria-label={user && user.role !== 'estudante' ? 'Menu do portal' : 'Menu do estudante'}
        >
          {destinations
            .filter(
              (d) =>
                !simple ||
                ['inicio', 'estudo-livre', 'escola', 'livros', 'assistente'].includes(d.view),
            )
            .map((d) => {
              const current =
                (route.view === d.view && (d.view !== 'cadernos' || route.stage === 'all')) ||
                (route.view === 'aula' && d.view === 'cadernos') ||
                (route.view === 'filme' && d.view === 'acervo');
              const count =
                d.view === 'salvos'
                  ? reading.shelf.saved.length
                  : d.view === 'anotacoes'
                    ? reading.shelf.notes.length
                    : 0;
              const section =
                d.view === 'inicio'
                  ? 'Seu portal'
                  : d.view === 'livros'
                    ? 'Biblioteca e prática'
                    : d.view === 'percurso'
                      ? 'Meu estudo'
                      : null;
              return (
                <Fragment key={d.view}>
                  {section && <span className="portal-nav-label">{section}</span>}
                  <a
                    href={areaHref(d.view)}
                    title={d.label}
                    className={`nav-item ${current ? 'active' : ''}`}
                    aria-current={current ? 'page' : undefined}
                    onClick={onFollow}
                  >
                    <Icon name={d.icon} size={20} />
                    <span>{d.label}</span>
                    {count > 0 && <small>{count}</small>}
                  </a>
                </Fragment>
              );
            })}
        </nav>
        {simple ? (
          <div className="young-nav">
            {childYear && (
              <a className="nav-item" href={bookHref(childYear, 'brincar')} onClick={onFollow}>
                <Icon name="sprout" />
                Brincar e ouvir
              </a>
            )}
            <a className="nav-item" href="#/inicio/portal" onClick={onFollow}>
              <Icon name="layers" />
              Portal completo
            </a>
          </div>
        ) : (
          <nav className="stage-nav" aria-label="Coleções por etapa">
            <h2 className="nav-label">Procurar por etapa</h2>
            {stages.map((s) => (
              <a
                key={s.id}
                className={`stage-nav-item stage-${s.id}`}
                href={areaHref('cadernos', s.id)}
                onClick={onFollow}
                aria-current={
                  route.view === 'cadernos' && route.stage === s.id ? 'page' : undefined
                }
              >
                <Icon name="folders" size={16} />
                {s.name}
              </a>
            ))}
          </nav>
        )}
      </div>
      {!simple && (
        <div className="sidebar-bottom">
          <div className="mini-progress">
            <div>
              <span>
                <Icon name="chart" size={15} />{' '}
                {yearProgress ? yearProgress.label + ' · meu livro' : 'Meu progresso'}
              </span>
              <b>{Math.round((completed * 100) / total)}%</b>
            </div>
            <progress
              max={total}
              value={completed}
              aria-label={yearProgress ? 'Capítulos concluídos no livro' : 'Cadernos concluídos'}
            />
            <small>
              {completed} de {total} {yearProgress ? 'capítulos' : 'cadernos'} concluídos
            </small>
          </div>
          <a
            className={`educator-link ${reportActive ? 'active' : ''}`}
            href={user ? '#/escola/relatorios' : areaHref('educador')}
            onClick={onFollow}
            aria-current={reportActive ? 'page' : undefined}
          >
            <Icon name="chart" size={16} />{' '}
            {user ? 'Relatório da escola' : 'Painel do educador'}{' '}
          </a>
          <a
            className="guide-link"
            href="/materiais/guia-do-educador.pdf"
            download="Sistema-Prisma-Guia-do-Educador.pdf"
          >
            <Icon name="cap" size={19} />
            <span>Guia do educador</span>
            <Icon name="download" size={14} />
          </a>
        </div>
      )}
    </>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const epoch = useRef(0);
  const change = useCallback((next: User | null) => {
    epoch.current++;
    setUser((prev) =>
      prev?.id === next?.id &&
      prev?.role === next?.role &&
      prev?.name === next?.name &&
      prev?.year === next?.year &&
      prev?.noClass === next?.noClass &&
      prev !== undefined
        ? prev
        : next,
    );
  }, []);
  useEffect(() => {
    let live = true;
    const check = () => {
      const n = ++epoch.current;
      void api<{ me: User | null }>(
        '/sessao',
        undefined,
        typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(5000) : undefined,
      )
        .then((v) => {
          if (live && n === epoch.current) {
            if (v.me && !location.hash)
              location.replace(v.me.noClass ? '#/estudo-livre' : '#/escola');
            change(v.me || null);
          }
        })
        .catch(() => {
          if (live && n === epoch.current) setUser((v) => (v === undefined ? null : v));
        });
    };
    check();
    const visible = () => {
      if (!document.hidden) check();
    };
    const aiRoute = () => {
      if (/^#\/(assistente|escola\/adaptar)(?:\/|$)/.test(location.hash)) check();
    };
    window.addEventListener('focus', check);
    window.addEventListener('prisma:conferir-sessao', check);
    window.addEventListener('hashchange', aiRoute);
    document.addEventListener('visibilitychange', visible);
    return () => {
      live = false;
      window.removeEventListener('focus', check);
      window.removeEventListener('prisma:conferir-sessao', check);
      window.removeEventListener('hashchange', aiRoute);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [change]);
  if (user === undefined)
    return (
      <main className="school-loading" role="status">
        Abrindo o Sistema Prisma…
      </main>
    );
  return (
    <AISettings
      key={user ? user.id + ':' + user.role : 'estudo-livre'}
      scope={user?.id || 'estudo-livre'}
    >
      <Workspace user={user} onIdentity={change} />
    </AISettings>
  );
}
function Workspace({
  user,
  onIdentity,
}: {
  user: User | null;
  onIdentity: (u: User | null) => void;
}) {
  const route = useRoute(),
    reading = useReading(user?.id, user?.name),
    atlas = useAtlas(user?.id);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [compact, setCompact] = useState(false);
  // Session-only fallback follows this identity across lessons, not across logins.
  const [notebookDrafts] = useState(() => new Map<string, unknown>());
  const study = useEdition(notebookDrafts, user?.id || 'visitante', user?.year);
  const gradeHome = route.view === 'inicio' && route.detail !== 'portal' && !!study.selected;
  const shownEdition = gradeHome
    ? study.selected
    : route.view === 'livros'
      ? getEdition(route.detail.split('/')[0])
      : undefined;
  const navEdition = shownEdition || study.selected;
  const simple = navEdition?.stage === 'infantil' && (gradeHome || route.view === 'livros');
  const editionTitle = shownEdition?.title;
  const yearProgress = shownEdition
    ? {
        label: shownEdition.label,
        done: study.mark(shownEdition.id).completed.length,
        total: annualPlan(shownEdition.id).count,
      }
    : undefined;
  const main = useRef<HTMLElement>(null);
  const initial = useRef(true),
    priorView = useRef(route.view),
    priorDetail = useRef(route.detail);
  const lesson = route.view === 'aula' ? getLesson(route.lessonId) : null;
  useEffect(() => {
    document.title = `${editionTitle || lesson?.title || (route.view === 'inicio' ? 'Mesa de estudos' : pageNames[route.view])} · Sistema Prisma`;
    const filtering =
      route.view === priorView.current &&
      (route.view === 'acervo' ||
        route.view === 'estudo-livre' ||
        (route.view === 'livros' && !route.detail && !priorDetail.current));
    if (!filtering || initial.current) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (!initial.current) main.current?.focus({ preventScroll: true });
    }
    priorView.current = route.view;
    priorDetail.current = route.detail;
    initial.current = false;
  }, [route, lesson, editionTitle]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        route.view !== 'assistente' &&
        e.key === '/' &&
        !panel &&
        !document.querySelector('dialog[open]') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !target.isContentEditable &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      ) {
        e.preventDefault();
        setPanel({ kind: 'search' });
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [panel, route.view]);
  const close = () => setPanel(null);
  const openNote = (note?: StudyNote) =>
    setPanel({ kind: 'note', lessonId: lesson?.id || '', note });
  const name = reading.shelf.profile.name || 'Estudante';
  const material = Object.entries(materials).find(([, m]) =>
    lesson
      ? m.href.startsWith('#/aula/' + lesson.id + '/')
      : route.view === 'laboratorios' && m.href === '#/laboratorios/' + route.detail.split('/')[0],
  )?.[0];
  if (route.view === 'assistente')
    return (
      <Suspense
        fallback={
          <main role="status" className="school-loading">
            Abrindo o assistente…
          </main>
        }
      >
        <AssistantRoom
          key={route.detail}
          entry={route.detail}
          drafts={notebookDrafts}
          user={user}
          reading={reading}
          atlas={atlas}
        />
      </Suspense>
    );
  return (
    <div
      className={`app-shell ensino-shell${['inicio', 'estudo-livre', 'filme', 'acervo', 'livros'].includes(route.view) || route.view === 'prisma-online' || route.view === 'trilha' || (route.view === 'escola' && /^(estudo|edicao|treino|praticar|arquivo)(\/|$)/.test(route.detail)) ? ' worktable' : ''}`}
    >
      <a
        className="skip-link"
        href="#study-content"
        onClick={(e) => {
          e.preventDefault();
          main.current?.focus();
        }}
      >
        Pular para o conteúdo
      </a>
      <aside className="sidebar" data-compact={compact}>
        <Navigation
          rail={{ compact, toggle: () => setCompact((prev) => !prev) }}
          yearProgress={yearProgress}
          childYear={navEdition?.id}
          simple={simple}
          user={user}
          route={route}
          reading={reading}
        />
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button menu-toggle"
              aria-label={
                user && user.role !== 'estudante'
                  ? 'Abrir menu do portal'
                  : 'Abrir menu do estudante'
              }
              onClick={() => setPanel({ kind: 'menu' })}
            >
              <Icon name="menu" />
            </button>
            <a
              className="mobile-brand"
              href={areaHref('inicio')}
              aria-label="Sistema Prisma — início"
            >
              <Brand />
            </a>
            <div className="breadcrumb">
              <a href={areaHref('inicio')}>
                {route.view === 'escola' ? 'Comunidade escolar' : 'Portal de ensino'}
              </a>
              <Icon name="right" size={11} />
              <span>{pageNames[route.view]}</span>
            </div>
          </div>
          <div className="topbar-actions">
            <button
              aria-label="Buscar no material"
              className="global-search"
              onClick={() => setPanel({ kind: 'search' })}
            >
              <Icon name="search" size={16} />
              <span>Buscar no material</span>
              <kbd>/</kbd>
            </button>
            <a
              className="portal-button portal-chat-access"
              href={areaHref('assistente')}
              aria-label="Abrir Chat Prisma"
            >
              <Icon name="talk" size={16} />
              <span>
                Chat<span className="chat-access-name"> Prisma</span>
              </span>
            </a>
            <a className="portal-top-access" href={schoolHref(user ? '' : 'entrar')}>
              <Icon name="school" size={15} />
              <span className="school-access-wide">
                {user ? 'Acessar mural' : 'Entrar na escola'}
              </span>
              <span className="school-access-short">{user ? 'Mural escolar' : 'Entrar'}</span>
            </a>
            <i className="utility-divider" />
            <button
              className="avatar"
              aria-label="Personalizar meu perfil local"
              title={`Perfil de ${name}`}
              onClick={() => setPanel({ kind: 'profile' })}
            >
              {name.trim().slice(0, 1).toLocaleUpperCase('pt-BR')}
            </button>
          </div>
        </header>
        <main className="page-container" tabIndex={-1} id="study-content" ref={main}>
          {(route.view === 'livros' || gradeHome) && (
            <Suspense fallback={<p role="status">Abrindo a coleção…</p>}>
              <Books
                detail={gradeHome ? '' : route.detail}
                stage={route.stage}
                study={study}
                home={gradeHome}
              />
            </Suspense>
          )}
          {route.view === 'inicio' && !gradeHome && (
            <Desk
              key={reading.shelf.profile.stage}
              user={user}
              reading={reading}
              atlas={atlas}
              onNote={() => openNote()}
            />
          )}
          {user &&
            !user.noClass &&
            ['atividades', 'percurso', 'aula', 'educador', 'laboratorios'].includes(route.view) && (
              <div className="school-context-note">
                <Icon name="school" size={16} />
                <span>Estudo individual de {user.name} · não altera as notas da turma.</span>
                {user.role === 'estudante' && (
                  <a className="text-link" href={schoolHref('ritmo')}>
                    Voltar ao meu plano <Icon name="compass" size={14} />
                  </a>
                )}
                {user.role === 'estudante' && route.view === 'aula' && material && (
                  <a className="text-link" href={schoolHref('praticar/' + material)}>
                    Treinar este capítulo <Icon name="practice" size={14} />
                  </a>
                )}
                {user.role === 'estudante' && (
                  <a
                    className="text-link"
                    href={schoolHref(
                      'conversas/' + (material ? 'material-' + material : 'professores'),
                    )}
                  >
                    Perguntar a um professor <Icon name="talk" size={14} />
                  </a>
                )}
                <a className="text-link" href="#/escola/agenda">
                  Abrir agenda escolar <Icon name="arrow" size={14} />
                </a>
              </div>
            )}
          {(route.view === 'cadernos' || route.view === 'salvos') && (
            <Library
              key={route.view}
              reading={reading}
              stage={route.stage}
              savedOnly={route.view === 'salvos'}
            />
          )}
          {route.view === 'estudo-livre' && (
            <Suspense fallback={<p role="status">Abrindo o estudo livre…</p>}>
              <IndependentStudy detail={route.detail} study={study} />
            </Suspense>
          )}
          {route.view === 'acervo' && (
            <Suspense fallback={<p role="status">Abrindo o acervo…</p>}>
              <ResourceLibrary
                initialQuery={route.catalogQuery}
                typeFilter={route.catalogType}
                detail={route.detail}
                stage={route.stage}
                reading={reading}
              />
            </Suspense>
          )}
          {route.view === 'filme' && (
            <Suspense fallback={<p role="status">Abrindo a sala de vídeo…</p>}>
              <FilmRoom chapter={route.detail} />
            </Suspense>
          )}
          {route.view === 'prisma-online' && (
            <Suspense fallback={<p role="status">Abrindo o caderno de imagem…</p>}>
              <PrismaOnline />
            </Suspense>
          )}
          {route.view === 'atividades' && <Activities reading={reading} stage={route.stage} />}
          {route.view === 'anotacoes' && <Notes reading={reading} onEdit={openNote} />}
          {route.view === 'trilha' && (
            <Suspense fallback={<p role="status">Abrindo o planejamento…</p>}>
              <TrailRoom
                drafts={notebookDrafts}
                user={user}
                atlas={atlas}
                reading={reading}
                detail={route.detail}
              />
            </Suspense>
          )}
          {route.view === 'percurso' && (
            <Pathway atlas={atlas} route={route} profile={reading.shelf.profile.stage} />
          )}
          {route.view === 'laboratorios' && <FieldLab atlas={atlas} detail={route.detail} />}
          {route.view === 'educador' && (
            <Educator atlas={atlas} reading={reading} stage={route.stage} />
          )}
          {route.view === 'escola' && (
            <Suspense fallback={<p role="status">Abrindo a escola…</p>}>
              <SchoolRoom
                practice={route.practice}
                atlas={atlas}
                detail={route.detail}
                identity={user}
                onIdentity={onIdentity}
              />
            </Suspense>
          )}
          {lesson && (
            <Reader
              user={user}
              key={lesson.id}
              lesson={lesson}
              atlas={atlas}
              part={route.part}
              reading={reading}
              onNote={() => openNote()}
            />
          )}
        </main>
        <footer className="workspace-footer">
          <span>Sistema Prisma</span>
          <span>
            <Icon name="monitor" size={13} />
            {route.view === 'escola'
              ? 'Ambiente escolar conectado'
              : reading.persistent !== atlas.persistent
                ? 'Parte dos registros apenas nesta sessão'
                : reading.persistent
                  ? 'Registros neste navegador'
                  : 'Registros apenas nesta sessão'}
          </span>
        </footer>
      </div>
      {panel && (
        <Dialog
          key={panel.kind}
          title={
            {
              search: 'Busca no acervo',
              note: 'Anotação',
              profile: 'Perfil do estudante',
              menu: 'Navegação',
            }[panel.kind]
          }
          onDismiss={close}
          className={panel.kind === 'menu' ? 'menu-dialog' : ''}
        >
          {panel.kind === 'menu' && (
            <div className="mobile-navigation">
              <Navigation
                yearProgress={yearProgress}
                childYear={navEdition?.id}
                simple={simple}
                user={user}
                route={route}
                reading={reading}
                onFollow={close}
              />
            </div>
          )}
          {panel.kind === 'search' && <SearchPanel reading={reading} onFollow={close} />}
          {panel.kind === 'profile' && <Profile reading={reading} study={study} onClose={close} />}
          {panel.kind === 'note' && (
            <NoteEditor
              reading={reading}
              note={panel.note}
              lessonId={panel.lessonId}
              onClose={close}
            />
          )}
        </Dialog>
      )}
    </div>
  );
}
