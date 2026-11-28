import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/Marks';
import { record } from '../artifacts';
import { checkDocument } from './miniDocument';
import type { PropsOf } from './schema';
import bridge from './miniFrame.js?raw';
import { Drawing, readResult, type Scene } from './Scene';

const version = '2026-01-26';
const style = `*{box-sizing:border-box}html{color:#23382d;background:#f8faf5;font:16px/1.5 system-ui}body{margin:0;padding:16px}fieldset{border:0;padding:0;margin:0;min-width:0}p,h2,h3{margin:0 0 .6em}h2,h3{font-size:1.2rem}input,button{font:inherit;accent-color:#315c49;max-width:100%}label,output{display:block}label{margin:.5em 0}input:not([type=range]),button,output{padding:6px 10px;border:1px solid #a8bbb0;border-radius:6px}button{background:white;cursor:pointer}output{margin-top:12px;min-height:38px;color:#244d39;overflow-wrap:anywhere} :focus-visible{outline:3px solid #385f88;outline-offset:2px}`;
type Change = { action: string; fields: Record<string, unknown> };

export default function AppFrame({
  app,
  autoStart,
}: {
  app: PropsOf<'miniapp'>;
  autoStart: boolean;
}) {
  const [running, run] = useState(autoStart),
    [error, fail] = useState(false),
    [scene, draw] = useState<Scene>();
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (!running || !frame.current) return;
    const el = frame.current;
    let worker: Worker | undefined,
      timer = 0,
      stage = 0,
      ready = false,
      working = false,
      pending: Change | undefined,
      live = true;
    const stop = () => {
      if (live) {
        fail(true);
        run(false);
      }
    };
    const timeout = (ms: number) => {
      clearTimeout(timer);
      timer = window.setTimeout(stop, ms);
    };
    const post = (msg: Record<string, unknown>) =>
      el.contentWindow?.postMessage({ jsonrpc: '2.0', ...msg }, '*');
    const pump = () => {
      if (ready && pending && !working) {
        working = true;
        worker!.postMessage(pending);
        pending = undefined;
        timeout(1200);
      }
    };
    let receive: ((e: MessageEvent) => void) | undefined;
    try {
      const { html, fields, actions } = checkDocument(app);
      const nonce = crypto.randomUUID().replaceAll('-', '');
      worker = new Worker(new URL('./miniLogic.worker.ts', import.meta.url), { type: 'module' });
      worker.onerror = stop;
      worker.onmessage = ({ data }) => {
        if (data?.ready === true) {
          ready = true;
          if (stage >= 2) clearTimeout(timer);
          pump();
        } else if (working && typeof data?.result === 'string') {
          working = false;
          clearTimeout(timer);
          try {
            const output = readResult(data.result);
            draw(typeof output === 'string' ? undefined : output);
            post({
              method: 'prisma/resultado',
              params: { text: typeof output === 'string' ? output : output.texto },
            });
            pump();
          } catch {
            stop();
          }
        } else stop();
      };
      receive = (e) => {
        if (
          e.source !== el.contentWindow ||
          e.origin !== 'null' ||
          !record(e.data) ||
          e.data.jsonrpc !== '2.0'
        )
          return;
        const { method, params } = e.data;
        if (
          stage === 0 &&
          method === 'ui/initialize' &&
          e.data.id === 1 &&
          record(params) &&
          params.protocolVersion === version
        ) {
          stage = 1;
          post({
            id: 1,
            result: {
              protocolVersion: version,
              hostInfo: { name: 'Sistema Prisma', version: '1' },
              hostCapabilities: {},
              hostContext: { displayMode: 'inline', locale: 'pt-BR' },
            },
          });
        } else if (stage === 1 && method === 'ui/notifications/initialized') {
          stage = 2;
          // This local launch carries only the title, never history or school records.
          post({
            method: 'ui/notifications/tool-input',
            params: { arguments: { titulo: app.titulo } },
          });
        } else if (
          stage === 2 &&
          method === 'ui/notifications/size-changed' &&
          record(params) &&
          typeof params.height === 'number' &&
          Number.isFinite(params.height)
        ) {
          // Size only this frame. The opaque view cannot resize the chat or the page.
          el.style.height = `${Math.min(360, Math.max(96, Math.ceil(params.height)))}px`;
        } else if (
          stage === 2 &&
          method === 'prisma/interagir' &&
          record(params) &&
          record(params.fields) &&
          typeof params.action === 'string' &&
          (params.action === 'inicio' || actions.includes(params.action))
        ) {
          if (
            Object.keys(params.fields).length !== fields.length ||
            !Object.entries(params.fields).every(
              ([k, v]) => fields.includes(k) && typeof v === 'string' && v.length <= 180,
            )
          )
            return;
          pending = { action: params.action, fields: params.fields };
          pump();
        }
      };
      window.addEventListener('message', receive);
      timeout(12000);
      worker.postMessage({ code: app.js });
      // Only audited markup and the fixed nonce-bearing bridge enter the frame.
      // Omit allow-same-origin, forms, downloads, popups and top-navigation.
      el.srcdoc = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Miniapp Prisma</title><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; connect-src 'none'; frame-src 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><style nonce="${nonce}">${style}\n${app.css}</style></head><body><main><fieldset disabled aria-label="Área do miniapp">${html}</fieldset></main><script nonce="${nonce}">${bridge}</script></body></html>`;
    } catch {
      stop();
    }
    return () => {
      live = false;
      clearTimeout(timer);
      if (receive) window.removeEventListener('message', receive);
      worker?.terminate();
    };
  }, [app, running]);
  return (
    <div className="gen-app">
      {running && scene && <Drawing scene={scene} />}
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
      {error && (
        <p role="alert">
          Não foi possível executar o miniapp dentro dos limites. A conversa foi preservada.
        </p>
      )}
      <button
        type="button"
        className="gen-action"
        onClick={() => {
          fail(false);
          draw(undefined);
          run(!running);
        }}
      >
        <Icon name={running ? 'close' : 'play'} size={15} />
        {running ? 'Encerrar miniapp' : 'Executar miniapp'}
      </button>
    </div>
  );
}
