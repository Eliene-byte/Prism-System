import { useEffect, useState } from 'react';
import { Icon } from './Marks';
import { packScript, packPrefix, ownsPack, isEditionCache } from '../publicPack';
export default function PublicPack() {
  const supported =
    import.meta.env.PROD &&
    'serviceWorker' in navigator &&
    'caches' in window &&
    window.isSecureContext;
  const [ready, setReady] = useState(false),
    [loading, setLoading] = useState(false),
    [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    if (supported)
      void Promise.all([navigator.serviceWorker.getRegistration('/'), caches.keys()])
        .then(([r, names]) => {
          if (active) setReady(ownsPack(r) && names.some(isEditionCache));
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [supported]);
  const prepare = async () => {
    setLoading(true);
    setMessage('Preparando os arquivos públicos…');
    try {
      const r = await navigator.serviceWorker.register(packScript, {
        scope: '/',
        updateViaCache: 'none',
      });
      const worker = r.installing || r.waiting || r.active;
      if (!worker) throw Error();
      if (worker.state !== 'activated')
        await new Promise<void>((resolve, reject) => {
          const done = () => {
            if (worker.state === 'activated') {
              worker.removeEventListener('statechange', done);
              resolve();
            } else if (worker.state === 'redundant') {
              worker.removeEventListener('statechange', done);
              reject(Error());
            }
          };
          worker.addEventListener('statechange', done);
          done();
        });
      // A registered worker alone is not proof that the device kept the files.
      if (!(await caches.keys()).some(isEditionCache)) throw Error();
      setReady(true);
      setMessage('Material pronto para reabrir neste navegador, mesmo sem internet.');
    } catch {
      setMessage(
        'Não foi possível guardar o pacote. Verifique a conexão e o espaço neste navegador.',
      );
    } finally {
      setLoading(false);
    }
  };
  const remove = async () => {
    setLoading(true);
    try {
      const r = await navigator.serviceWorker.getRegistration('/');
      if (r && ownsPack(r)) await r.unregister();
      for (const k of await caches.keys()) if (k.startsWith(packPrefix)) await caches.delete(k);
      setReady(false);
      setMessage('Pacote removido. Suas anotações não foram apagadas.');
    } catch {
      setMessage('Não foi possível remover o pacote.');
    } finally {
      setLoading(false);
    }
  };
  return (
    <section className="offline-pack">
      <span className="paper-label">
        <Icon name="download" size={15} /> ESTUDO SEM INTERNET
      </span>
      <p>
        Guarde a leitura paginada dos 17 livros, os PDFs, as pranchas e a voz dos jogos, além dos
        cadernos, filmes, Atlas e bancadas (cerca de 65 MB). Contas, entregas, notas e relatórios
        escolares exigem conexão e não entram no pacote.
      </p>
      {supported ? (
        <button
          type="button"
          disabled={loading}
          className="btn btn-outline"
          onClick={() => void (ready ? remove() : prepare())}
        >
          {ready ? 'Remover pacote de estudo' : 'Guardar material sem internet'}
        </button>
      ) : (
        <small>
          Disponível na versão de distribuição em HTTPS ou localhost, em navegador compatível.
        </small>
      )}
      {message && <small role="status">{message}</small>}
    </section>
  );
}
