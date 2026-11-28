import { Component, lazy, memo, Suspense, type ReactNode } from 'react';
import { Icon } from '../../components/Marks';
import { kinds } from './kinds';
import type { View } from './schema';
const LocalApp = lazy(() => import('./apps/LocalApp'));
const Controlled = lazy(() => import('./Controlled'));
const Surface = lazy(() => import('./Surface'));
const AppFrame = lazy(() => import('./AppFrame'));
class ViewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p role="alert">Não foi possível abrir a interface. O resumo em texto foi preservado.</p>
    ) : (
      this.props.children
    );
  }
}
const Interaction = lazy(() => import('./Interaction'));
const Spatial = lazy(() => import('./Spatial'));
// A store update revalidates history, creating fresh object identities. Don't
// reset an open exercise (or restart a VM) on an unrelated completed reply.
export const ViewCard = memo(
  function ViewCard({ view, autoStart = false }: { view: View; autoStart?: boolean }) {
    const meta = kinds[view.tool];
    return (
      <section
        className="gen-view"
        data-kind={view.tool}
        aria-label={`${meta.label}: ${view.props.titulo}`}
      >
        <header>
          <span className="gen-seal">
            <Icon name={meta.icon} size={21} />
          </span>
          <div>
            <span className="gen-eyebrow">{meta.label}</span>
            <h3>{view.props.titulo}</h3>
          </div>
          <small>Aqui no chat</small>
        </header>
        <div className="gen-interior">
          <ViewBoundary key={JSON.stringify(view)}>
            <Suspense fallback={<p role="status">Abrindo a interface…</p>}>
              {view.tool === 'painel' ? (
                <Surface {...view.props} />
              ) : view.tool === 'aplicativo' ? (
                <LocalApp {...view.props} />
              ) : view.tool === 'miniapp' ? (
                <AppFrame app={view.props} autoStart={autoStart} />
              ) : view.tool === 'grafico' || view.tool === 'calculadora' ? (
                <Controlled view={view} />
              ) : view.tool === 'mapa' || view.tool === 'diagrama' ? (
                <Spatial view={view} />
              ) : (
                <Interaction view={view} />
              )}
            </Suspense>
          </ViewBoundary>
        </div>
      </section>
    );
  },
  (a, b) => a.view === b.view || JSON.stringify(a.view) === JSON.stringify(b.view),
);
