import { useRef, useState } from 'react';
import { Icon } from '../components/Marks';
import readings from '../../shared/leituras.json' with { type: 'json' };
import type { Lesson } from '../content';
import { api, staff, type User } from './model';
import { useSchoolFeed } from './useSchoolFeed';
const tints = {
  conceito: 'Conceito · violeta',
  exemplo: 'Exemplo · verde',
  pergunta: 'Pergunta · âmbar',
};
type Tint = keyof typeof tints;
type Mark = {
  classId: string;
  passage: string;
  tint: Tint;
  tag: string;
  note: string;
  revision: string;
  authorName: string;
  editable: boolean;
};
type Marks = { classes: { id: string; name: string }[]; marks: Mark[] };
export const chapterText = (id: string) => readings[id as keyof typeof readings];
export function ClassReading({ lesson, user }: { lesson: Lesson; user: User }) {
  const feed = useSchoolFeed<Marks>(
    '/destaques?caderno=' + encodeURIComponent(lesson.id),
    user.id,
    30000,
  );
  const [selected, setClass] = useState(''),
    [editor, setEditor] = useState<{
      classId: string;
      passage: string;
      revision: string | null;
      tint: Tint;
      tag: string;
      note: string;
    } | null>(null),
    [confirm, ask] = useState(false),
    [message, notify] = useState(''),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const classes = feed.data?.classes || [],
    cid = classes.find((c) => c.id === selected)?.id || classes[0]?.id || '',
    passages = chapterText(lesson.id).passages;
  const marks = feed.data?.marks.filter((m) => m.classId === cid) || [];
  function open(passage: string, m?: Mark) {
    setEditor({
      classId: cid,
      passage,
      revision: m?.revision || null,
      tint: m?.tint || 'conceito',
      tag: m?.tag || '',
      note: m?.note || '',
    });
    ask(false);
    notify('');
  }
  async function save(remove = false) {
    if (lock.current || !editor || !cid || editor.classId !== cid) return;
    lock.current = true;
    setBusy(true);
    notify('');
    try {
      const result = await api<Marks>(
        '/destaques',
        { lesson: lesson.id, ...editor, remove },
        undefined,
        user.id,
      );
      feed.accept(result);
      setEditor(null);
      notify(remove ? 'Destaque retirado da turma.' : 'Destaque compartilhado com a turma.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Não foi possível salvar o destaque.');
      await feed.refresh();
    } finally {
      lock.current = false;
      setBusy(false);
      ask(false);
    }
  }
  return (
    <>
      <div className="class-reading-bar">
        <span>
          <Icon name="school" size={15} /> Leitura da turma
        </span>
        {classes.length > 0 && (
          <label>
            Turma dos destaques
            <select
              value={cid}
              disabled={busy}
              onChange={(e) => {
                setClass(e.target.value);
                setEditor(null);
                notify('');
              }}
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {feed.error ? (
        <small className="mark-warning" role="alert">
          Não foi possível atualizar os destaques. A leitura continua disponível.{' '}
          <button type="button" onClick={() => void feed.refresh()}>
            Atualizar destaques
          </button>
        </small>
      ) : !feed.data ? (
        <small role="status">Consultando destaques…</small>
      ) : !cid ? (
        <small>Sem turma vinculada a este acesso.</small>
      ) : null}
      {passages.map((p, i) => {
        const m = marks.find((m) => m.passage === p.key);
        return (
          <div className="marked-passage" key={p.key}>
            <p>{m ? <mark className={'ink-' + m.tint}>{p.text}</mark> : p.text}</p>
            {m && (
              <aside className={'margin-mark ink-' + m.tint}>
                <strong>
                  {tints[m.tint].split(' · ')[0]} · {m.authorName}
                </strong>
                {m.tag && <span>{m.tag}</span>}
                {m.note && <p>{m.note}</p>}
              </aside>
            )}
            {cid && staff(user) && (!m || m.editable) && (
              <button
                type="button"
                className="text-link"
                disabled={busy}
                onClick={() => open(p.key, m)}
              >
                <Icon name="pencil" size={14} />
                {m ? 'Editar destaque' : 'Destacar trecho'} {i + 1}
              </button>
            )}
            {cid && editor?.classId === cid && editor.passage === p.key && (
              <form
                className="mark-editor"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save();
                }}
              >
                <h3>Orientação para {classes.find((c) => c.id === cid)?.name}</h3>
                <label>
                  Cor e finalidade
                  <select
                    value={editor.tint}
                    onChange={(e) => setEditor({ ...editor, tint: e.target.value as Tint })}
                  >
                    {(Object.entries(tints) as [Tint, string][]).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Etiqueta opcional
                  <input
                    placeholder="#ideiacentral"
                    maxLength={32}
                    value={editor.tag}
                    onChange={(e) => setEditor({ ...editor, tag: e.target.value })}
                  />
                </label>
                <label>
                  Comentário à turma
                  <textarea
                    maxLength={600}
                    rows={2}
                    value={editor.note}
                    onChange={(e) => setEditor({ ...editor, note: e.target.value })}
                  />
                </label>
                <div>
                  <button className="btn btn-green" disabled={busy}>
                    Compartilhar destaque
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={busy}
                    onClick={() => setEditor(null)}
                  >
                    Cancelar
                  </button>
                  {editor.revision && (
                    <button
                      className="text-link"
                      type="button"
                      disabled={busy}
                      onClick={() => (confirm ? void save(true) : ask(true))}
                    >
                      {confirm ? 'Confirmar retirada' : 'Retirar destaque'}
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        );
      })}
      {message && (
        <small role="status" className="mark-notice">
          {message}
        </small>
      )}
    </>
  );
}
