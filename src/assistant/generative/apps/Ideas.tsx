import { useState } from 'react';
import { Icon } from '../../../components/Marks';
import { appIds, catalog, groupTitles, type Pack } from './catalog';
import { fold } from './input';
import { prompts } from './prompts';
import './ideas.css';
export default function Ideas({ choose }: { choose: (s: string) => void }) {
  const [q, search] = useState(''),
    term = fold(q),
    found = appIds.filter((id) =>
      fold([id, catalog[id].title, groupTitles[catalog[id].group], prompts[id]].join(' ')).includes(
        term,
      ),
    );
  return (
    <section className="pa-ideas">
      <p className="studio-overline">PERGUNTAS PARA EXPERIMENTAR</p>
      <h2>70 miniapps no chat</h2>
      <p>
        Escolha uma ideia para começar um rascunho. Você pode editar antes de enviar; a IA decide
        como responder.
      </p>
      <aside className="pa-original">
        <b>Sua ideia não está na lista?</b>
        <p>
          Conte o que entra, a regra e o que deve mudar na tela. A IA pode criar o miniapp do zero.
        </p>
        <button type="button" onClick={() => choose('Crie um miniapp sob medida para ')}>
          Descrever minha ideia <Icon name="pencil" size={14} />
        </button>
      </aside>
      <label>
        Buscar uma ideia
        <input
          type="search"
          value={q}
          maxLength={100}
          placeholder="Por exemplo: cores, receita, duplas…"
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <small role="status">
        {found.length} {found.length === 1 ? 'ideia encontrada' : 'ideias encontradas'}
      </small>
      {Object.entries(groupTitles).map(([key, title]) => {
        const list = found.filter((id) => catalog[id].group === (key as Pack));
        return (
          list.length > 0 && (
            <details key={`${key}:${!!term}`} open={term ? true : undefined}>
              <summary>
                {title}
                <span>{list.length}</span>
              </summary>
              <ul>
                {list.map((id) => (
                  <li key={id}>
                    <button type="button" onClick={() => choose(prompts[id])}>
                      <span>
                        <b>{catalog[id].title}</b>
                        <small>{prompts[id]}</small>
                      </span>
                      <Icon name="arrow" size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )
        );
      })}
      {!found.length && (
        <p>Nenhuma sugestão com esse termo. Tente um assunto ou o nome de uma atividade.</p>
      )}
    </section>
  );
}
