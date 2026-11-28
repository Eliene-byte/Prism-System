import { lazy, memo, Suspense, type ComponentType } from 'react';
import { ReplyText } from '../ReplyText';
import type { Source } from '../research';
import { ContentDelivery } from './ContentDelivery';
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
  const body =
    !t.folio && !rich.test(t.reply) ? (
      <ReplyText text={t.reply} reveal={fresh && !t.asContent} sources={t.readings?.sources} />
    ) : (
      <Suspense fallback={<p className="reply-prose">{t.reply}</p>}>
        <InlineDocument text={t.reply} sources={t.readings?.sources} />
      </Suspense>
    );
  if (t.asContent)
    return (
      <ContentDelivery text={t.reply} ask={t.ask}>
        {body}
      </ContentDelivery>
    );
  if (!t.folio) return body;
  return (
    <>
      <p className="output-leaf-tag">
        Caderno em partes <span> / </span> Parte {String(t.folio.part).padStart(2, '0')}
      </p>
      {past ? <p className="output-closed-title">{t.folio.titles.at(-1)}</p> : body}
    </>
  );
});
