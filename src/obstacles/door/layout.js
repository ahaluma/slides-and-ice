import { extent } from '../../core/amounts.js';

/**
 * Where everything of the automatic door is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child, the basket,
 * the machine (display, counter, slot with the tube under it, button), the door, and the slide behind it.
 */
export { STAGE } from '../stage.js';
import { STAGE } from '../stage.js';

export const AT = {
  piko: { x: 96, y: 650 },
  child: { x: 222, y: 648 },
  basket: { x: 392, rim: 539 },
  machine: { x: 520, y: 300, width: 250, height: 342 },
  display: { x: 563, y: 323, width: 164, height: 82 },
  tube: { x: 548, y: 483, width: 58, height: 148 },
  counter: { x: 656, y: 448, step: { x: 19, y: 21 }, perRow: 5 }, // the first lamp, and how far the lamps are apart
  slot: { x: 577, y: 462, reach: 112 }, // `reach`: how near a ball must be let go
  button: { x: 694, y: 552, r: 44 },
  flap: { x: 694, y: 618 },
  door: { x: 860, top: 436, width: 120 },
  lamp: { x: 860, y: 408 },
  sign: { x: 860, y: 352 },
  slide: { x: 884, y: 273 }, // where the slide's cell starts (its ground line meets the stage's)
};

/**
 * Does the machine catch a ball let go at (x, y)? The whole machine catches it, not only the
 * slot: from the roof over the display down to the ground, with a margin for small fingers.
 * Near the slot always counts too.
 */
export const CATCH_MARGIN = 28;
export function catches(x, y) {
  const m = AT.machine;
  const inside =
    x > m.x - CATCH_MARGIN && x < m.x + m.width + CATCH_MARGIN && y > m.y - 60 - CATCH_MARGIN && y < STAGE.ground + 10;
  return inside || Math.hypot(x - AT.slot.x, y - AT.slot.y) < AT.slot.reach;
}

/** The basket holds its balls in rows of 5, 4, 3 and 2: 14 at most. */
export const BASKET_ROOM = 14;
export const BASKET_BALL = 23; // radius

export function basketSpots() {
  const spots = [];
  [5, 4, 3, 2].forEach((n, row) => {
    for (let i = 0; i < n; i++)
      spots.push({ x: AT.basket.x + (i - (n - 1) / 2) * 43, y: AT.basket.rim - 9 - row * 29 });
  });
  return spots;
}

/**
 * Where the balls sit in the tube, from the bottom up, for a machine that may hold up to `room`
 * balls (all that are in it at the start and all of the basket). Few balls are big and in one
 * pile; many are smaller, first zigzag, then two side by side. Returns { r, spots }.
 */
export function tubeSpots(room) {
  const t = AT.tube;
  const cx = t.x + t.width / 2;
  const floor = t.y + t.height - 4;
  if (room <= 4) return { r: 17, spots: Array.from({ length: 4 }, (_, i) => ({ x: cx, y: floor - 17 - i * 35 })) };
  if (room <= 8)
    return {
      r: 13,
      spots: Array.from({ length: 8 }, (_, i) => ({ x: cx + (i % 2 ? 9 : -9), y: floor - 13 - i * 16.5 })),
    };
  return {
    r: 10.5,
    spots: Array.from({ length: 14 }, (_, i) => ({
      x: cx + (i % 2 ? 11.5 : -11.5),
      y: floor - 10.5 - Math.floor(i / 2) * 20.5,
    })),
  };
}
export const TUBE_ROOM = 14;

/**
 * The lamps of the counter: one goes on for every ball in the machine. They stand in rows of
 * five, ten of them; a machine that can hold more (`room`) has a third row. Returns [{ x, y }].
 */
export function counterSpots(room = 10) {
  const c = AT.counter;
  const n = Math.max(10, Math.ceil(room / c.perRow) * c.perRow);
  return Array.from({ length: n }, (_, i) => ({
    x: c.x + (i % c.perRow) * c.step.x,
    y: c.y + Math.floor(i / c.perRow) * c.step.y,
  }));
}

/**
 * What the display shows for a task: { digit, balls }. The digit and its amount always stand
 * together: a digit never stands alone.
 *   digit:  { x, y, size, text } - the numeral, on the left
 *   balls:  the amount as [{ x, y, r }], in the order of the task's spots
 */
export function displayLayout(params) {
  const d = AT.display;
  const pad = 5;
  const digitWidth = params.target >= 10 ? 56 : 42;
  const box = {
    x: d.x + pad + digitWidth,
    y: d.y + pad,
    width: d.width - 2 * pad - digitWidth,
    height: d.height - 2 * pad,
  };
  const ext = extent(params.display.spots);
  const size = Math.min(26, box.width / (2 * ext.x + 1), box.height / (2 * ext.y + 1));
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  return {
    digit: { text: String(params.target), size: 60, x: d.x + pad + digitWidth / 2, y: d.y + d.height / 2 },
    balls: params.display.spots.map((s) => ({ x: cx + s.x * size, y: cy + s.y * size, r: size * 0.48 })),
  };
}

/**
 * Where the balls of the machine go when the answer is compared: the first ones lie down at the
 * balls of the display, one each; balls that are left over line up above the machine.
 * Returns [{ x, y, r, extra }] for `inside` balls.
 */
export function compareSpots(shown, inside) {
  const extras = Math.max(0, inside - shown.length);
  const m = AT.machine;
  return Array.from({ length: inside }, (_, i) => {
    if (i < shown.length) {
      const b = shown[i];
      return { x: b.x + b.r * 0.45, y: b.y + b.r * 0.45, r: b.r * 0.8, extra: false };
    }
    const k = i - shown.length;
    return { x: m.x + m.width / 2 + (k - (extras - 1) / 2) * 44, y: m.y - 78 - (k % 2) * 6, r: 19, extra: true };
  });
}
