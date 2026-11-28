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

// Real replies are immediately readable. Only the explicitly opened local demo animates.
// The static and animated paths share the same safe, small markup vocabulary.
const settleMs = 300,
  maxLeadMs = 2600;
function layOut(text: string, animate: boolean, sources?: Source[]) {
  // Measure the whole phrase before timing it: even a very long answer gets
  // a continuous wave rather than an indefinitely long queue of letters.
  const batch = animate ? Math.max(1, Math.ceil((text.match(/\S+/gu)?.length || 1) / 44)) : 1;
  let beats = 0,
    count = 0;
  function inline(line: string) {
    return line.split(/(\*\*[^*\n]+\*\*)/g).flatMap((s, i) => {
      const bold = i % 2 === 1,
        part = bold ? s.slice(2, -2) : s;
      return (sources ? part.split(/(\[[123]\])/g) : [part]).filter(Boolean).map((value) => {
        const citation = /^\[([123])\]$/.exec(value),
          source = citation ? sources?.[Number(citation[1]) - 1] : undefined;
        const words = animate ? value.match(/\S+\s*|\s+/gu) || [] : [];
        const runs = [];
        for (let j = 0; j < words.length; j += batch) {
          const run = words.slice(j, j + batch).join(''),
            ink = run.trimEnd();
          const at = beats,
            hold = !ink ? 0 : /[.!?;:]$/u.test(ink) ? 104 : ink.endsWith(',') ? 80 : 56;
          beats += hold;
          if (ink) count++;
          runs.push({ ink, tail: run.slice(ink.length), at, hold });
        }
        return { bold, value, runs, source };
      });
    });
  }
  const blocks = text.split(/\n\s*\n/).map((p) => {
    const lines = p.split('\n');
    if (lines.every((l) => /^\s*[-*] +/.test(l)))
      return { kind: 'ul', rows: lines.map((l) => inline(l.replace(/^\s*[-*] +/, ''))) };
    if (lines.every((l) => /^\s*\d{1,3}[.)] +/.test(l)))
      return {
        kind: 'ol',
        start: parseInt(lines[0], 10),
        rows: lines.map((l) => inline(l.replace(/^\s*\d{1,3}[.)] +/, ''))),
      };
    return { kind: 'p', rows: [inline(p)] };
  });
  // Pathological markup can create many tiny runs despite batching. Prefer a
  // static answer to hundreds of compositor layers. Normal wrapping and all
  // whitespace, including between bold and plain runs, stay intact.
  const play = count > 0 && count <= 96,
    pace = Math.min(1, maxLeadMs / (beats || 1));
  const style = play ? ({ '--ink-settle': settleMs + 'ms' } as CSSProperties) : undefined;
  const body = blocks.map((block, b) => {
    const rows = block.rows.map((row) =>
      row.map(({ value, bold, runs, source }, i) => {
        const bits = play
          ? runs.map(({ ink, tail, at, hold }, j) => (
              <Fragment key={j}>
                {ink && (
                  <span
                    className={'ink-token' + (/\s/u.test(ink) ? '' : ' ink-word')}
                    style={
                      {
                        '--ink-at': Math.round(at * pace) + 'ms',
                        '--ink-hold': Math.round(hold * pace) + 'ms',
                      } as CSSProperties
                    }
                  >
                    {ink}
                  </span>
                )}
                {tail}
              </Fragment>
            ))
          : value;
        const content = bold ? <strong>{bits}</strong> : bits;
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
            {content}
          </a>
        ) : (
          <Fragment key={i}>{content}</Fragment>
        );
      }),
    );
    if (block.kind === 'p')
      return (
        <p className="reply-prose" key={b} style={style}>
          {rows[0]}
        </p>
      );
    const items = rows.map((row, j) => {
      // Bring the list marker in with that line, not before its words.
      const start = play ? (block.rows[j].find((run) => run.runs.length)?.runs[0].at ?? 0) : 0;
      return (
        <li
          key={j}
          className={play ? 'ink-item' : undefined}
          style={
            play ? ({ '--row-at': Math.round(start * pace) + 'ms' } as CSSProperties) : undefined
          }
        >
          {row}
        </li>
      );
    });
    return block.kind === 'ul' ? (
      <ul className="reply-prose" key={b} style={style}>
        {items}
      </ul>
    ) : (
      <ol className="reply-prose" start={block.start} key={b} style={style}>
        {items}
      </ol>
    );
  });
  return { body, duration: play ? Math.ceil(beats * pace) + settleMs : 0 };
}
export const motionQuery = '(prefers-reduced-motion: no-preference)';
export const ReplyText = memo(function ReplyText({
  text,
  demo = false,
  sources,
}: {
  sources?: Source[];
  text: string;
  demo?: boolean;
}) {
  const [finished, setFinished] = useState(false);
  const skip = useRef<HTMLButtonElement>(null);
  const finish = useCallback(() => {
    if (skip.current && document.activeElement === skip.current)
      skip.current.closest<HTMLElement>('article')?.focus({ preventScroll: true });
    setFinished(true);
  }, []);
  const { body, duration } = useMemo(
    () =>
      layOut(
        text,
        demo && !finished && !document.hidden && window.matchMedia(motionQuery).matches,
        sources,
      ),
    [text, demo, finished, sources],
  );
  useEffect(() => {
    if (!duration) return;
    const media = window.matchMedia(motionQuery);
    const check = () => {
      if (!media.matches || document.hidden) finish();
    };
    const timer = window.setTimeout(finish, duration);
    media.addEventListener('change', check);
    document.addEventListener('visibilitychange', check);
    check();
    return () => {
      clearTimeout(timer);
      media.removeEventListener('change', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [duration, finish]);
  return (
    <>
      {!!duration && (
        <button className="ink-skip" type="button" onClick={finish} ref={skip}>
          <Icon name="forward" size={14} />
          Mostrar tudo
        </button>
      )}
      {body}
    </>
  );
});
