import { useState } from 'react';
import { Icon } from '../components/Marks';
import type { EditionStudy } from './useEdition';
import type { Edition } from './catalog';
export function SaveResponse({
  study,
  e,
  section,
  label,
}: {
  study: EditionStudy;
  e: Edition;
  section: string;
  label: string;
}) {
  const saved = study.mark(e.id).notes[section] || '';
  const [content, setContent] = useState(saved),
    [message, setMessage] = useState('');
  return (
    <form
      className="ed-notebook"
      onSubmit={(ev) => {
        ev.preventDefault();
        study.note(e.id, section, content);
        setMessage(content.trim() ? 'Registro guardado.' : 'Registro apagado.');
      }}
    >
      <label>
        {label}
        <textarea
          rows={3}
          maxLength={2500}
          value={content}
          placeholder="Escreva aqui, se quiser…"
          onChange={(ev) => {
            setContent(ev.target.value);
            setMessage('');
          }}
        />
      </label>
      <div>
        <button className="ed-button light" type="submit">
          <Icon name="notes" size={15} />
          Guardar registro
        </button>
        <small role="status">{message || 'Opcional · não é enviado à turma.'}</small>
      </div>
    </form>
  );
}
