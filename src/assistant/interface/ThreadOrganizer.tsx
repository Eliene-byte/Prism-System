import { useState } from 'react';
import { automaticTitle, threadTitle, type Thread } from '../memory/archive';
import { labelLimit, projectLimit, organization, type Organization } from '../memory/organization';
import ChatDialog from './ChatDialog';

export function ThreadOrganizer({
  threads,
  current,
  save,
  close,
}: {
  threads: Thread[];
  current: string | null;
  save: (id: string, changes: Organization) => void;
  close: () => void;
}) {
  const [id, select] = useState(current || threads[0]?.id || '');
  const t = threads.find((v) => v.id === id);
  return (
    <ChatDialog title="Organizar conversas" className="thread-organizer" onDismiss={close}>
      <h2>Seu histórico, por projeto</h2>
      <p>
        Os nomes e os projetos ficam só neste perfil e nesta aba. Não fazem parte das mensagens
        enviadas à IA.
      </p>
      {threads.length > 0 && (
        <label>
          Conversa a organizar
          <select value={id} onChange={(e) => select(e.target.value)}>
            {threads.map((v) => (
              <option key={v.id} value={v.id}>
                {threadTitle(v)}
              </option>
            ))}
          </select>
        </label>
      )}
      {t ? (
        <Edit
          key={t.id}
          t={t}
          projects={Array.from(new Set(threads.flatMap((v) => (v.project ? [v.project] : []))))}
          save={(o) => save(t.id, o)}
          close={close}
        />
      ) : (
        <p>Comece uma conversa para organizá-la aqui.</p>
      )}
    </ChatDialog>
  );
}
function Edit({
  t,
  projects,
  save,
  close,
}: {
  t: Thread;
  projects: string[];
  save: (o: Organization) => void;
  close: () => void;
}) {
  const [name, rename] = useState(t.label || ''),
    [project, move] = useState(t.project || ''),
    [pinned, pin] = useState(!!t.pinned);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(organization({ label: name, project, pinned }));
      }}
    >
      <label>
        Título no histórico
        <input
          data-dialog-focus
          maxLength={labelLimit}
          value={name}
          placeholder={automaticTitle(t)}
          onChange={(e) => rename(e.target.value)}
        />
      </label>
      <label>
        Projeto (opcional)
        <input
          list="thread-projects"
          maxLength={projectLimit}
          value={project}
          placeholder="Ex.: Feira de ciências"
          onChange={(e) => move(e.target.value)}
        />
      </label>
      <datalist id="thread-projects">
        {projects.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
      <label className="pin-choice">
        <input type="checkbox" checked={pinned} onChange={(e) => pin(e.target.checked)} /> Fixar no
        topo
      </label>
      <p>
        Deixar o título vazio restaura o título automático. Na lupa, você pode filtrar pelo projeto.
      </p>
      <div className="organizer-actions">
        <button type="submit">Salvar organização</button>
        <button type="button" onClick={close}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
