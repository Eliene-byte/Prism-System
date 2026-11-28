import type { AIMode } from './aiMode';
import { api } from '../school/model';
import { readArtifact, type Artifact, type FormatChoice } from './artifacts';
import { complete, parseModelJson, OutputBudgetError, type AIMessage } from './provider';
export const creationPath = '/assistente/criacao';
export type Recipe = { standard: string; compact: string };
export type Creation = {
  aiMode: AIMode;
  ask: string;
  id: string;
  format: FormatChoice;
  input: string;
  recipe: Recipe;
};
export type Strategy = 'adaptive' | 'compact' | 'standard';
export function creationSheet(
  ask: string,
  id: string,
  format: FormatChoice,
  recipe: Recipe,
  aiMode: AIMode,
  base?: Artifact,
): Creation {
  return {
    aiMode,
    ask,
    id,
    format,
    recipe,
    input: JSON.stringify({
      pedido: ask,
      formato: format === 'auto' ? 'Escolha o melhor formato para este pedido.' : format,
      ...(base ? { obra_de_base: base } : {}),
    }),
  };
}
export function creationMessages(sheet: Creation, kind: keyof Recipe): AIMessage[] {
  return [
    { role: 'system', content: sheet.recipe[kind] },
    { role: 'user', content: sheet.input },
  ];
}
export async function generatePiece(
  s: Creation,
  strategy: Strategy,
  viewer: string,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  async function verify() {
    const recipe = await api<Recipe>(creationPath, undefined, signal, viewer);
    if (recipe.standard !== s.recipe.standard || recipe.compact !== s.recipe.compact)
      throw new Error('A autorização da oficina mudou. Confira o envio de novo.');
    signal.throwIfAborted();
  }
  const decode = (text: string) => readArtifact(parseModelJson(text), s.format);
  async function attempt(kind: keyof Recipe) {
    const answer = await complete(creationMessages(s, kind), signal, {
      aiMode: s.aiMode,
      budget: kind,
      json: true,
      verify,
      completeAtLimit: (text) => {
        try {
          decode(text);
          return true;
        } catch {
          return false;
        }
      },
      onDispatch: () =>
        progress(
          kind === 'compact'
            ? 'Preparando a versão compacta…'
            : 'A IA está criando a peça completa…',
        ),
    });
    await verify();
    return { aiMode: answer.aiMode, art: decode(answer.content) };
  }
  try {
    return await attempt(strategy === 'compact' ? 'compact' : 'standard');
  } catch (e) {
    if (strategy !== 'adaptive' || !(e instanceof OutputBudgetError)) throw e;
    signal.throwIfAborted();
    progress('O primeiro pedido atingiu um limite. Conferindo a tentativa compacta autorizada…');
    // No partial reply, reasoning, or school record is forwarded. Verify identity
    // again before both the catalogue and POST; never retry the compact request.
    return attempt('compact');
  }
}
