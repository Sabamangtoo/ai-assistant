// Tiny element builder: h('p', {class:'x'}, 'text', childEl).
// Uses textContent semantics only (never HTML strings), so stored or device data cannot inject markup.
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}

/** Status pill: kind = 'ok' | 'warn' */
export const pill = (kind, text) => h('span', { class: `pill ${kind}` }, text);
