import { lazy, memo, Suspense, type ComponentType } from 'react';
import { ReplyText } from '../ReplyText';
import type { Source } from '../research';
import type { ChatTurn } from '../turn';

const InlineDocument = lazy<ComponentType<{ text: string; sources?: Source[] }>>(() =>
  import('./Document')
    .then((m) => ({ default: m.InlineDocument }))
    .catch(() => ({
      default: ({ text, sources }: { text: string; sources?: Source[] }) => (
        <ReplyText text={text} sources={sources} reveal={false} />
      ),
    })),
);
// Plain prose, simple lists and bold stay on the existing low-latency path.
const rich =
  /^(?:#{1,6}\s|\s*(```|~~~|>\s)|\s*[-*] \[[xX ]\] |\s*\|?\s*:?-{3,}:?\s*\|)|^\s*\$\$|\$[^\s$\n][^$\n]{0,510}\$|`[^`\n]+`/m;
export const OutputBody = memo(function OutputBody({
  turn: t,
  fresh,
  past,
}: {
  turn: ChatTurn;
  fresh: boolean;
  past: boolean;
}) {
  if (!t.folio && !rich.test(t.reply))
    return <ReplyText text={t.reply} reveal={fresh} sources={t.readings?.sources} />;
  return (
    <>
      {t.folio && (
        <p className="output-leaf-tag">
          Caderno em partes <span> / </span> Parte {String(t.folio.part).padStart(2, '0')}
        </p>
      )}
      {t.folio && past ? (
        <p className="output-closed-title">{t.folio.titles.at(-1)}</p>
      ) : (
        <Suspense fallback={<p className="reply-prose">{t.reply}</p>}>
          <InlineDocument text={t.reply} sources={t.readings?.sources} />
        </Suspense>
      )}
    </>
  );
});
