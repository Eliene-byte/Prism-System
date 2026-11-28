// Trusted view bridge. Included as a constant in the opaque srcdoc. No model
// JavaScript is interpolated here. Only this browsing context's inputs leave it.
(() => {
  const send = (message) => parent.postMessage({ jsonrpc: '2.0', ...message }, '*');
  const form = document.querySelector('fieldset');
  const output = document.querySelector('output');
  let stage = 0;
  const change = (action) => {
    if (stage !== 2) return;
    const fields = Object.fromEntries(
      Array.from(form.querySelectorAll('input'), (el) => [el.id, el.value.slice(0, 180)]),
    );
    send({ method: 'prisma/interagir', params: { action, fields } });
  };
  window.addEventListener('message', ({ source, data }) => {
    if (source !== parent || !data || data.jsonrpc !== '2.0') return;
    if (stage === 0 && data.id === 1 && data.result?.protocolVersion === '2026-01-26') {
      stage = 1;
      send({ method: 'ui/notifications/initialized' });
    } else if (stage === 1 && data.method === 'ui/notifications/tool-input') {
      stage = 2;
      form.disabled = false;
      change('inicio');
      if (typeof ResizeObserver === 'function') {
        let previous = 0;
        new ResizeObserver(() => {
          const height = Math.min(
            360,
            Math.max(96, Math.ceil(document.body.getBoundingClientRect().height) + 2),
          );
          if (height !== previous)
            send({ method: 'ui/notifications/size-changed', params: { height } });
          previous = height;
        }).observe(document.body);
      }
    } else if (
      stage === 2 &&
      data.method === 'prisma/resultado' &&
      typeof data.params?.text === 'string'
    ) {
      output.textContent = data.params.text;
    }
  });
  form.addEventListener('input', (e) => {
    if (e.target.matches('input[id]')) change(e.target.id);
  });
  form.addEventListener('click', (e) => {
    const button = e.target.closest('button[id]');
    if (button) change(button.id);
  });
  send({
    id: 1,
    method: 'ui/initialize',
    params: {
      protocolVersion: '2026-01-26',
      appCapabilities: {},
      appInfo: { name: 'Chat Prisma', version: '1' },
    },
  });
})();
