/** Tiny DOM helper: h('div', { class: 'x', onclick }, 'text', child). Text is never parsed as HTML. */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html')
      el.innerHTML = v; // only for our own SVG markup
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function mount(id, ...children) {
  const root = document.getElementById(id);
  root.replaceChildren(...children);
  root.scrollTop = 0;
  return root;
}

/** Shows exactly one page: 'landing' or 'parents'. */
export function showPage(id) {
  for (const p of document.querySelectorAll('.page')) p.hidden = p.id !== id;
  window.scrollTo(0, 0);
}
