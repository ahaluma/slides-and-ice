import { STAGE } from '../stage.js';

/**
 * Where everything of the lift automat is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child under a shelf with
 * the loose buttons, the tower (the shaft with the cabin, the column of buttons beside it), the
 * door and the slide behind it.
 */
export { STAGE };

export const AT = {
  piko: { x: 66, y: 650 },
  child: { x: 180, y: 648 },
  shelf: { x: 228, width: 360, board: 400 },
  tower: { x: 470, y: 70, width: 330, height: 570 },
  shaft: { x: 500, width: 150 },
  column: { x: 724 },
  floors: { top: 132, bottom: 590 }, // the middle of the highest and the lowest floor
  door: { x: 920, top: 436, width: 120 },
  lamp: { x: 920, y: 408 },
  sign: { x: 920, y: 352 },
  slide: { x: 944, y: 273 },
};

/**
 * The lift with the minus-1 machine (machines/magic): the machine stands on the ground under the
 * shelf, right of the figures, and the shelf hangs higher, over the machine's funnel.
 */
export const MAGIC_AT = {
  ...AT,
  piko: { x: 49, y: 650 },
  child: { x: 134, y: 648 },
  figures: 0.6, // little room here: both figures are smaller
  shelf: { ...AT.shelf, board: 262 },
  machine: { x: 204 },
};

/** The middle height of each floor, from the top. */
export function floorYs(count) {
  const f = AT.floors;
  const step = (f.bottom - f.top) / (count - 1);
  return Array.from({ length: count }, (_, i) => f.top + i * step);
}

/** How big a button is: as big as the floors allow, never bigger than BUTTON_MAX. */
export const BUTTON_MAX = 38;
export function buttonR(count) {
  const step = (AT.floors.bottom - AT.floors.top) / (count - 1);
  return Math.min(BUTTON_MAX, step / 2 - 3);
}

/** The cabin: as high as a floor allows. */
export function cabinHeight(count) {
  const step = (AT.floors.bottom - AT.floors.top) / (count - 1);
  return Math.min(100, step - 6);
}

/** Where the loose buttons lie on the shelf. */
export function shelfSpots(n, at = AT) {
  const sh = at.shelf;
  const step = Math.min(96, (sh.width - 60) / Math.max(1, n - 1));
  return Array.from({ length: n }, (_, i) => ({ x: sh.x + (i - (n - 1) / 2) * step, y: sh.board - BUTTON_MAX - 4 }));
}

/** The missing button (index into gaps) nearest to a button let go at (x, y), or -1. */
export function gapAt(gaps, ys, x, y) {
  if (Math.abs(x - AT.column.x) > 110) return -1;
  let best = -1;
  let dist = 70;
  gaps.forEach((g, k) => {
    const d = Math.abs(ys[g] - y);
    if (d < dist) ((dist = d), (best = k));
  });
  return best;
}
