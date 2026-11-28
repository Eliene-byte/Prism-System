import { useState } from 'react';
import Dialog from '../../components/Dialog';
import { Icon } from '../../components/Marks';
import { kinds, prompts, type ToolName } from './kinds';
import { examples } from './examples';
import { ViewCard } from './ViewCard';
export default function Workbench({
  close,
  prepare,
  hasDraft,
}: {
  close: () => void;
  prepare: (name: ToolName, prompt: string) => void;
  hasDraft: boolean;
}) {
  const [name, pick] = useState<ToolName>('grafico');
  return (
    <Dialog title="Bancada interativa" className="gen-workbench" onDismiss={close}>
      <header className="gen-intro">
        <span className="gen-eyebrow">
          <i /> Laboratório Prisma · Amostra sem IA
        </span>
        <h2>
          Respostas para <em>experimentar.</em>
        </h2>
        <p>
          Escolha um instrumento. Você pode mexer nos exemplos sem enviar nada nem gravar uma
          conversa.
        </p>
      </header>
      <div className="gen-selector" role="group" aria-label="Instrumentos da bancada">
        {(Object.keys(kinds) as ToolName[]).map((k, i) => (
          <button type="button" key={k} aria-pressed={name === k} onClick={() => pick(k)}>
            <span>0{i + 1}</span>
            <Icon name={kinds[k].icon} size={17} />
            {kinds[k].label}
          </button>
        ))}
      </div>
      <ViewCard key={name} view={examples[name]} />
      <p className="gen-caption">{examples[name].props.resumo}</p>
      <footer>
        <span>
          <Icon name="shield" size={15} /> Interações só neste aparelho
        </span>
        <button type="button" className="gen-primary" onClick={() => prepare(name, prompts[name])}>
          {hasDraft ? 'Usar no meu rascunho' : 'Preparar pedido no chat'}
          <Icon name="arrow" size={16} />
        </button>
      </footer>
    </Dialog>
  );
}
