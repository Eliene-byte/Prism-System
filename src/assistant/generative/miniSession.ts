import { record } from '../artifacts';
import { checkDocument, readFields } from './miniDocument';
import { readResult, type Panel } from './Scene';
import type { PropsOf } from './schema';
import bridge from './miniFrame.js?raw';
import theme from '../../ui/theme.css?raw';
import style from './miniFrame.css?raw';

const version = '2026-01-26';
type Change = { seq: number; action: string; fields: Record<string, string> };
export type Publication = { seq: number; panel: Panel };
// One iframe, one worker, one transient program state. No session data, model
// messages or library APIs are available to an update. The host owns lifecycle.
export function openMiniapp(
  el: HTMLIFrameElement,
  app: PropsOf<'miniapp'>,
  publish: (r: Publication) => void,
  busy: (b: boolean) => void,
  onError: () => void,
) {
  const { html, fields, actions } = checkDocument(app);
  const nonce = crypto.randomUUID().replaceAll('-', '');
  const worker = new Worker(new URL('./miniLogic.worker.ts', import.meta.url), { type: 'module' });
  let live = true,
    stage = 0,
    ready = false,
    lastAccepted = 0,
    shown = 0,
    timer = 0;
  let inFlight: Change | undefined,
    choices = new Set<string>();
  const queue: Change[] = [];
  const post = (msg: Record<string, unknown>) =>
    el.contentWindow?.postMessage({ jsonrpc: '2.0', ...msg }, '*');
  function close() {
    if (!live) return;
    live = false;
    clearTimeout(timer);
    window.removeEventListener('message', receive);
    worker.onmessage = null;
    worker.onerror = null;
    worker.terminate();
    queue.length = 0;
  }
  function fail() {
    if (live) {
      close();
      onError();
    }
  }
  function timeout(ms: number) {
    clearTimeout(timer);
    timer = window.setTimeout(fail, ms);
  }
  function pump() {
    if (!ready || inFlight || !queue.length) return;
    inFlight = queue.shift()!;
    worker.postMessage({ action: inFlight.action, fields: inFlight.fields });
    timeout(1200);
  }
  worker.onerror = fail;
  worker.onmessage = ({ data }) => {
    if (!live) return;
    if (!ready && data?.ready === true) {
      ready = true;
      pump();
      return;
    }
    if (!inFlight || typeof data?.result !== 'string') {
      fail();
      return;
    }
    try {
      const result = readResult(data.result, actions),
        seq = inFlight.seq;
      clearTimeout(timer);
      inFlight = undefined;
      if (!queue.length) {
        // State changes run in order; only publish the newest complete snapshot.
        const panel = typeof result === 'string' ? { texto: result } : result;
        // A choices-only story/game need not invent a dummy HTML button. It
        // must expose an actual interaction on launch; a later state may end.
        if (seq === 1 && !actions.size && !panel.acoes?.length) throw Error();
        shown = seq;
        choices = new Set(panel.acoes?.map((a) => a.id));
        post({ method: 'prisma/resultado', params: { seq, text: panel.texto } });
        publish({ seq, panel });
        busy(false);
      }
      pump();
    } catch {
      fail();
    }
  };
  function receive(e: MessageEvent) {
    if (
      !live ||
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
      return;
    }
    if (stage === 1 && method === 'ui/notifications/initialized') {
      stage = 2;
      post({
        method: 'ui/notifications/tool-input',
        params: { arguments: { titulo: app.titulo } },
      });
      return;
    }
    if (stage !== 2 || !record(params)) return;
    if (
      method === 'ui/notifications/size-changed' &&
      typeof params.height === 'number' &&
      Number.isFinite(params.height)
    ) {
      el.style.height = `${Math.min(360, Math.max(96, Math.ceil(params.height)))}px`;
      return;
    }
    if (method !== 'prisma/interagir') return;
    if (
      params.seq !== lastAccepted + 1 ||
      typeof params.action !== 'string' ||
      !readFields(params.fields, fields)
    ) {
      fail();
      return;
    }
    const { action, seq } = params;
    // The very first snapshot is initialization, never a button click. A
    // computed choice is valid for exactly the result which exposed it.
    if (lastAccepted === 0) {
      if (action !== 'inicio' || params.from !== undefined) return;
    } else if (params.from === undefined) {
      if (!actions.has(action)) return;
    } else if (inFlight || queue.length || params.from !== shown || !choices.has(action)) return;
    lastAccepted = seq;
    const next = { seq, action, fields: params.fields };
    // Never collapse two button clicks (e.g. two submitted entries). Only replace
    // consecutive, still-pending value snapshots for the same field.
    if (fields.has(action) && !fields.get(action)?.choices && queue.at(-1)?.action === action)
      queue[queue.length - 1] = next;
    else if (queue.length < 32) queue.push(next);
    else {
      fail();
      return;
    }
    if (choices.size) busy(true);
    pump();
  }
  try {
    window.addEventListener('message', receive);
    timeout(12000);
    worker.postMessage({ code: app.js });
    // Only the vetted tree, vetted CSS and fixed nonce-bearing bridge. No model JS
    // enters srcdoc, React's DOM or the Worker's own execution realm.
    el.srcdoc = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Miniapp Prisma</title><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; connect-src 'none'; frame-src 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><style nonce="${nonce}">${theme}\n${style}\n${app.css}</style></head><body><main><fieldset disabled aria-label="Área do miniapp">${html}</fieldset></main><script nonce="${nonce}">${bridge}</script></body></html>`;
  } catch (e) {
    close();
    throw e;
  }
  return {
    close,
    choose(action: string, from: number) {
      if (live && !inFlight && !queue.length && from === shown && choices.has(action))
        post({ method: 'prisma/escolher', params: { action, from } });
    },
  };
}
