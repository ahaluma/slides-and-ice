// From a point on the screen to a point on a stage of W x H that is scaled to fit and centred in root.
// Root or one of its ancestors may be turned (the pages turn #app by 90 degrees when the phone is held upright), so the point is
// taken relative to root's centre and turned back first; reading the stage's own screen box would mix up the
// axes and a dragged thing would move across the finger instead of with it.
export function toStage(root, W, H, scale, clientX, clientY) {
  const r = root.getBoundingClientRect();
  let x = clientX - (r.left + r.width / 2),
    y = clientY - (r.top + r.height / 2);
  // The turn usually sits on an ancestor (#app in css/stage.css), not on root itself, so every transform from
  // root up to the page counts. Only their turning and scaling part matters: the point is already taken
  // relative to root's centre.
  let m = new DOMMatrix(),
    turned = false;
  for (let el = root; el && el.nodeType === 1; el = el.parentElement) {
    const t = getComputedStyle(el).transform;
    if (!t || t === 'none') continue;
    const a = new DOMMatrix(t);
    a.e = 0;
    a.f = 0;
    m = a.multiply(m);
    turned = true;
  }
  if (turned) {
    const q = m.inverse().transformPoint(new DOMPoint(x, y));
    x = q.x;
    y = q.y;
  }
  return { x: x / scale + W / 2, y: y / scale + H / 2 };
}

// The box of an element in stage units, wherever root is turned.
export function boxOnStage(root, W, H, scale, el) {
  const r = el.getBoundingClientRect();
  const a = toStage(root, W, H, scale, r.left, r.top),
    b = toStage(root, W, H, scale, r.right, r.bottom);
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
}
