import { asSchema, tool } from 'ai';
import { instructions, type ToolName } from './kinds';
import { schemas, readView } from './schema';

// Vercel AI SDK frontend tools: no execute(), server action, paid gateway or
// agent loop. The OpenAI-compatible descriptor and local validator share a schema.
const registry = {
  grafico: tool({ description: instructions.grafico, inputSchema: schemas.grafico }),
  calculadora: tool({ description: instructions.calculadora, inputSchema: schemas.calculadora }),
  painel: tool({ description: instructions.painel, inputSchema: schemas.painel }),
  miniapp: tool({ description: instructions.miniapp, inputSchema: schemas.miniapp }),
};
export async function offer(name: ToolName) {
  const def = registry[name];
  const parameters = await asSchema<unknown>(def.inputSchema).jsonSchema;
  return {
    name,
    definition: {
      type: 'function' as const,
      function: { name, description: def.description, parameters },
    },
    async decode(raw: unknown) {
      const view = readView(name, raw);
      if (view.tool === 'miniapp') (await import('./miniDocument')).checkDocument(view.props);
      return view;
    },
  };
}
export type Offer = Awaited<ReturnType<typeof offer>>;
