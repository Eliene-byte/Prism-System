import { asSchema, tool } from 'ai';
import { instructions, toolNames } from './kinds';
import { schemas, readView } from './schema';

// Public definitions only. No execute(), tool result, agent loop or account API.
async function describe() {
  const definitions = await Promise.all(
    toolNames.map(async (name) => {
      const inputSchema = asSchema<unknown>(schemas[name]);
      const def = tool({
        description: instructions[name],
        inputSchema,
      });
      return {
        type: 'function' as const,
        function: {
          name,
          description: def.description,
          parameters: await inputSchema.jsonSchema,
        },
      };
    }),
  );
  const base = definitions.filter((d) => d.function.name !== 'aplicativo');
  return {
    definitions,
    chars: JSON.stringify(definitions).length,
    base,
    baseChars: JSON.stringify(base).length,
  };
}
let catalogue: ReturnType<typeof describe> | undefined;
export const interfaceTools = () => (catalogue ??= describe());
export async function decodeView(name: unknown, raw: unknown) {
  const view = readView(name, raw);
  if (view.tool === 'miniapp') (await import('./miniDocument')).checkDocument(view.props);
  return view;
}
