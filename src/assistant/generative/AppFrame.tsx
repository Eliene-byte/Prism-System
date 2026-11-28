import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '../../components/Marks';
import type { PropsOf } from './schema';
import { Drawing, ResultTable } from './Scene';
import { openMiniapp, type Publication } from './miniSession';

export default function AppFrame({
  app,
  autoStart,
}: {
  app: PropsOf<'miniapp'>;
  autoStart: boolean;
}) {
  const [running, run] = useState(autoStart),
    [error, fail] = useState(false),
    [publication, publish] = useState<Publication>(),
    [updating, busy] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null),
    actions = useRef<HTMLDivElement>(null),
    toggle = useRef<HTMLButtonElement>(null),
    chosen = useRef<HTMLButtonElement | null>(null),
    session = useRef<ReturnType<typeof openMiniapp> | null>(null);
  useEffect(() => {
    if (!running || !frame.current) return;
    const stop = () => {
      fail(true);
      run(false);
    };
    try {
      session.current = openMiniapp(frame.current, app, publish, busy, stop);
    } catch {
      stop();
    }
    return () => {
      session.current?.close();
      session.current = null;
    };
  }, [app, running]);
  useLayoutEffect(() => {
    // A transition may remove the button just used (e.g. "retirar esta pauta").
    // Keep keyboard navigation in this miniapp without stealing focus from a reader.
    const previous = chosen.current;
    chosen.current = null;
    if (previous && !previous.isConnected && document.activeElement === document.body)
      (actions.current?.querySelector('button') || toggle.current)?.focus({ preventScroll: true });
  }, [publication, running]);
  const panel = publication?.panel;
  return (
    <div className="gen-app">
      {running && panel?.desenho && <Drawing texto={panel.texto} desenho={panel.desenho} />}
      {running ? (
        <iframe
          ref={frame}
          title={`Miniapp: ${app.titulo}`}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
        />
      ) : (
        <p>
          <Icon name="shield" size={16} /> Miniapp parado. Você pode abri-lo aqui, sem acesso à
          rede, à escola ou à conversa.
        </p>
      )}
      {running && panel?.tabela && <ResultTable table={panel.tabela} />}
      {running && publication && !!panel?.acoes?.length && (
        <div
          ref={actions}
          className="gen-authored-actions"
          role="group"
          aria-label="Ações do miniapp"
        >
          {panel.acoes.map((a) => (
            <button
              key={a.id}
              type="button"
              className="gen-action"
              aria-disabled={updating || undefined}
              onClick={(e) => {
                if (!updating) {
                  chosen.current = e.currentTarget;
                  session.current?.choose(a.id, publication.seq);
                }
              }}
            >
              {a.rotulo}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert">
          Não foi possível executar o miniapp dentro dos limites. A conversa foi preservada; você
          pode pedir uma versão mais simples.
        </p>
      )}
      <button
        type="button"
        className="gen-action"
        ref={toggle}
        onClick={() => {
          fail(false);
          publish(undefined);
          busy(false);
          run(!running);
        }}
      >
        <Icon name={running ? 'close' : 'play'} size={15} />
        {running ? 'Encerrar miniapp' : 'Executar miniapp'}
      </button>
    </div>
  );
}
