// Fixed bridge inside the opaque frame. Authored JS is NEVER inserted here.
(() => {
  const send = (message) => parent.postMessage({ jsonrpc: '2.0', ...message }, '*');
  const form = document.querySelector('fieldset');
  const output = form.querySelector('output');
  let stage = 0,
    seq = 0,
    shown = 0;
  const change = (action, from) => {
    if (stage !== 2) return;
    const fields = Object.fromEntries(
      Array.from(form.querySelectorAll('input,select,textarea'), (el) => [
        el.id,
        el.type === 'checkbox' ? String(el.checked) : el.value,
      ]),
    );
    send({
      method: 'prisma/interagir',
      params: { seq: ++seq, action, fields, ...(from === undefined ? {} : { from }) },
    });
  };
  window.addEventListener('message', ({ source, data }) => {
    if (source !== parent || !data || data.jsonrpc !== '2.0') return;
    if (stage === 0 && data.id === 1 && data.result?.protocolVersion === '2026-01-26') {
      stage = 1;
      send({ method: 'ui/notifications/initialized' });
    } else if (stage === 1 && data.method === 'ui/notifications/tool-input') {
      stage = 2;
      change('inicio'); // Do not enable controls until the first validated result.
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
      data.params?.seq === seq &&
      typeof data.params.text === 'string'
    ) {
      output.textContent = data.params.text;
      shown = seq;
      form.disabled = false;
    } else if (
      stage === 2 &&
      shown === seq &&
      data.method === 'prisma/escolher' &&
      data.params?.from === shown &&
      typeof data.params.action === 'string'
    ) {
      // A dynamic button was clicked in the host. Read current fields here too;
      // a choice from a superseded result is not a new action.
      change(data.params.action, shown);
    }
  });
  form.addEventListener('input', (e) => {
    if (e.target.matches('input:not([type=checkbox]),textarea')) change(e.target.id);
  });
  form.addEventListener('change', (e) => {
    if (e.target.matches('select,input[type=checkbox]')) change(e.target.id);
  });
  form.addEventListener('click', (e) => {
    const b = e.target.closest('button[id]');
    if (b) change(b.id);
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
