import { svg } from './svg.js';
import { AT, CARD, PLUG } from '../obstacles/plugs/layout.js';
import { hand } from './flashart.js';
import { digits } from '../core/i18n.js';

/**
 * The pictures of the plug automat, as SVG in the drawn style of the other automats: the automat
 * (dark blue panel with a wooden frame), the cards with their amounts, a plug, a socket, and the
 * lamps. Sizes are in stage pixels (see obstacles/plugs/layout.js).
 */
const EDGE = '#24325f';
const DOT = '#ef3b2f';

function machine() {
  const m = AT.machine;
  const W = m.width + 20;
  const H = m.height + 30;
  return svg(
    W,
    H,
    `<defs><linearGradient id="pm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fa4e8"/><stop offset="1" stop-color="#4a5fb0"/></linearGradient></defs>` +
      `<rect x="10" y="10" width="${m.width}" height="${m.height}" rx="34" fill="url(#pm)" stroke="${EDGE}" stroke-width="7"/>` +
      `<rect x="24" y="26" width="22" height="${m.height - 40}" rx="11" fill="#fff" opacity=".2"/>` +
      `<rect x="${m.width / 2 - 150}" y="14" width="300" height="46" rx="20" fill="#12343b"/>` +
      `<rect x="40" y="${m.height}" width="56" height="20" rx="8" fill="${EDGE}"/><rect x="${m.width - 76}" y="${m.height}" width="56" height="20" rx="8" fill="${EDGE}"/>`,
  );
}

/** A little apple, around (cx, cy), radius r. */
const apple = (cx, cy, r) =>
  `<circle cx="${cx}" cy="${cy + r * 0.1}" r="${r}" fill="#e53935" stroke="#a52020" stroke-width="2"/><rect x="${cx - 1.5}" y="${cy - r * 1.25}" width="3" height="${r * 0.6}" rx="1.5" fill="#6d4c2f"/><ellipse cx="${cx + r * 0.45}" cy="${cy - r * 0.95}" rx="${r * 0.4}" ry="${r * 0.22}" fill="#43a047"/>`;

/** A card with an amount: dots, apples, fingers, or its digit (in the digits of the child's language). */
export function card({ n, look, spots }) {
  const w = CARD.width;
  const h = CARD.height;
  let s = `<rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="16" fill="#fffbe8" stroke="#12343b" stroke-width="5"/>`;
  if (look === 'digit') {
    const text = digits(n);
    s += `<text x="${w / 2}" y="${h / 2 + 30}" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="88" font-weight="700" fill="#12343b"${text.length > 1 ? ` transform="translate(${w / 2} 0) scale(.78 1) translate(${-w / 2} 0)"` : ''}>${text}</text>`;
    return svg(w, h, s);
  }
  if (look === 'fingers') {
    if (n <= 5) s += hand(n, w / 2 + 2, h / 2 + 14);
    else s += `<g transform="translate(${w / 2} ${h / 2 + 18}) scale(.72)">${hand(5, -40, 0)}${hand(n - 5, 44, 0)}</g>`;
    return svg(w, h, s);
  }
  if (look === 'fives') {
    // A ten-frame: two rows of five cells, filled from the top left.
    const step = 22;
    const x0 = w / 2 - 2.5 * step;
    const y0 = h / 2 - step;
    for (let k = 0; k < 10; k++)
      s += `<rect x="${x0 + (k % 5) * step}" y="${y0 + Math.floor(k / 5) * step}" width="${step}" height="${step}" fill="#fff" stroke="#9db8c0" stroke-width="2"/>`;
    for (let k = 0; k < n; k++)
      s += `<circle cx="${x0 + ((k % 5) + 0.5) * step}" cy="${y0 + (Math.floor(k / 5) + 0.5) * step}" r="8.5" fill="${DOT}"/>`;
    return svg(w, h, s);
  }
  // Dots fill the card: the bigger the spread, the smaller the step.
  const xs = spots.map((p) => Math.abs(p.x));
  const ys = spots.map((p) => Math.abs(p.y));
  const unit = Math.min(24, (w / 2 - 12) / (Math.max(0, ...xs) + 0.7), (h / 2 - 12) / (Math.max(0, ...ys) + 0.7));
  const r = Math.min(13, unit * 0.48);
  for (const p of spots) {
    const cx = w / 2 + p.x * unit;
    const cy = h / 2 + p.y * unit;
    s += look === 'apples' ? apple(cx, cy, r) : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${DOT}"/>`;
  }
  return svg(w, h, s);
}

/**
 * The key of a card's picture says what the card shows, not where it hangs: textures are kept
 * between close-ups (see makeTextures), so a key by place would show the cards of an earlier plug
 * automat with the amounts of this one.
 */
export const cardKey = ({ n, look, spots }) =>
  `plugs-card-${look}-${look === 'digit' ? digits(n) : n}` +
  (spots ? '-' + spots.map((p) => `${+p.x.toFixed(2)},${+p.y.toFixed(2)}`).join('_') : '');

const plug = () =>
  svg(
    PLUG.r * 2 + 8,
    PLUG.r * 2 + 8,
    `<circle cx="${PLUG.r + 4}" cy="${PLUG.r + 4}" r="${PLUG.r}" fill="#ffc21a" stroke="#8a5a14" stroke-width="4"/><rect x="${PLUG.r - 4}" y="${PLUG.r - 8}" width="5" height="10" rx="2" fill="#8a5a14"/><rect x="${PLUG.r + 7}" y="${PLUG.r - 8}" width="5" height="10" rx="2" fill="#8a5a14"/>`,
  );
const socket = () =>
  svg(
    44,
    44,
    `<circle cx="22" cy="22" r="19" fill="#12343b" stroke="#e3eef2" stroke-width="4"/><circle cx="16" cy="22" r="3.5" fill="#e3eef2"/><circle cx="28" cy="22" r="3.5" fill="#e3eef2"/>`,
  );

export function plugsTextures(params) {
  const out = {
    'plugs-machine': machine(),
    'plugs-plug': plug(),
    'plugs-socket': socket(),
    'plugs-lamp-off': svg(36, 36, `<circle cx="18" cy="18" r="13" fill="#3d5a63"/>`),
    'plugs-lamp-on': svg(
      36,
      36,
      `<circle cx="18" cy="18" r="17" fill="#ffe476" opacity=".4"/><circle cx="18" cy="18" r="13" fill="url(#lamp)"/>`,
    ),
  };
  for (const c of [...params.left, ...params.right]) out[cardKey(c)] = card(c);
  return out;
}
