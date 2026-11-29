import { Fragment, lazy, memo, Suspense, useId, useMemo, type ReactNode } from 'react';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import type { Nodes, Root } from 'mdast';
import type { Source } from '../research';
import { proseRuns, type Highlight, type Tone } from '../highlights';
import { HighlightKey, ReplyHighlight } from '../ReplyHighlight';
import { pageChars } from './limits';
import './document.css';

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkMath);
const Formula = lazy(() =>
  import('./Formula').catch(() => ({
    default: ({ value }: { value: string; block: boolean }) => <code>{value}</code>,
  })),
);
const Tokens = lazy(() =>
  import('./Tokens').catch(() => ({
    default: ({ text }: { text: string; lang: string }) => <>{text}</>,
  })),
);
const plain = (n: Nodes): string =>
  'children' in n
    ? n.children.map(plain).join(n.type === 'paragraph' || n.type === 'heading' ? '' : ' ')
    : 'value' in n
      ? n.value
      : 'alt' in n
        ? n.alt || ''
        : '';
export function parseDocument(text: string) {
  // The model's Markdown never becomes HTML. Bound work before rich layout;
  // keep the full, selectable literal if a document is unsuitable for it.
  let tree: Root | undefined;
  const headings = new Map<Nodes, { label: string; index: number }>();
  try {
    if (text.length > pageChars || /^(?:\s*>){25}/m.test(text) || /[\[\]*_]{128}/.test(text))
      throw Error();
    const root = parser.parse(text);
    let count = 0,
      math = 0;
    const visit = (n: Nodes, depth: number) => {
      if (
        ++count > 1600 ||
        depth > 16 ||
        ((n.type === 'math' || n.type === 'inlineMath') && ++math > 40)
      )
        throw Error();
      if (n.type === 'heading')
        headings.set(n, { label: plain(n).slice(0, 110), index: headings.size });
      if ('children' in n) n.children.forEach((c) => visit(c, depth + 1));
    };
    visit(root, 0);
    tree = root;
  } catch {
    headings.clear();
  }
  return {
    tree,
    headings,
    literal: text,
    spoken: tree ? plain(tree).replace(/\s+/gu, ' ').trim() : text,
  };
}
export type ParsedDocument = ReturnType<typeof parseDocument>;
// Only links from validated readings can navigate. Raw HTML, image URLs, node
// attributes, fenced code and model-provided links cannot execute or load media.
export function Document({
  doc,
  prefix,
  sources,
  omitLead = false,
  highlights,
}: {
  doc: ParsedDocument;
  prefix: string;
  omitLead?: boolean;
  highlights?: Highlight[];
  sources?: Source[];
}) {
  const used = new Set<Tone>();
  const render = (n: Nodes, k: number, prose = false): ReactNode => {
    const children = (paint = prose) =>
      'children' in n ? n.children.map((c, i) => render(c, i, paint)) : null;
    switch (n.type) {
      case 'root':
        return children();
      case 'heading': {
        if (omitLead && n === doc.tree?.children[0]) return null;
        const h = doc.headings.get(n)!,
          Tag = n.depth < 3 ? 'h3' : 'h4';
        return (
          <Tag key={k} id={prefix + h.index} tabIndex={-1}>
            {children()}
          </Tag>
        );
      }
      case 'paragraph':
        return <p key={k}>{children(!n.children.some((c) => c.type === 'html'))}</p>;
      case 'link':
      case 'linkReference':
        return <Fragment key={k}>{children(false)}</Fragment>;
      case 'text': {
        if (!highlights && !sources) return n.value;
        const from = n.position?.start.offset,
          to = n.position?.end.offset;
        // Markdown may normalize escapes/entities. Prefer leaving those text
        // nodes unmarked to coloring the wrong occurrence of a phrase.
        const offset =
          prose && from !== undefined && doc.literal.slice(from, to) === n.value ? from : -1;
        return (
          <Fragment key={k}>
            {proseRuns(n.value, offset, highlights, sources).map(({ value, source, tone }, i) => {
              if (source)
                return (
                  <a
                    key={i}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${value} ${source.title} (abre em outra aba)`}
                  >
                    {value}
                  </a>
                );
              if (!tone) return value;
              used.add(tone);
              return (
                <ReplyHighlight key={i} tone={tone}>
                  {value}
                </ReplyHighlight>
              );
            })}
          </Fragment>
        );
      }
      case 'emphasis':
        return <em key={k}>{children()}</em>;
      case 'strong':
        return <strong key={k}>{children()}</strong>;
      case 'delete':
        return <del key={k}>{children()}</del>;
      case 'break':
        return <br key={k} />;
      case 'thematicBreak':
        return <hr key={k} />;
      case 'blockquote':
        return <blockquote key={k}>{children()}</blockquote>;
      case 'list':
        return n.ordered ? (
          <ol key={k} start={n.start ?? 1}>
            {children()}
          </ol>
        ) : (
          <ul key={k}>{children()}</ul>
        );
      case 'listItem':
        return (
          <li key={k}>
            {typeof n.checked === 'boolean' && <b>{n.checked ? '☑ Feito · ' : '☐ A fazer · '}</b>}
            {children()}
          </li>
        );
      case 'table': {
        const row = (r: (typeof n.children)[number], i: number, head: boolean) => (
          <tr key={i}>
            {r.children.map((c, j) =>
              head ? (
                <th key={j} scope="col">
                  {c.children.map((n, i) => render(n, i))}
                </th>
              ) : (
                <td key={j}>{c.children.map((n, i) => render(n, i))}</td>
              ),
            )}
          </tr>
        );
        return (
          <div
            className="output-table"
            role="region"
            aria-label="Tabela da resposta"
            tabIndex={0}
            key={k}
          >
            <table>
              <thead>{n.children[0] && row(n.children[0], 0, true)}</thead>
              <tbody>{n.children.slice(1).map((r, i) => row(r, i, false))}</tbody>
            </table>
          </div>
        );
      }
      case 'code':
        return (
          <div key={k} className="output-code">
            <small>{n.lang?.slice(0, 30) || 'Código'} · somente leitura</small>
            <pre tabIndex={0} role="region" aria-label="Código da resposta">
              <code>
                {n.lang &&
                /^(?:js|javascript|py|python|css|json)$/.test(n.lang) &&
                n.value.length <= 4000 ? (
                  <Suspense fallback={n.value}>
                    <Tokens text={n.value} lang={n.lang} />
                  </Suspense>
                ) : (
                  n.value
                )}
              </code>
            </pre>
          </div>
        );
      case 'inlineCode':
        return <code key={k}>{n.value}</code>;
      case 'math':
      case 'inlineMath':
        return (
          <Suspense key={k} fallback={<code>{n.value}</code>}>
            <Formula block={n.type === 'math'} value={n.value} />
          </Suspense>
        );
      case 'image':
      case 'imageReference':
        return <span key={k}>[Imagem não carregada{n.alt ? ': ' + n.alt : ''}]</span>;
      case 'html':
        return <code key={k}>{n.value}</code>;
      case 'definition':
        return null;
      case 'footnoteDefinition':
        return (
          <aside key={k}>
            <b>Nota {n.label || n.identifier}</b>
            {children()}
          </aside>
        );
      case 'footnoteReference':
        return `[${n.label || n.identifier}]`;
      default:
        return <Fragment key={k}>{children()}</Fragment>;
    }
  };
  return (
    <div className="output-document">
      {doc.tree ? render(doc.tree, 0) : <p className="output-literal">{doc.literal}</p>}
      <HighlightKey used={used} />
    </div>
  );
}

export const InlineDocument = memo(function InlineDocument({
  text,
  sources,
  highlights,
}: {
  text: string;
  sources?: Source[];
  highlights?: Highlight[];
}) {
  const doc = useMemo(() => parseDocument(text), [text]);
  return (
    <Document doc={doc} prefix={useId() + '-section-'} sources={sources} highlights={highlights} />
  );
});
