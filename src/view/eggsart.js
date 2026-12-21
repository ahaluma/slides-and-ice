import { svg } from './svg.js';
import { eye } from './flashart.js';
import { AT, EGG, BASKET, carton, places, basketEggs } from '../obstacles/eggs/layout.js';

/**
 * The pictures of the egg automat, as SVG in the drawn style of the other automats: the machine
 * (warm yellow, so it is told apart from the turquoise flash window and the blue ball automat)
 * with the egg carton in its front, the carton's lid, a label with a digit for the lid, an egg,
 * the baskets with their eggs, the high shelf and the ring that marks an empty place. Sizes are in
 * stage pixels (see obstacles/eggs/layout.js).
 *
 * Contrast: the eggs are near white with a dark edge; an empty place is a deep dark hollow in a
 * light grey carton. So an empty place and an egg are told apart at a glance, by lightness alone,
 * and nothing of it lies on the meadow (docs/ux-guide.md, "Colours").
 */
const EDGE = '#9a5a0c';
const INK = '#12343b';
const CARTON = '#c9d3d9';
const HOLE = '#3b4f59';
const SHELL = '#fffaf0';
const SHELL_EDGE = '#7a5b33';
const FONT = `font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-weight="bold"`;

const eggPath = (cx, cy, w, h) => {
  const rx = w / 2;
  const top = cy - h / 2;
  const bottom = cy + h / 2;
  // An egg: narrower at the top, round at the bottom.
  return `M${cx} ${top} C${cx + rx * 0.95} ${top} ${cx + rx * 1.05} ${cy + h * 0.12} ${cx + rx} ${cy + h * 0.18} C${cx + rx * 0.95} ${bottom - h * 0.06} ${cx + rx * 0.5} ${bottom} ${cx} ${bottom} C${cx - rx * 0.5} ${bottom} ${cx - rx * 0.95} ${bottom - h * 0.06} ${cx - rx} ${cy + h * 0.18} C${cx - rx * 1.05} ${cy + h * 0.12} ${cx - rx * 0.95} ${top} ${cx} ${top}Z`;
};
const egg = (cx, cy, scale = 1) => {
  const w = EGG.width * scale;
  const h = EGG.height * scale;
  return (
    `<path d="${eggPath(cx, cy, w, h)}" fill="${SHELL}" stroke="${SHELL_EDGE}" stroke-width="${2.6 * scale}"/>` +
    `<ellipse cx="${cx - w * 0.18}" cy="${cy - h * 0.16}" rx="${w * 0.12}" ry="${h * 0.16}" fill="#fff"/>`
  );
};

/** The machine with the carton in its front: 250 x 460, its body starts at 10, 60 and is 230 x 390. */
function machine(whole, withEye) {
  const m = AT.machine;
  const rel = (x, y) => ({ x: x - m.x + 10, y: y - m.y + 60 });
  const c = carton(whole);
  const co = rel(c.x, c.y);
  const hold = rel(AT.holder.x - 78, 432);
  let s =
    `<defs><linearGradient id="em" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe082"/><stop offset="1" stop-color="#f4a321"/></linearGradient></defs>` +
    // the seat of the eye, on top, only where there is an eye
    (withEye
      ? `<rect x="111" y="40" width="28" height="30" rx="8" fill="${EDGE}"/><circle cx="125" cy="40" r="40" fill="${INK}"/>`
      : '') +
    `<rect x="10" y="60" width="230" height="390" rx="36" fill="url(#em)"/>` +
    `<rect x="10" y="60" width="230" height="390" rx="36" fill="none" stroke="${EDGE}" stroke-width="6"/>` +
    `<rect x="24" y="74" width="24" height="362" rx="12" fill="#fff" opacity=".2"/>` +
    `<rect x="30" y="440" width="50" height="18" rx="8" fill="${EDGE}"/><rect x="170" y="440" width="50" height="18" rx="8" fill="${EDGE}"/>` +
    // the carton: a dark frame, the light grey carton, one deep hollow for every place
    `<rect x="${co.x - 7}" y="${co.y - 7}" width="${c.width + 14}" height="${c.height + 14}" rx="18" fill="${INK}"/>` +
    `<rect x="${co.x}" y="${co.y}" width="${c.width}" height="${c.height}" rx="12" fill="${CARTON}"/>`;
  for (const p of places(whole)) {
    const q = rel(p.x, p.y);
    s += `<ellipse cx="${q.x}" cy="${q.y + 2}" rx="${EGG.width / 2 + 3}" ry="${EGG.height / 2 + 1}" fill="#9aa9b1"/>`;
    s += `<ellipse cx="${q.x}" cy="${q.y + 3}" rx="${EGG.width / 2}" ry="${EGG.height / 2 - 2}" fill="${HOLE}"/>`;
  }
  // the place for the basket: a dark recess with a little shelf
  s += `<rect x="${hold.x}" y="${hold.y}" width="156" height="${458 - hold.y - 34}" rx="20" fill="${INK}"/><rect x="${hold.x + 7}" y="${hold.y + 7}" width="142" height="${458 - hold.y - 48}" rx="15" fill="#6b4a12"/>`;
  s += `<rect x="${hold.x + 1}" y="${rel(0, AT.holder.y).y - 2}" width="154" height="16" rx="8" fill="#ffd23c" stroke="#e7a90f" stroke-width="4"/>`;
  return svg(250, 460, s);
}

/** The lid of the carton: as big as the carton with its frame, grey card with a bump over each place. */
function lid(whole) {
  const c = carton(whole);
  const w = c.width + 14;
  const h = c.height + 14;
  let s = `<rect width="${w}" height="${h}" rx="18" fill="#a9b8c1" stroke="${INK}" stroke-width="5"/>`;
  for (const p of places(whole))
    s += `<ellipse cx="${p.x - c.x + 7}" cy="${p.y - c.y + 7}" rx="${EGG.width / 2 + 2}" ry="${EGG.height / 2 - 3}" fill="#bfcbd2" stroke="#8597a2" stroke-width="2"/>`;
  return svg(w, h, s);
}

/** The label on the lid: the number of eggs inside, as a big dark digit on a white disc. 84 x 84. */
const label = (n) =>
  svg(
    84,
    84,
    `<circle cx="42" cy="42" r="39" fill="#fff" stroke="${INK}" stroke-width="5"/><text x="42" y="${42 + 20}" text-anchor="middle" ${FONT} font-size="58" fill="${INK}">${n}</text>`,
  );

/** The high shelf the baskets stand on: as wide as the bench, its board on top at 4, its posts down to the ground. */
function bench() {
  const w = AT.bench.width;
  return svg(
    w,
    232,
    `<rect x="14" y="14" width="18" height="218" rx="6" fill="#9a6a36"/><rect x="${w - 32}" y="14" width="18" height="218" rx="6" fill="#9a6a36"/>` +
      `<rect x="2" y="4" width="${w - 4}" height="22" rx="11" fill="url(#wood)" stroke="#8a5a2f" stroke-width="4"/>`,
  );
}

export const BASKET_PICTURE = { width: BASKET.width + 8, height: BASKET.height + 8, bottom: BASKET.height + 4 };

/** A basket with `n` eggs in rows of five (n = 0: the empty basket). Its bottom middle at BASKET_PICTURE.bottom. */
function basket(n) {
  const cx = BASKET_PICTURE.width / 2;
  const b = BASKET_PICTURE.bottom;
  const w = BASKET.width;
  let s = `<ellipse cx="${cx}" cy="${b + 1}" rx="${w * 0.42}" ry="4" fill="#000" opacity=".15"/>`;
  // the back of the tray and its floor, light, so the eggs stand out by their dark edge
  s += `<path d="M${cx - w / 2} ${b - 74} Q${cx} ${b - 92} ${cx + w / 2} ${b - 74} L${cx + w / 2 - 8} ${b} L${cx - w / 2 + 8} ${b}Z" fill="#f3dcb0" stroke="#9a6a36" stroke-width="4" stroke-linejoin="round"/>`;
  for (const e of basketEggs(n)) s += egg(cx + e.x, b + e.y, EGG.small);
  // the low front lip, woven
  s += `<rect x="${cx - w / 2 + 4}" y="${b - 13}" width="${w - 8}" height="13" rx="6" fill="#c98a4b" stroke="#9a6a36" stroke-width="3"/>`;
  for (let k = 1; k < 7; k++)
    s += `<path d="M${cx - w / 2 + 4 + (k * (w - 8)) / 7} ${b - 12} v11" stroke="#9a6a36" stroke-width="2"/>`;
  return svg(BASKET_PICTURE.width, BASKET_PICTURE.height, s);
}

export const basketKey = (n) => `eggs-basket-${n}`;
export const machineKey = (params) => `eggs-machine-${params.whole}-${params.look === 'flash' ? 'eye' : 'plain'}`;
export const EGG_PICTURE = { width: EGG.width + 6, height: EGG.height + 6 };

const pictures = {
  'eggs-eye': eye,
  'eggs-bench': bench,
  'eggs-egg': () => svg(EGG_PICTURE.width, EGG_PICTURE.height, egg(EGG_PICTURE.width / 2, EGG_PICTURE.height / 2)),
  // An empty place that is still missing: a thick yellow ring with a dark edge, seen on the grey carton.
  'eggs-ring': () =>
    svg(
      48,
      56,
      `<ellipse cx="24" cy="28" rx="20" ry="24" fill="none" stroke="${INK}" stroke-width="9"/><ellipse cx="24" cy="28" rx="20" ry="24" fill="none" stroke="#ffeb3b" stroke-width="5"/>`,
    ),
};

/** The pictures a task needs, as { key: svg } for makeTextures. */
export function eggsTextures(params) {
  const out = Object.fromEntries(Object.entries(pictures).map(([key, make]) => [key, make()]));
  out[machineKey(params)] = machine(params.whole, params.look === 'flash');
  out[`eggs-lid-${params.whole}`] = lid(params.whole);
  out[`eggs-label-${params.inside}`] = label(params.inside);
  out[basketKey(0)] = basket(0);
  for (const n of params.baskets) out[basketKey(n)] = basket(n);
  return out;
}
