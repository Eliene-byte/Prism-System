import {
  EventType,
  type ToolCallArgsEvent,
  type ToolCallEndEvent,
  type ToolCallStartEvent,
} from '@ag-ui/core';
import { parsePartialJson } from 'ai';
import { offered, type Offer, type ToolName } from './kinds';
import { schemas } from './schema';
import { argumentLimit } from './miniLimits';
import { record } from '../artifacts';

export const silhouettes = ['Text', 'TextField', 'CheckBox', 'Button'] as const;
type Silhouette = (typeof silhouettes)[number];
export type ToolProgress = { name: ToolName; slots: number; blocks?: Silhouette[] };
type ToolEvent = ToolCallStartEvent | ToolCallArgsEvent | ToolCallEndEvent;
export type Call = { id: string; type: 'function'; function: { name: string; arguments: string } };
const invalid = () =>
  Error('A chamada de ferramenta foi interrompida ou é incompatível. Nada foi executado.');
export const validCallId = (v: unknown): v is string =>
  typeof v === 'string' && /^[A-Za-z0-9_.:-]{1,128}$/.test(v);

// A projection shared by native tool calls and json_object content deltas. Raw
// labels, values and code stay off-screen until the entire choice is accepted.
export function projectStructure(onShape?: (p: ToolProgress) => void, scope: Offer = 'full') {
  let shown = '',
    nextAuthorSample = 0;
  return async (json: string, nativeName?: ToolName) => {
    // A long HTML/JS string can span thousands of tokens without adding a
    // single visible slot. Sample the structure, not every character of code.
    if (
      !onShape ||
      json.length < nextAuthorSample ||
      (!nativeName && !json.trimStart().startsWith('{'))
    )
      return;
    // Only structural counts cross into the pending UX, never text, numbers,
    // field content, partial HTML or JS. Only local catalog silhouettes can appear.
    const { value: partial } = await parsePartialJson(json);
    const expected = nativeName ?? (record(partial) ? partial.tool : undefined);
    if (!offered(expected, scope)) return;
    const value = nativeName ? partial : record(partial) ? partial.props : undefined;
    const count = record(value)
      ? expected === 'grafico' && Array.isArray(value.dados)
        ? value.dados.length
        : expected === 'painel' && Array.isArray(value.components)
          ? value.components.length
          : Object.keys(value).filter((k) => Object.hasOwn(schemas[expected].shape, k)).length
      : 0;
    if (expected === 'miniapp')
      nextAuthorSample =
        count === Object.keys(schemas.miniapp.shape).length ? Infinity : json.length + 96;
    const slots = Math.min(8, count);
    const blocks =
      expected === 'painel' && record(value) && Array.isArray(value.components)
        ? value.components
            .slice(0, 16)
            .flatMap((n) =>
              record(n) && silhouettes.includes(n.component as Silhouette)
                ? [n.component as Silhouette]
                : [],
            )
            .slice(0, 8)
        : undefined;
    const signature = `${expected}:${slots}:${blocks?.join(',') ?? ''}`;
    if (slots && signature !== shown) {
      shown = signature;
      onShape({ name: expected, slots, ...(blocks ? { blocks } : {}) });
    }
  };
}

// One negotiated call. Translate wire deltas to AG-UI start/args/end. Keep
// argument values private until finish + [DONE] + validation + permission check.
export function toolStream(onShape?: (p: ToolProgress) => void, scope: Offer = 'full') {
  const project = projectStructure(onShape, scope);
  let call: Call | undefined,
    ended = false,
    seen = 0;
  function apply(event: ToolEvent) {
    if (ended) throw invalid();
    if (event.type === EventType.TOOL_CALL_START) {
      if (call || !offered(event.toolCallName, scope) || !validCallId(event.toolCallId))
        throw invalid();
      call = {
        id: event.toolCallId,
        type: 'function',
        function: { name: event.toolCallName, arguments: '' },
      };
    } else if (!call || event.toolCallId !== call.id) throw invalid();
    else if (event.type === EventType.TOOL_CALL_END) ended = true;
    else {
      if (call.function.arguments.length + event.delta.length > argumentLimit(call.function.name))
        throw invalid();
      call.function.arguments += event.delta;
    }
  }
  return {
    async append(raw: unknown) {
      if (!Array.isArray(raw) || raw.length !== 1) throw invalid();
      const d = raw[0];
      if (
        !record(d) ||
        d.index !== 0 ||
        !record(d.function) ||
        (d.type != null && d.type !== 'function')
      )
        throw invalid();
      if (!call) {
        if (!validCallId(d.id) || d.type !== 'function' || !offered(d.function.name, scope))
          throw invalid();
        apply({ type: EventType.TOOL_CALL_START, toolCallId: d.id, toolCallName: d.function.name });
      } else if (d.id != null || d.type != null || d.function.name != null) throw invalid(); // A continuation supplies argument fragments, not a second start.
      if (++seen > (call!.function.name === 'miniapp' ? 3200 : 800)) throw invalid();
      if (d.function.arguments != null) {
        if (typeof d.function.arguments !== 'string') throw invalid();
        apply({
          type: EventType.TOOL_CALL_ARGS,
          toolCallId: call!.id,
          delta: d.function.arguments,
        });
      }
      await project(call!.function.arguments, call!.function.name as ToolName);
    },
    close() {
      if (!call) return undefined;
      apply({ type: EventType.TOOL_CALL_END, toolCallId: call.id });
      return [call];
    },
  };
}
