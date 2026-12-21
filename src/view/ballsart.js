import { svg } from './svg.js';
import { BALL, MACHINE } from '../obstacles/balls/layout.js';

/**
 * The pictures of the ball bridge, as SVG in the approved drawn style: a ball of every colour, the
 * empty place that shows its colour as a dashed ring, the ball machine (white body with a crank,
 * the glass globe is drawn over the balls) and the tray. Sizes are in stage pixels.
 */
const hex = (color) => '#' + color.toString(16).padStart(6, '0');
const SIDE = 2 * BALL + 16; // 96, a multiple of 16

export const ballKey = (color) => `balls-ball-${color}`;
export const ringKey = (color) => `balls-ring-${color}`;
export const MACHINE_KEY = 'balls-machine';
export const GLASS_KEY = 'balls-glass';
export const TRAY_KEY = 'balls-tray';
export const MACHINE_SIZE = { width: 160, height: 128 }; // the picture of the body; its middle is the body's middle
export const GLASS_SIDE = 2 * MACHINE.globe + 16;

const c = SIDE / 2;
const DARK = '#12343b';
// Every ball and every place sits on its own white plate with a dark edge, so its colour is seen
// against white, never against the water, the meadow or the sky (docs/ux-guide.md, "Colours").
const ball = (color) =>
  svg(
    SIDE,
    SIDE,
    `<circle cx="${c}" cy="${c + 3}" r="${BALL}" fill="#000" opacity=".18"/>` +
      `<circle cx="${c}" cy="${c}" r="${BALL - 1}" fill="${DARK}"/><circle cx="${c}" cy="${c}" r="${BALL - 4}" fill="#fff"/>` +
      `<circle cx="${c}" cy="${c}" r="${BALL - 9}" fill="${hex(color)}"/><circle cx="${c - BALL * 0.32}" cy="${c - BALL * 0.34}" r="${BALL * 0.18}" fill="#fff" opacity=".6"/>`,
  );
// An empty place: a white plate with a dark edge, its colour as a thick dashed ring and a dot.
const ring = (color) =>
  svg(
    SIDE,
    SIDE,
    `<circle cx="${c}" cy="${c}" r="${BALL - 1}" fill="#fff" stroke="${DARK}" stroke-width="4"/>` +
      `<circle cx="${c}" cy="${c}" r="${BALL - 13}" fill="none" stroke="${hex(color)}" stroke-width="12" stroke-dasharray="16 7"/>` +
      `<circle cx="${c}" cy="${c}" r="${BALL * 0.26}" fill="${hex(color)}"/>`,
  );

function machine() {
  const { width: w, height: h } = MACHINE_SIZE;
  const bw = MACHINE.width;
  const bh = MACHINE.body;
  const x = (w - bw) / 2 - 10;
  const y = (h - bh) / 2;
  return svg(
    w,
    h,
    `<rect x="${x}" y="${y + 6}" width="${bw}" height="${bh}" rx="18" fill="#000" opacity=".12"/>` +
      `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="18" fill="#fff" stroke="#3a4a5a" stroke-width="6"/>` +
      `<rect x="${x + 14}" y="${y + 8}" width="14" height="${bh - 16}" rx="7" fill="#dfe8ef"/>` +
      // the spout on the right, where the ball comes out
      `<path d="M${x + bw - 4} ${y + bh - 44} h22 a10 10 0 0 1 10 10 v14 h-32Z" fill="#3a4a5a"/>` +
      // the crank
      `<rect x="${x + bw / 2 - 22}" y="${y + 30}" width="44" height="44" rx="22" fill="#3a4a5a"/><path d="M${x + bw / 2} ${y + 52} L${x + bw / 2 + 32} ${y + 28}" stroke="#3a4a5a" stroke-width="9" stroke-linecap="round"/><circle cx="${x + bw / 2 + 34}" cy="${y + 26}" r="11" fill="#ffd84d" stroke="#3a4a5a" stroke-width="4"/>`,
  );
}

const glass = () => {
  const s = GLASS_SIDE;
  const r = MACHINE.globe;
  return svg(
    s,
    s,
    `<circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="#3a4a5a" stroke-width="6"/><path d="M${s / 2 - r * 0.72} ${s / 2 - r * 0.25} Q${s / 2 - r * 0.6} ${s / 2 - r * 0.75} ${s / 2 - r * 0.15} ${s / 2 - r * 0.85}" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" opacity=".85"/>`,
  );
};

const tray = () =>
  svg(
    112,
    48,
    '<path d="M4 8 h104 l-12 34 h-80Z" fill="#d99a5b" stroke="#8a5a2f" stroke-width="5" stroke-linejoin="round"/>',
  );

/** The pictures a task needs, as { key: svg } for makeTextures. */
export function ballsTextures(params) {
  const out = { [MACHINE_KEY]: machine(), [GLASS_KEY]: glass(), [TRAY_KEY]: tray() };
  params.colors.forEach((color) => {
    out[ballKey(color)] = ball(color);
    out[ringKey(color)] = ring(color);
  });
  return out;
}
