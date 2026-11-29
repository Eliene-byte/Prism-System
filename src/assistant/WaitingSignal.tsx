import type { Ref } from 'react';

// A single breathing cursor in the reply position. The live region in the
// composer announces real provider phases; never invent percentages or tokens.
export function WaitingSignal({
  message,
  anchor,
  example = false,
}: {
  message: string;
  anchor?: Ref<HTMLDivElement>;
  example?: boolean;
}) {
  return (
    <div
      className="chat-thinking"
      ref={anchor}
      title={message}
      aria-hidden={example ? undefined : true}
    >
      <span className="wait-dot" aria-hidden="true" />
      {example && <small>{message}</small>}
    </div>
  );
}
