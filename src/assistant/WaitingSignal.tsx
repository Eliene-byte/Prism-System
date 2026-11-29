import type { Ref } from 'react';

// Keep the dot and label mounted across provider updates so neither animation restarts.
// The live region in the composer announces the actual stage, not the animation.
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
      <span className="thinking-dot" aria-hidden="true" />
      <span className="thinking-label">Pensando</span>
      {example && <small>{message}</small>}
    </div>
  );
}
