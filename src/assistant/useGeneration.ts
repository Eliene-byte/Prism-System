import { useEffect, useRef, useState } from 'react';

// One deliberate submission. Abort on navigation, account change, timeout or cancel;
// an uncertain remote delivery is never automatically replayed.
export function useGeneration() {
  const active = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(''),
    [error, setError] = useState('');
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  async function run<T>(
    request: (signal: AbortSignal, progress: (label: string) => void) => Promise<T>,
    accept: (result: T) => void,
  ) {
    if (active.current) return;
    const ac = new AbortController();
    active.current = ac;
    setError('');
    setBusy('Preparando o pedido…');
    const timer = setTimeout(() => ac.abort('tempo'), 90000);
    try {
      const result = await request(ac.signal, (label) => {
        if (active.current === ac && !ac.signal.aborted) setBusy(label);
      });
      ac.signal.throwIfAborted();
      if (active.current === ac) accept(result);
    } catch (e) {
      if (active.current === ac)
        setError(
          ac.signal.aborted
            ? ac.signal.reason === 'tempo'
              ? 'A espera passou de 90 segundos. Nenhum novo pedido será feito.'
              : 'Espera cancelada. Nenhum novo pedido será feito.'
            : e instanceof TypeError
              ? 'Sem conexão com a IA. Seu texto continua aqui.'
              : e instanceof Error
                ? e.message
                : 'Não foi possível concluir a geração.',
        );
    } finally {
      clearTimeout(timer);
      if (active.current === ac) {
        active.current = null;
        setBusy('');
      }
    }
  }
  return {
    run,
    busy,
    error,
    report: (message: string) => setError(message),
    clear: () => setError(''),
    cancel: () => active.current?.abort('cancelado'),
  };
}
