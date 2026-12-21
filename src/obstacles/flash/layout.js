import { extent } from '../../core/amounts.js';
import { STAGE } from '../stage.js';

/**
 * Where everything of the flash window is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child under a high shelf
 * with the three cups, the machine (the eye on its top, the window with its flap, the place for the cup), the door
 * and the slide behind it. Door and slide stand where they stand at the ball automat.
 */
export { STAGE };

export const AT = {
  piko: { x: 96, y: 650 },
  child: { x: 222, y: 648 },
  // A high shelf over the heads of the child and Piko: the cups have room there and never touch them.
  bench: { x: 300, top: 420, width: 480 },
  machine: { x: 552, y: 250, width: 230, height: 390 },
  window: { x: 574, y: 274, width: 186, height: 166 },
  eye: { x: 667, y: 230, r: 38 }, // on top of the machine
  holder: { x: 667, y: 606 }, // where the cup that is put in stands (its bottom)
  door: { x: 860, top: 436, width: 120 },
  lamp: { x: 860, y: 408 },
  sign: { x: 860, y: 352 },
  slide: { x: 884, y: 273 },
};

/** A cup: 112 wide at the top, 120 high; it stands on its bottom. */
export const CUP = { width: 112, height: 120, gap: 42 };

/** Where the cups stand on the bench, from left to right: their bottom middle. */
export function cupSpots(count = 3) {
  const step = CUP.width + CUP.gap;
  return Array.from({ length: count }, (_, i) => ({ x: AT.bench.x + (i - (count - 1) / 2) * step, y: AT.bench.top }));
}

/** Does a cup let go at (x, y) land in the machine? The whole machine catches it, with a margin. */
export const CATCH_MARGIN = 28;
export function catches(x, y) {
  const m = AT.machine;
  return x > m.x - CATCH_MARGIN && x < m.x + m.width + CATCH_MARGIN && y > m.y - CATCH_MARGIN && y < STAGE.ground + 10;
}

/** The balls in the window: [{ x, y, r }], in the order of the task's spots. */
export function windowBalls(spots) {
  const w = AT.window;
  const pad = 8;
  const ext = extent(spots);
  const size = Math.min(56, (w.width - 2 * pad) / (2 * ext.x + 1), (w.height - 2 * pad) / (2 * ext.y + 1));
  const cx = w.x + w.width / 2;
  const cy = w.y + w.height / 2;
  return spots.map((s) => ({ x: cx + s.x * size, y: cy + s.y * size, r: size * 0.46 }));
}

/**
 * The amount on a cup as dots, relative to the cup's bottom middle: [{ x, y, r }]. Big dots in
 * the compact picture of a die, so the amount is seen at a glance and not counted off. Fingers are
 * drawn as a hand, but when the cup is compared its amount comes out as these dots too.
 */
const DICE = {
  1: [[0, 0]],
  2: [
    [-1, -1],
    [1, 1],
  ],
  3: [
    [-1, -1],
    [0, 0],
    [1, 1],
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
export function cupDots(look, n) {
  const mid = -CUP.height * 0.47;
  return DICE[n].map(([x, y]) => ({ x: x * 27, y: mid + y * 29, r: 12.5 }));
}

/**
 * When a cup is compared: the balls of the window line up in the upper row of the window, the
 * cup's dots in the lower row, one under each ball. What is left over has no partner.
 * Returns { balls: [{ x, y, r }], dots: [{ x, y, r }] }.
 */
export function compareRows(target, amount) {
  const w = AT.window;
  const n = Math.max(target, amount);
  const step = Math.min(44, (w.width - 24) / n);
  const x0 = w.x + w.width / 2 - ((n - 1) * step) / 2;
  const r = Math.min(18, step * 0.42);
  return {
    balls: Array.from({ length: target }, (_, i) => ({ x: x0 + i * step, y: w.y + w.height * 0.32, r })),
    dots: Array.from({ length: amount }, (_, i) => ({ x: x0 + i * step, y: w.y + w.height * 0.7, r: r * 0.8 })),
  };
}
