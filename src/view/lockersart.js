import { svg } from './svg.js';
import { AT, lockerSpots } from '../obstacles/lockers/layout.js';

/**
 * The pictures of the locker wall, as SVG in the drawn style of the other automats: the wall
 * (violet, so it is told apart from the blue ball automat, the turquoise flash window, the orange
 * two-funnel, the pink sorting and the yellow balance automat), a locker door, the inside of a
 * locker, the backpack and the speaker. Sizes are in stage pixels (see obstacles/lockers/layout.js).
 * The digits are written on the doors by the scene.
 */
const EDGE = '#4f339e';

/** The wall: its body is AT.wall, the picture starts 10 px left and above it. */
function wall() {
  const w = AT.wall;
  const W = w.width + 20;
  const H = w.height + 30;
  return svg(
    W,
    H,
    `<defs><linearGradient id="lw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b49bf5"/><stop offset="1" stop-color="#7a59d6"/></linearGradient></defs>` +
      `<rect x="10" y="10" width="${w.width}" height="${w.height}" rx="34" fill="url(#lw)" stroke="${EDGE}" stroke-width="7"/>` +
      `<rect x="24" y="26" width="22" height="${w.height - 40}" rx="11" fill="#fff" opacity=".16"/>` +
      `<rect x="40" y="${w.height}" width="56" height="20" rx="8" fill="${EDGE}"/><rect x="${w.width - 76}" y="${w.height}" width="56" height="20" rx="8" fill="${EDGE}"/>`,
  );
}

/** A locker door, width x height: light violet, vents at the top and a round knob. */
function door(width, height) {
  const vents = [0, 1, 2]
    .map(
      (k) =>
        `<rect x="${width * 0.25}" y="${14 + k * 11}" width="${width * 0.5}" height="5" rx="2.5" fill="${EDGE}" opacity=".35"/>`,
    )
    .join('');
  return svg(
    width,
    height,
    `<rect x="2.5" y="2.5" width="${width - 5}" height="${height - 5}" rx="14" fill="#efe9ff" stroke="${EDGE}" stroke-width="5"/>` +
      vents +
      `<circle cx="${width - 18}" cy="${height - 20}" r="8" fill="${EDGE}"/><circle cx="${width - 20}" cy="${height - 22}" r="2.5" fill="#fff" opacity=".7"/>`,
  );
}

/** The inside of a locker: dark, with a little shelf at the bottom. */
function inside(width, height) {
  return svg(
    width,
    height,
    `<rect width="${width}" height="${height}" rx="14" fill="#2b1d5c"/>` +
      `<rect x="8" y="${height - 22}" width="${width - 16}" height="10" rx="5" fill="#463384"/>`,
  );
}

/** The backpack: 80 x 92, orange with a yellow pocket. */
const backpack = () =>
  svg(
    80,
    92,
    `<path d="M24 22 q16 -26 32 0" fill="none" stroke="#b86d12" stroke-width="7" stroke-linecap="round"/>` +
      `<rect x="6" y="18" width="68" height="72" rx="20" fill="#f2a33a" stroke="#b86d12" stroke-width="5"/>` +
      `<rect x="18" y="50" width="44" height="28" rx="8" fill="#ffd36b" stroke="#d98d1a" stroke-width="3"/>` +
      `<rect x="34" y="46" width="12" height="8" rx="3" fill="#b86d12"/>`,
  );

/** The speaker: tap it and the number is said again. 80 x 80. */
const speaker = () =>
  svg(
    80,
    80,
    `<circle cx="40" cy="40" r="38" fill="#fff" stroke="#12343b" stroke-width="4"/>` +
      `<path d="M16 32 h10 l14 -12 v40 l-14 -12 h-10 z" fill="#12343b" stroke="#12343b" stroke-width="3" stroke-linejoin="round"/>` +
      `<path d="M48 30 q8 10 0 20 M55 23 q15 17 0 34" fill="none" stroke="#7a59d6" stroke-width="5" stroke-linecap="round"/>`,
  );

export const doorKey = (s) => `lockers-door-${Math.round(s.width)}x${Math.round(s.height)}`;
export const insideKey = (s) => `lockers-inside-${Math.round(s.width)}x${Math.round(s.height)}`;

/** The pictures a task needs, as { key: svg } for makeTextures. */
export function lockersTextures(params) {
  const out = { 'lockers-wall': wall(), 'lockers-backpack': backpack(), 'lockers-speaker': speaker() };
  for (const s of lockerSpots(params.numbers.length)) {
    out[doorKey(s)] = door(Math.round(s.width), Math.round(s.height));
    out[insideKey(s)] = inside(Math.round(s.width), Math.round(s.height));
  }
  return out;
}
