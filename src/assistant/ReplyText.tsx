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
const entranceQuery = `screen and ${motionQuery} and (forced-colors: none)`;
// Visual tokens, not inference tokens. The accepted text is laid out once;
// only its paint changes. Short answers get one entrance per word.
const tokenLimit = 64,
  maxStaggerMs = 1080;
function layOut(
  text: string,
  decorate: boolean,
  sources: Source[] | undefined,
  onSettled: () => void,
) {
  let wordCount = 0,
    segments = 0;
  function inline(line: string) {
    return line.split(/(\*\*[^*\n]+\*\*)/g).flatMap((part, i) => {
      const bold = i % 2 === 1,
        plain = bold ? part.slice(2, -2) : part;
      return (sources ? plain.split(/(\[[123]\])/g) : [plain]).filter(Boolean).map((value) => {
        const citation = /^\[([123])\]$/.exec(value);
        const source = citation ? sources?.[Number(citation[1]) - 1] : undefined;
        // Keep links visible. Attach whitespace to words so a formatting
        // boundary never loses a space or costs an empty animation beat.
        const words = decorate && !source && value.trim() ? value.match(/\s*\S+\s*/gu) || [] : [];
        const firstWord = wordCount;
        wordCount += words.length;
        if (words.length) segments++;
        return { value, bold, source, words, firstWord };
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
  // For long answers reserve room for a partial batch at each formatting
  // boundary. If even one span per segment exceeds the budget, stay static.
  const canFlow = wordCount > 0 && segments <= tokenLimit;
  const batch =
    wordCount <= tokenLimit ? 1 : Math.ceil(wordCount / Math.max(1, tokenLimit - segments + 1));
  const stepMs = Math.min(36, maxStaggerMs / Math.max(1, wordCount - 1));
  const delayAt = (word: number) =>
    ({ '--ink-at': `${Math.round(word * stepMs)}ms` }) as CSSProperties;
  function ink(value: string, words: string[], firstWord: number) {
    if (!canFlow || !words.length) return value;
    const tokens = [];
    for (let i = 0; i < words.length; i += batch) {
      const end = Math.min(i + batch, words.length);
      tokens.push(
        <span
          key={i}
          className="ink-token"
          style={delayAt(firstWord + i)}
          onAnimationEnd={firstWord + end === wordCount ? onSettled : undefined}
        >
          {words.slice(i, end).join('')}
        </span>,
      );
    }
    return tokens;
  }
  return {
    canFlow,
    blocks: blocks.map(({ kind, start, rows }) => {
      const content = rows.map((row) =>
        row.map(({ value, bold, source, words, firstWord }, i) => {
          const text = ink(value, words, firstWord);
          const bits = bold ? <strong>{text}</strong> : text;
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
        children:
          kind === 'p'
            ? content[0]
            : content.map((line, j) => {
                // Don't show detached bullets or numbers ahead of the words they introduce.
                const first = rows[j].find((part) => part.value.trim());
                const marker =
                  canFlow && first?.words.length ? delayAt(first.firstWord) : undefined;
                return (
                  <li key={j} className={marker ? 'ink-row' : undefined} style={marker}>
                    {line}
                  </li>
                );
              }),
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
    () => reveal && !document.hidden && window.matchMedia(entranceQuery).matches,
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
    const media = window.matchMedia(entranceQuery);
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
