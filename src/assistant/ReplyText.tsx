import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { Icon } from '../components/Marks';
import type { Source } from './research';

export const motionQuery = '(prefers-reduced-motion: no-preference)';
// These are visual tokens (whole words or short runs), NOT inference tokens.
// Always lay out the complete, accepted answer first. No character timers,
// per-frame React updates or line reflow as the wave travels through the text.
const groupTarget = 36,
  groupLimit = 64,
  maxStaggerMs = 480;
function layOut(
  text: string,
  decorate: boolean,
  sources: Source[] | undefined,
  onSettled: () => void,
) {
  const batch = decorate
    ? Math.max(1, Math.ceil((text.match(/\S+/gu)?.length || 1) / groupTarget))
    : 1;
  let count = 0;
  function inline(line: string) {
    return line.split(/(\*\*[^*\n]+\*\*)/g).flatMap((part, i) => {
      const bold = i % 2 === 1,
        plain = bold ? part.slice(2, -2) : part;
      return (sources ? plain.split(/(\[[123]\])/g) : [plain]).filter(Boolean).map((value) => {
        const citation = /^\[([123])\]$/.exec(value);
        const source = citation ? sources?.[Number(citation[1]) - 1] : undefined;
        // Links stay at full contrast even while adjacent words are settling.
        const words = decorate && !source && value.trim() ? value.match(/\S+\s*|\s+/gu) || [] : [];
        const runs: string[] = [],
          startAt = count;
        for (let j = 0; j < words.length; j += batch) runs.push(words.slice(j, j + batch).join(''));
        count += runs.length;
        return { value, bold, source, runs, startAt };
      });
    });
  }
  const blocks = text.split(/\n\s*\n/).map((p) => {
    const lines = p.split('\n');
    if (lines.every((l) => /^\s*[-*] +/.test(l)))
      return { kind: 'ul' as const, rows: lines.map((l) => inline(l.replace(/^\s*[-*] +/, ''))) };
    if (lines.every((l) => /^\s*\d{1,3}[.)] +/.test(l)))
      return {
        kind: 'ol' as const,
        start: parseInt(lines[0], 10),
        rows: lines.map((l) => inline(l.replace(/^\s*\d{1,3}[.)] +/, ''))),
      };
    return { kind: 'p' as const, rows: [inline(p)] };
  });
  // Formatting boundaries can split runs. Prefer plain text to hundreds of animated spans.
  const canFlow = count > 0 && count <= groupLimit,
    stepMs = Math.min(28, maxStaggerMs / Math.max(1, count - 1));
  return {
    canFlow,
    blocks: blocks.map(({ kind, start, rows }) => {
      const content = rows.map((row) =>
        row.map(({ value, bold, source, runs, startAt }, i) => {
          const words =
            canFlow && runs.length
              ? runs.map((run, j) => (
                  <span
                    key={j}
                    className="ink-token"
                    style={
                      { '--ink-at': `${Math.round((startAt + j) * stepMs)}ms` } as CSSProperties
                    }
                    onAnimationEnd={startAt + j === count - 1 ? onSettled : undefined}
                  >
                    {run}
                  </span>
                ))
              : value;
          const bits = bold ? <strong>{words}</strong> : words;
          return source ? (
            <a
              key={i}
              className="inline-source"
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${value} ${source.title} (abre em outra aba)`}
              title={source.title}
            >
              {bits}
            </a>
          ) : (
            <Fragment key={i}>{bits}</Fragment>
          );
        }),
      );
      return {
        kind,
        start,
        children: kind === 'p' ? content[0] : content.map((line, j) => <li key={j}>{line}</li>),
      };
    }),
  };
}
export const ReplyText = memo(function ReplyText({
  text,
  reveal = false,
  sources,
}: {
  text: string;
  reveal?: boolean;
  sources?: Source[];
}) {
  // An answer opened from history (or received while hidden / in reduced motion)
  // must not start playing later on a re-render or a change of system settings.
  const [eligible] = useState(
    () => reveal && !document.hidden && window.matchMedia(motionQuery).matches,
  );
  const [settled, setSettled] = useState(false),
    skip = useRef<HTMLButtonElement>(null);
  const finish = useCallback(() => {
    if (skip.current && document.activeElement === skip.current)
      skip.current.closest<HTMLElement>('article')?.focus({ preventScroll: true });
    setSettled(true);
  }, []);
  // Finish by switching off CSS, not by replacing the text nodes: a selection
  // or a focused citation survives both the last frame and “Mostrar tudo”.
  const { blocks, canFlow } = useMemo(
    () => layOut(text, reveal && eligible, sources, finish),
    [text, reveal, eligible, sources, finish],
  );
  const flowing = canFlow && !settled;
  useEffect(() => {
    if (!flowing) return;
    const media = window.matchMedia(motionQuery);
    const check = () => {
      if (!media.matches || document.hidden) finish();
    };
    media.addEventListener('change', check);
    document.addEventListener('visibilitychange', check);
    check();
    return () => {
      media.removeEventListener('change', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [flowing, finish]);
  return (
    <>
      {flowing && (
        <button ref={skip} type="button" className="ink-skip" onClick={finish}>
          <Icon name="forward" size={14} />
          Mostrar tudo
        </button>
      )}
      {blocks.map(({ kind: Tag, start, children }, i) => (
        <Tag
          key={i}
          className="reply-prose"
          data-ink-flow={flowing || undefined}
          {...(Tag === 'ol' ? { start } : {})}
        >
          {children}
        </Tag>
      ))}
    </>
  );
});
