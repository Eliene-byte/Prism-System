import { Fragment, useEffect, useId, useState } from 'react';
import {
  A2UIProvider,
  A2UIRenderer,
  createCatalog,
  useA2UIActions,
  useA2UIError,
} from '@copilotkit/a2ui-renderer';
import { z } from 'zod3'; // The A2UI v0.9 binder consumes Zod 3 component definitions.
import type { PropsOf } from './schema';

const catalogId = 'prisma://catalogo/estudo';
function Hint({ label, reveal }: { label: string; reveal: string }) {
  const [open, toggle] = useState(false),
    id = useId();
  return (
    <div>
      <button
        type="button"
        className="gen-action"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => toggle(!open)}
      >
        {label}
      </button>
      <p id={id} className="gen-hint" hidden={!open}>
        {reveal}
      </p>
    </div>
  );
}
const defs = {
  Card: {
    props: z.object({
      children: z.array(z.string()).describe('REF:common_types.json#/$defs/ChildList'),
    }),
  },
  Text: { props: z.object({ text: z.string() }) },
  TextField: { props: z.object({ label: z.string() }) },
  CheckBox: { props: z.object({ label: z.string() }) },
  Button: { props: z.object({ label: z.string(), reveal: z.string() }) },
};
const catalog = createCatalog(
  defs,
  {
    Card: ({ props, children }) => (
      <div className="gen-card-layout">
        {props.children.map((id) => (
          <Fragment key={id}>{children(id)}</Fragment>
        ))}
      </div>
    ),
    Text: ({ props }) => <p>{props.text}</p>,
    TextField: ({ props }) => (
      <label className="gen-field">
        {props.label}
        <input type="text" maxLength={280} autoComplete="off" />
      </label>
    ),
    CheckBox: ({ props }) => (
      <label className="gen-check">
        <input type="checkbox" />
        {props.label}
      </label>
    ),
    Button: ({ props }) => <Hint label={props.label} reveal={props.reveal} />,
  },
  { catalogId },
); // No default catalog, URLs, functions or data-binding language.
function Draw({ components }: PropsOf<'painel'>) {
  const { processMessages, clearSurfaces } = useA2UIActions(),
    error = useA2UIError();
  useEffect(() => {
    processMessages([
      { version: 'v0.9', createSurface: { surfaceId: 'ficha', catalogId } },
      { version: 'v0.9', updateComponents: { surfaceId: 'ficha', components } },
    ]);
    return clearSurfaces;
  }, [components, processMessages, clearSurfaces]);
  return error ? (
    <p role="alert">Não foi possível montar a ficha. O resumo continua disponível.</p>
  ) : (
    <A2UIRenderer surfaceId="ficha" />
  );
}
export default function Surface(props: PropsOf<'painel'>) {
  return (
    <A2UIProvider catalog={catalog}>
      <Draw {...props} />
    </A2UIProvider>
  );
}
