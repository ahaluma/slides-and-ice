import { svg } from './svg.js';
import { AT, WEIGHT } from '../obstacles/scale/layout.js';

/**
 * The pictures of the balance automat, in the drawn style of the ball automat: a yellow body (it
 * stands out from the meadow, from the orange two-funnel automat and from every weight) with the
 * balance on top, the two pans, the glass dome over the balls, the high shelf, and the weights.
 * A weight is a square block with a handle, the digit big on it, and on the beginners' level its
 * dots beside the digit (rule 27). No weight is green or yellow. Sizes are in stage pixels.
 */
const EDGE = '#c48a00';
const INK = '#12343b';
export const WEIGHT_COLORS = { 1: '#ff8a1f', 2: '#e85d9a', 3: '#8a6ee8', 4: '#2f8fe6', 5: '#1d4e89', 6: '#a0522d' };
const DOTS = {
  1: [[0, 0]],
  2: [
    [0, -1],
    [0, 1],
  ],
  3: [
    [0, -1],
    [0, 0],
    [0, 1],
  ],
  4: [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
  5: [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1],
  ],
  6: [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ],
};

/** The top of the machine's picture: a little over the pivot, so the post and the pivot are in it. */
export const MACHINE_TOP = AT.pivot.y - 24;

function machine() {
  const m = AT.machine;
  const X = (x) => x - m.x + 10;
  const Y = (y) => y - MACHINE_TOP;
  const w = m.width;
  const h = m.height;
  const lv = AT.level;
  const px = X(AT.pivot.x);
  return svg(
    w + 20,
    Y(m.y + h) + 20,
    `<defs><linearGradient id="ym" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe680"/><stop offset="1" stop-color="#ffc928"/></linearGradient></defs>` +
      // The post and its foot.
      `<rect x="${px - 15}" y="${Y(AT.pivot.y)}" width="30" height="${Y(m.y) - Y(AT.pivot.y) + 6}" fill="${INK}"/>` +
      `<path d="M${px - 46} ${Y(m.y) + 4} L${px + 46} ${Y(m.y) + 4} L${px} ${Y(m.y) - 44}Z" fill="${INK}"/>` +
      // The body.
      `<rect x="10" y="${Y(m.y)}" width="${w}" height="${h}" rx="34" fill="url(#ym)"/>` +
      `<rect x="10" y="${Y(m.y)}" width="${w}" height="${h}" rx="34" fill="none" stroke="${EDGE}" stroke-width="6"/>` +
      `<rect x="24" y="${Y(m.y) + 14}" width="22" height="${h - 28}" rx="11" fill="#fff" opacity=".28"/>` +
      `<rect x="36" y="${Y(m.y + h) - 4}" width="50" height="18" rx="8" fill="${EDGE}"/><rect x="${w - 66}" y="${Y(m.y + h) - 4}" width="50" height="18" rx="8" fill="${EDGE}"/>` +
      // The window that shows whether the balance is level: a mark in the middle, at the bottom, that the pointer points at.
      `<rect x="${X(lv.x - lv.width / 2)}" y="${Y(lv.y) - 24}" width="${lv.width}" height="48" rx="24" fill="${INK}"/>` +
      `<rect x="${X(lv.x - lv.width / 2) + 6}" y="${Y(lv.y) - 18}" width="${lv.width - 12}" height="36" rx="18" fill="#fffbe8"/>` +
      `<path d="M${X(lv.x)} ${Y(lv.y) + 9} v8" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  );
}

const beam = () => {
  const L = 2 * AT.arm + 36;
  return svg(
    L,
    28,
    `<rect x="2" y="4" width="${L - 4}" height="20" rx="10" fill="${INK}"/><rect x="10" y="10" width="${L - 20}" height="8" rx="4" fill="#ffd84d"/><circle cx="18" cy="14" r="7" fill="#ffd84d" stroke="${INK}" stroke-width="3"/><circle cx="${L - 18}" cy="14" r="7" fill="#ffd84d" stroke="${INK}" stroke-width="3"/>`,
  );
};
const cap = () => svg(44, 44, `<circle cx="22" cy="22" r="17" fill="#ffd84d" stroke="${INK}" stroke-width="6"/>`);

/** A pan with its strings: 20 wider than the pan; the hook (where it hangs) in the middle at 6 down; the rim at 6 + hang. */
export const PAN = { width: AT.pan.width + 20, hook: 6 };
function pan() {
  const w = PAN.width;
  const rim = PAN.hook + AT.hang;
  const half = AT.pan.width / 2;
  const c = w / 2;
  return svg(
    w,
    rim + AT.pan.depth + 8,
    `<path d="M${c} ${PAN.hook} L${c - half + 10} ${rim} M${c} ${PAN.hook} L${c + half - 10} ${rim}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` +
      `<circle cx="${c}" cy="${PAN.hook}" r="5" fill="${INK}"/>` +
      `<path d="M${c - half} ${rim} H${c + half} Q${c + half - 10} ${rim + AT.pan.depth} ${c} ${rim + AT.pan.depth} Q${c - half + 10} ${rim + AT.pan.depth} ${c - half} ${rim}Z" fill="#e9eef0" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`,
  );
}

/** The pan's front lip, drawn over what lies in it, so things sit in the pan. */
function lip() {
  const w = PAN.width;
  const half = AT.pan.width / 2;
  const c = w / 2;
  return svg(
    w,
    AT.pan.depth + 8,
    `<path d="M${c - half} 3 H${c + half} Q${c + half - 10} ${3 + AT.pan.depth} ${c} ${3 + AT.pan.depth} Q${c - half + 10} ${3 + AT.pan.depth} ${c - half} 3Z" fill="#e9eef0" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M${c - half + 14} 9 H${c + half - 14}" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>`,
  );
}

/** The glass dome over the balls: they stay in their pan. 200 x 96, standing on its rim at the bottom. */
const dome = () =>
  svg(
    200,
    96,
    `<path d="M4 94 V56 a96 52 0 0 1 192 0 V94" fill="#e9fbff" fill-opacity=".32" stroke="#9adfee" stroke-width="5"/><path d="M24 54 a52 36 0 0 1 40 -30" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".8"/>`,
  );

/** The high shelf: two boards with posts down to the ground, as wide as AT.shelf plus 20, from 4 over the upper board. */
function shelf() {
  const sh = AT.shelf;
  const w = sh.width + 20;
  const Y = (y) => y - sh.boards[0] + 4;
  const h = Y(645) + 6;
  const board = (y) =>
    `<rect x="2" y="${Y(y)}" width="${w - 4}" height="22" rx="11" fill="#c98a4b" stroke="#8a5a2f" stroke-width="4"/>`;
  return svg(
    w,
    h,
    `<rect x="14" y="${Y(sh.boards[0])}" width="18" height="${h - Y(sh.boards[0])}" rx="6" fill="#9a6a36"/><rect x="${w - 32}" y="${Y(sh.boards[0])}" width="18" height="${h - Y(sh.boards[0])}" rx="6" fill="#9a6a36"/>` +
      sh.boards.map(board).join(''),
  );
}

/** A weight: 2 * (r + 8) wide; the body's middle at the picture's middle across and at WEIGHT_MIDDLE down. */
const S = WEIGHT.r;
export const WEIGHT_SIZE = { width: 2 * S + 16, height: 2 * S + WEIGHT.handle + 16 };
export const WEIGHT_MIDDLE = WEIGHT.handle + 8 + S; // from the top of the picture
function weight(n, dots) {
  const c = WEIGHT_COLORS[n];
  const cx = S + 8;
  const cy = WEIGHT_MIDDLE;
  let s =
    `<path d="M${cx - 18} ${cy - S + 2} v-${WEIGHT.handle - 4} a18 14 0 0 1 36 0 v${WEIGHT.handle - 4}" fill="none" stroke="${INK}" stroke-width="7"/>` +
    `<rect x="${cx - S}" y="${cy - S + 5}" width="${2 * S}" height="${2 * S}" rx="16" fill="#000" opacity=".2"/>` +
    `<rect x="${cx - S}" y="${cy - S}" width="${2 * S}" height="${2 * S}" rx="16" fill="${c}" stroke="${INK}" stroke-width="5"/>` +
    `<rect x="${cx - S + 8}" y="${cy - S + 7}" width="${2 * S - 16}" height="9" rx="4.5" fill="#fff" opacity=".3"/>`;
  const font =
    'font-family="system-ui,Arial,sans-serif" font-weight="800" fill="#fff" stroke="' +
    INK +
    '" stroke-width="2" paint-order="stroke"';
  if (dots) {
    s += `<text x="${cx - 10}" y="${cy + 17}" text-anchor="middle" font-size="48" ${font}>${n}</text>`;
    for (const [dx, dy] of DOTS[n])
      s += `<circle cx="${cx + 22 + dx * 7}" cy="${cy + dy * 13}" r="5" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`;
  } else {
    s += `<text x="${cx}" y="${cy + 20}" text-anchor="middle" font-size="56" ${font}>${n}</text>`;
  }
  return svg(WEIGHT_SIZE.width, WEIGHT_SIZE.height, s);
}

export const weightKey = (n, dots) => `scale-weight-${n}-${dots ? 'dots' : 'bare'}`;

/** The pictures a task needs, as { key: svg } for makeTextures. Both kinds of weight: help brings the dots back. */
export function scaleTextures(params) {
  const out = {
    'scale-machine': machine(),
    'scale-beam': beam(),
    'scale-cap': cap(),
    'scale-pan': pan(),
    'scale-lip': lip(),
    'scale-dome': dome(),
    'scale-shelf': shelf(),
  };
  for (const w of params.weights) {
    out[weightKey(w.n, true)] = weight(w.n, true);
    out[weightKey(w.n, false)] = weight(w.n, false);
  }
  return out;
}
