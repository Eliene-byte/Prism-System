import type { ReactNode } from 'react';
import type { RootContent } from 'hast';
import { createLowlight } from 'lowlight';
import javascript from 'highlight.js/lib/languages/javascript';
import python from 'highlight.js/lib/languages/python';
import json from 'highlight.js/lib/languages/json';
import css from 'highlight.js/lib/languages/css';
const highlight = createLowlight({ javascript, python, json, css });
const languages: Record<string, string> = {
  js: 'javascript',
  javascript: 'javascript',
  py: 'python',
  python: 'python',
  json: 'json',
  css: 'css',
};
export default function Tokens({ text, lang }: { text: string; lang: string }): ReactNode {
  if (!lang || !Object.hasOwn(languages, lang) || text.length > 4000) return text;
  function paint(n: RootContent, key: number): ReactNode {
    if (n.type === 'text') return n.value;
    if (n.type === 'element' && n.tagName === 'span')
      return (
        <span
          key={key}
          className={
            Array.isArray(n.properties.className) ? n.properties.className.join(' ') : undefined
          }
        >
          {n.children.map(paint)}
        </span>
      );
    return null;
  }
  try {
    return highlight.highlight(languages[lang], text).children.map(paint);
  } catch {
    return text;
  }
}
