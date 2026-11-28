import { renderGenerativeUI, type GenerativeUIComponent } from '@assistant-ui/generative-ui/react';
import { z } from 'zod';
import { kinds } from './kinds';
import { silhouettes, type ToolProgress } from './stream';

const structure = z.object({
  name: z.enum(['grafico', 'calculadora', 'painel', 'miniapp']),
  slots: z.number().int().min(0).max(8),
  blocks: z.array(z.enum(silhouettes)).max(8).optional(),
});
const parts = {
  Estrutura: {
    description: 'Estrutura de uma interface ainda sem valores publicados',
    properties: structure,
    streamProperties: true,
    render: ({ name, slots, blocks }: Partial<ToolProgress>) =>
      name && (
        <div className="gen-pending" aria-label="Estrutura parcial da interface">
          <span>Montando: {kinds[name].label}</span>
          <div aria-hidden="true" className={blocks ? 'gen-silhouette' : undefined}>
            {blocks
              ? blocks.map((type, i) => <i key={i} data-block={type} />)
              : Array.from({ length: slots || 0 }, (_, i) => <i key={i} />)}
          </div>
        </div>
      ),
  } satisfies GenerativeUIComponent<ToolProgress>,
};
export default function PendingShape({ shape }: { shape: ToolProgress }) {
  return renderGenerativeUI({ _type: 'Estrutura', ...shape }, parts, {
    status: 'streaming',
    imageOrigins: [],
  });
}
