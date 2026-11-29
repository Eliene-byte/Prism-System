import { newQuickJSWASMModuleFromVariant, type QuickJSContext } from 'quickjs-emscripten-core';
import { resultChars } from './miniLimits';
import variant from '@jitl/quickjs-singlefile-browser-release-sync';

// Model code only ever enters this WASM VM. No JS host functions, module
// loader, fetch, DOM, storage, timers or reference to this Worker are imported.
let vm: QuickJSContext | undefined,
  deadline = 0;
self.onmessage = async ({ data }) => {
  try {
    if (typeof data.code === 'string' && !vm) {
      const lib = await newQuickJSWASMModuleFromVariant(variant);
      const rt = lib.newRuntime();
      rt.setMemoryLimit(4 * 1024 * 1024);
      rt.setMaxStackSize(128 * 1024);
      rt.setInterruptHandler(() => performance.now() > deadline);
      vm = rt.newContext();
      deadline = performance.now() + 60;
      const loaded = vm.evalCode(data.code, 'miniapp.js', { type: 'global' });
      if (loaded.error) {
        loaded.error.dispose();
        throw Error();
      }
      loaded.value.dispose();
      self.postMessage({ ready: true });
    } else if (vm) {
      deadline = performance.now() + 60;
      const r = vm.evalCode(
        `JSON.stringify(atualizar(${JSON.stringify(data.action)},${JSON.stringify(data.fields)}))`,
        'interacao.js',
        { type: 'global' },
      );
      if (r.error) {
        r.error.dispose();
        throw Error();
      }
      try {
        if (vm.typeof(r.value) !== 'string') throw Error();
        // Serialize inside the limited VM (never recursively dump a model object
        // into the host). The host validates this packet before drawing.
        const result = vm.getString(r.value);
        if (result.length > resultChars) throw Error();
        self.postMessage({ result });
      } finally {
        r.value.dispose();
      }
    }
  } catch {
    self.postMessage({ error: true });
  }
};
