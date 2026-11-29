import type { ReactNode } from 'react';
import { highlightLabels, type Tone } from './highlights';
import './highlights.css';

export function ReplyHighlight({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <mark className="reply-highlight" data-tone={tone} title={highlightLabels[tone]}>
      {children}
    </mark>
  );
}

// Only explain colors actually painted in this rendering. The line patterns
// match the inline marks; hue is not the sole way to read the key.
export function HighlightKey({ used }: { used: Set<Tone> }) {
  if (!used.size) return null;
  return (
    <div className="reply-highlight-key" role="group" aria-label="Significado dos destaques">
      <span className="highlight-key-caption">Destaques</span>
      {(Object.keys(highlightLabels) as Tone[])
        .filter((tone) => used.has(tone))
        .map((tone) => (
          <span className="highlight-key-item" key={tone}>
            <i className="highlight-swatch" data-tone={tone} aria-hidden="true" />
            {highlightLabels[tone]}
          </span>
        ))}
    </div>
  );
}
