import { parseFragment, serialize, type DefaultTreeAdapterTypes } from 'parse5';
import { badView, validId, type PropsOf } from './schema';
import { longFieldChars } from './miniLimits';
import { record } from '../artifacts';

type Node = DefaultTreeAdapterTypes.ChildNode;
type Field = { limit: number; choices?: string[] };
const tags = new Set(
  'div section p span strong em small h2 h3 ul ol li label input button select option textarea output'.split(
    ' ',
  ),
);
const properties = new Set(
  'color background-color font-size font-weight text-align display gap padding margin border border-radius width max-width'.split(
    ' ',
  ),
);
const limitedBoolean = (name: string, v: string) => v === '' || v === name;
// Ignore embedded control values when looking for the visible name of a label.
function caption(n: Node, depth = 0): string {
  if (depth > 8) throw badView();
  if ('value' in n && n.nodeName === '#text') return n.value;
  if (!('tagName' in n) || ['input', 'textarea', 'select', 'output'].includes(n.tagName)) return '';
  return n.childNodes.map((c) => caption(c, depth + 1)).join('');
}
function checkCSS(source: string) {
  let css = source.trim();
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
}
// Parse inertly and serialize ONLY the checked tree, never the original markup.
export function checkDocument(app: PropsOf<'miniapp'>) {
  checkCSS(app.css);
  const fragment = parseFragment(app.html, {
    onParseError: () => {
      throw badView();
    },
  });
  const ids = new Set<string>(),
    actions = new Set<string>(),
    fields = new Map<string, Field>(),
    labels = new Set<string>(),
    needsLabel: string[] = [];
  let count = 0,
    outputs = 0;
  function walk(
    n: Node,
    depth: number,
    parent: string,
    implicitLabel: boolean,
    insideControl: boolean,
  ) {
    if (++count > 144 || depth > 8) throw badView();
    if ('value' in n && n.nodeName === '#text') {
      if (parent === 'select' && n.value.trim()) throw badView();
      return;
    }
    if (
      !('tagName' in n) ||
      n.namespaceURI !== 'http://www.w3.org/1999/xhtml' ||
      !tags.has(n.tagName)
    )
      throw badView();
    const tag = n.tagName,
      attrs = Object.fromEntries(n.attrs.map((a) => [a.name, a.value]));
    const isField = tag === 'input' || tag === 'textarea' || tag === 'select',
      control = isField || tag === 'button' || tag === 'output';
    if (
      (insideControl && (control || tag === 'label')) ||
      (parent === 'select') !== (tag === 'option') ||
      ['textarea', 'option'].includes(parent)
    )
      throw badView();
    for (const { name, value } of n.attrs) {
      if (name === 'id' && validId(value) && !ids.has(value)) ids.add(value);
      else if (
        name === 'class' &&
        value.split(/\s+/).length <= 4 &&
        value.split(/\s+/).every(validId)
      )
        continue;
      else if (name === 'aria-label' && value.trim() && value.length <= 100) continue;
      else if (tag === 'label' && name === 'for' && validId(value)) continue;
      else if (tag === 'button' && name === 'type' && value === 'button') continue;
      else if (
        tag === 'input' &&
        ((name === 'type' && /^(?:range|number|text|checkbox)$/.test(value)) ||
          (name === 'value' && value.length <= 100) ||
          (name === 'checked' && attrs.type === 'checkbox' && limitedBoolean(name, value)) ||
          (['min', 'max', 'step'].includes(name) && /^-?\d{1,8}(?:\.\d{1,4})?$/.test(value)) ||
          (name === 'step' && value === 'any'))
      )
        continue;
      else if (
        tag === 'option' &&
        ((name === 'value' && value.trim() && value.length <= 80) ||
          (name === 'selected' && limitedBoolean(name, value)))
      )
        continue;
      else if (tag === 'textarea' && name === 'rows' && /^[1-6]$/.test(value)) continue;
      else throw badView();
    }
    if (tag === 'label' && attrs.for && caption(n).trim()) labels.add(attrs.for);
    if (isField || tag === 'button') {
      if (!attrs.id || actions.size >= 12 || attrs.id === 'inicio') throw badView();
      actions.add(attrs.id);
      if (isField) {
        const field: Field = { limit: tag === 'textarea' ? longFieldChars : 180 };
        if (!implicitLabel && !attrs['aria-label']) needsLabel.push(attrs.id);
        if (tag === 'input' && attrs.type === 'checkbox') field.choices = ['true', 'false'];
        if (tag === 'select') {
          const options = n.childNodes.filter(
            (c): c is DefaultTreeAdapterTypes.Element => 'tagName' in c && c.tagName === 'option',
          );
          const choices = options.map(
            (o) =>
              o.attrs.find((a) => a.name === 'value')?.value ??
              caption(o).trim().replace(/\s+/g, ' '),
          );
          if (
            !choices.length ||
            choices.length > 12 ||
            choices.some((v, i) => !v.trim() || v.length > 80 || !caption(options[i]).trim()) ||
            new Set(choices).size !== choices.length ||
            options.filter((o) => o.attrs.some((a) => a.name === 'selected')).length > 1
          )
            throw badView();
          // Use exactly the values we validated, even for options whose visible
          // caption contains whitespace that a browser would otherwise normalize.
          options.forEach((o, i) => {
            if (!o.attrs.some((a) => a.name === 'value'))
              o.attrs.push({ name: 'value', value: choices[i] });
          });
          field.choices = choices;
        }
        if (
          tag === 'textarea' &&
          n.childNodes.some((c) => !('value' in c) || c.value.length > longFieldChars)
        )
          throw badView();
        fields.set(attrs.id, field);
        n.attrs.push({ name: 'autocomplete', value: 'off' });
        if (tag === 'textarea' || (tag === 'input' && (!attrs.type || attrs.type === 'text')))
          n.attrs.push({ name: 'maxlength', value: String(field.limit) });
      } else if (!attrs['aria-label'] && !caption(n).trim()) throw badView();
    }
    if (tag === 'output') outputs++;
    const wrapped = tag === 'label' ? !attrs.for && !!caption(n).trim() : implicitLabel;
    for (const c of n.childNodes) walk(c, depth + 1, tag, wrapped, insideControl || control);
  }
  for (const n of fragment.childNodes) walk(n, 0, '', false, false);
  // A program with no static control can publish its first choices on inicio.
  // The host enforces that condition on the validated initialization result.
  if (outputs !== 1 || needsLabel.some((id) => !labels.has(id))) throw badView();
  return { html: serialize(fragment), fields, actions };
}
// The opaque frame may only supply snapshots of fields declared for THIS launch.
export function readFields(
  raw: unknown,
  fields: Map<string, Field>,
): raw is Record<string, string> {
  if (!record(raw) || Object.keys(raw).length !== fields.size) return false;
  for (const [key, f] of fields) {
    const v = raw[key];
    if (
      !Object.hasOwn(raw, key) ||
      typeof v !== 'string' ||
      v.length > f.limit ||
      (f.choices && !f.choices.includes(v))
    )
      return false;
  }
  return true;
}
