import config from '../data/colors.json';

/**
 * The colours of the game's pieces, and the rule that keeps them far apart (docs/ux-guide.md,
 * "Colours"). Every piece whose colour means something (a pattern, a colour to sort, a colour the
 * magic machine makes, a ball colour, ...) takes its colour from `src/data/colors.json`, and the
 * colours that are seen together always form one of the allowed sets there. A set is allowed
 * only when every two of its colours stay clearly apart for normal eyes and for the three kinds
 * of colour blindness (test/colors.test.js measures it with `contrast`).
 *
 * Pure: no Phaser, no randomness.
 */
export const COLORS = config.colors;
export const SETS = config.sets;
export const MIN_CONTRAST = config.minContrast;

/** The colour `name` as CSS ('#c62828'), for SVG. */
export const css = (name) => {
  const c = COLORS[name];
  if (!c) throw new Error(`unknown colour ${name}`);
  return c;
};

/** The colour `name` as a number (0xc62828), as tasks with numeric colours keep it. */
export const colorValue = (name) => parseInt(css(name).slice(1), 16);

/** The name of a numeric colour (the opposite of `colorValue`), or undefined. */
export const colorName = (value) => Object.keys(COLORS).find((n) => colorValue(n) === value);

/** A mark drawn on a piece of colour `name` (a hole, a dot): dark on a light colour, white on a dark one. */
export const ink = (name) => (lab(rgb(name))[0] > 55 ? '#12343b' : '#ffffff');

/** The allowed set of colours with this name, as names. */
export function colorSet(name) {
  const s = SETS[name];
  if (!s) throw new Error(`unknown colour set ${name}`);
  return [...s];
}

/** Is every colour of `names` in one allowed set? */
export const inOneSet = (names) => Object.values(SETS).some((s) => names.every((n) => s.includes(n)));

// --- Measuring: CIEDE2000 between two colours, as normal eyes and colour-blind eyes see them. ---

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const clamp = (v) => Math.min(1, Math.max(0, v));

function rgb(c) {
  const n = parseInt((c.startsWith('#') ? c : css(c)).slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => toLinear(v / 255));
}

/** Machado, Oliveira & Fernandes 2009, full severity, on linear RGB. */
const VISION = {
  normal: null,
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};
export const VISIONS = Object.keys(VISION);

function lab(lin) {
  const [r, g, b] = lin;
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

function seen(c, vision) {
  const m = VISION[vision];
  let v = rgb(c);
  if (m) v = m.map((row) => clamp(row[0] * v[0] + row[1] * v[1] + row[2] * v[2]));
  // Back through gamma and 8 bits, as a screen would show it.
  return lab(v.map((x) => toLinear(Math.round(toGamma(x) * 255) / 255)));
}

function ciede2000([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const hue = (b, a) => (b === 0 && a === 0 ? 0 : (Math.atan2(b, a) / rad + 360) % 360);
  const h1p = hue(b1, a1p);
  const h2p = hue(b2, a2p);
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  const Lm = (L1 + L2) / 2;
  const Cmp = (C1p + C2p) / 2;
  let hm = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) > 180) hm += h1p + h2p < 360 ? 360 : -360;
    hm /= 2;
  }
  const T =
    1 -
    0.17 * Math.cos((hm - 30) * rad) +
    0.24 * Math.cos(2 * hm * rad) +
    0.32 * Math.cos((3 * hm + 6) * rad) -
    0.2 * Math.cos((4 * hm - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hm - 275) / 25) ** 2));
  const RC = 2 * Math.sqrt(Cmp ** 7 / (Cmp ** 7 + 25 ** 7));
  const SL = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2);
  const SC = 1 + 0.045 * Cmp;
  const SH = 1 + 0.015 * Cmp * T;
  const RT = -Math.sin(2 * dTheta * rad) * RC;
  return Math.sqrt((dLp / SL) ** 2 + (dCp / SC) ** 2 + (dHp / SH) ** 2 + RT * (dCp / SC) * (dHp / SH));
}

/** How far apart two colours (names or '#rrggbb') look (CIEDE2000) for `vision`: normal, protan, deutan or tritan. */
export const contrast = (a, b, vision = 'normal') => ciede2000(seen(a, vision), seen(b, vision));
