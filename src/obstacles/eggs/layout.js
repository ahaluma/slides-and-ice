import { STAGE } from '../stage.js';

/**
 * Where everything of the egg automat is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child under a high shelf
 * with the three baskets, the machine (the eye on its top, the egg carton in its front with the
 * lid, the place for the basket below it), the door and the slide behind it. Door and slide stand
 * where they stand at the flash window.
 */
export { STAGE };

export const AT = {
  piko: { x: 96, y: 650 },
  child: { x: 222, y: 648 },
  // A high shelf over the heads of the child and Piko: the baskets have room there and never touch them.
  bench: { x: 290, top: 420, width: 500 },
  machine: { x: 552, y: 250, width: 230, height: 390 },
  eye: { x: 667, y: 230, r: 38 }, // on top of the machine
  holder: { x: 667, y: 604 }, // where the basket that is put in stands (its bottom)
  floor: { x: 752, y: STAGE.ground + 8 }, // where eggs left over roll to, on the way in front of the machine, from the right
  door: { x: 860, top: 436, width: 120 },
  lamp: { x: 860, y: 408 },
  sign: { x: 860, y: 352 },
  slide: { x: 884, y: 273 },
};

/** An egg: 28 x 36 in the carton, a little smaller in a basket. */
export const EGG = { width: 28, height: 36, small: 0.8 };
const PITCH = { x: 38, y: 52 };
const PAD = 10;

/** The carton in the machine's front: one row of five places (half a carton) or two. */
export function carton(whole) {
  const rows = Math.ceil(whole / 5);
  const width = 5 * PITCH.x + 2 * PAD + 6;
  const height = rows * PITCH.y + 2 * PAD - 8;
  const m = AT.machine;
  return { x: m.x + (m.width - width) / 2, y: 292, width, height, rows };
}

/** The places of the carton, filled row by row from the top left: [{ x, y }]. */
export function places(whole) {
  const c = carton(whole);
  const x0 = c.x + c.width / 2 - 2 * PITCH.x;
  const y0 = c.y + PAD + PITCH.y / 2 - 4;
  return Array.from({ length: whole }, (_, i) => ({ x: x0 + (i % 5) * PITCH.x, y: y0 + Math.floor(i / 5) * PITCH.y }));
}

/** A basket: 150 wide, 92 high; it stands on its bottom. */
export const BASKET = { width: 150, height: 92, gap: 14 };

/** Where the baskets stand on the bench, from left to right: their bottom middle. */
export function basketSpots(count = 3) {
  const step = BASKET.width + BASKET.gap;
  return Array.from({ length: count }, (_, i) => ({ x: AT.bench.x + (i - (count - 1) / 2) * step, y: AT.bench.top }));
}

/**
 * The eggs of a basket, relative to its bottom middle: [{ x, y }]. Rows of five, the first five
 * on top, so 7 is seen as "five and two" just as in the carton.
 */
export function basketEggs(n) {
  const rows = Math.ceil(n / 5);
  const step = 27;
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / 5);
    const inRow = Math.min(5, n - row * 5);
    return { x: ((i % 5) - (inRow - 1) / 2) * step, y: -30 - (rows - 1 - row) * 32 };
  });
}

/** Does a basket let go at (x, y) land in the machine? The whole machine catches it, with a margin. */
export const CATCH_MARGIN = 28;
export function catches(x, y) {
  const m = AT.machine;
  return x > m.x - CATCH_MARGIN && x < m.x + m.width + CATCH_MARGIN && y > m.y - CATCH_MARGIN && y < STAGE.ground + 10;
}
