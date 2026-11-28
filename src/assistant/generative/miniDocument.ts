import { parseFragment, serialize, type DefaultTreeAdapterTypes } from 'parse5';
import { badView, validId, type PropsOf } from './schema';

const tags = new Set(
  'div section p span strong em small h2 h3 ul ol li label input button output'.split(' '),
);
const properties = new Set(
  'color background-color font-size font-weight text-align display gap padding margin border border-radius width max-width'.split(
    ' ',
  ),
);
// Parse without a browser DOM: inspecting markup must never load a resource.
// No SVG, URL-valued attributes, event handlers, forms, nested frames or CSS URLs.
export function checkDocument(app: PropsOf<'miniapp'>) {
  const fragment = parseFragment(app.html, {
    onParseError: () => {
      throw badView();
    },
  });
  const ids = new Set<string>(),
    fields: string[] = [],
    actions: string[] = [],
    labels = new Set<string>(),
    needsLabel: string[] = [];
  let count = 0,
    outputs = 0;
  function walk(n: DefaultTreeAdapterTypes.ChildNode, depth: number, wrapped: boolean) {
    if (++count > 100 || depth > 8) throw badView();
    if (n.nodeName === '#text') return;
    if (
      !('tagName' in n) ||
      n.namespaceURI !== 'http://www.w3.org/1999/xhtml' ||
      !tags.has(n.tagName)
    )
      throw badView();
    const tag = n.tagName,
      attrs = Object.fromEntries(n.attrs.map((a) => [a.name, a.value]));
    for (const { name, value } of n.attrs) {
      if (name === 'id' && validId(value) && !ids.has(value)) ids.add(value);
      else if (
        name === 'class' &&
        value.split(/\s+/).length <= 4 &&
        value.split(/\s+/).every(validId)
      )
        continue;
      else if (name === 'aria-label' && value.trim() && value.length <= 100) continue;
      else if (tag === 'label' && name === 'for' && validId(value)) labels.add(value);
      else if (tag === 'button' && name === 'type' && value === 'button') continue;
      else if (
        tag === 'input' &&
        ((name === 'type' && /^(?:range|number|text)$/.test(value)) ||
          (name === 'value' && value.length <= 100) ||
          (['min', 'max', 'step'].includes(name) && /^-?\d{1,8}(?:\.\d{1,4})?$/.test(value)))
      )
        continue;
      else throw badView();
    }
    if (tag === 'input' || tag === 'button') {
      if (!attrs.id || actions.length >= 12 || attrs.id === 'inicio') throw badView();
      actions.push(attrs.id);
      if (tag === 'input') {
        fields.push(attrs.id);
        if (!wrapped && !attrs['aria-label']) needsLabel.push(attrs.id);
        n.attrs.push({ name: 'autocomplete', value: 'off' });
        if (!attrs.type || attrs.type === 'text') n.attrs.push({ name: 'maxlength', value: '180' });
      }
    }
    if (tag === 'output') outputs++;
    for (const child of n.childNodes) walk(child, depth + 1, wrapped || tag === 'label');
  }
  for (const n of fragment.childNodes) walk(n, 0, false);
  if (outputs !== 1 || !actions.length || needsLabel.some((id) => !labels.has(id))) throw badView();
  let css = app.css.trim();
  while (css) {
    const rule = /^([#.]?[a-z][\w-]*(?:\s*,\s*[#.]?[a-z][\w-]*)*)\s*\{([^{}]+)\}/i.exec(css);
    if (!rule) throw badView();
    for (const declaration of rule[2]
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean)) {
      const d = /^([a-z-]+)\s*:\s*([#\w.%, -]{1,65})$/.exec(declaration);
      if (!d || !properties.has(d[1])) throw badView();
    }
    css = css.slice(rule[0].length).trim();
  }
  return { html: serialize(fragment), fields, actions };
}
