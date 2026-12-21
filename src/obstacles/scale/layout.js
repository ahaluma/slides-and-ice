import { STAGE } from '../stage.js';

/**
 * Where everything of the balance automat is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child under a high shelf
 * of weights, the machine with the balance on top (the empty pan for the weights on the left,
 * next to the shelf; the balls' pan on the right), the door and the slide behind it.
 */
export { STAGE };

export const AT = {
  piko: { x: 66, y: 650 },
  child: { x: 180, y: 648 },
  // A high shelf with two boards over the heads of the child and Piko: the weights hang apart
  // there and never touch them. `boards` are the tops of the boards, the upper one first.
  shelf: { x: 214, width: 400, boards: [282, 422] },
  machine: { x: 500, y: 430, width: 320, height: 212 },
  pivot: { x: 648, y: 330 }, // where the beam turns
  arm: 115, // from the pivot to where a pan hangs
  hang: 58, // from the end of the beam down to the pan's rim
  pan: { width: 200, depth: 30 },
  level: { x: 648, y: 560, width: 132 }, // the window that shows whether the balance is level
  door: { x: 930, top: 436, width: 120 },
  lamp: { x: 930, y: 408 },
  sign: { x: 930, y: 352 },
  slide: { x: 954, y: 273 },
};

/** A weight is a square of this half-size with a handle on top; the finger takes it within GRAB. */
export const WEIGHT = { r: 40, handle: 14, inPan: 0.8 };
export const GRAB = 52;
export const BALL = 15; // the radius of a ball in the left pan

/** Which side each pan hangs on: the weights' pan on the left, next to the shelf; the balls on the right. */
export const SIDE = { weights: -1, balls: 1 };

/**
 * How far the beam turns, in degrees (clockwise: the right pan down), for a tilt (positive: the
 * weights are heavier, so their side goes down).
 */
export const MAX_ANGLE = 14;
export function angleOf(tilt) {
  if (tilt === 0) return 0;
  return SIDE.weights * Math.sign(tilt) * Math.min(MAX_ANGLE, 6 + 2 * Math.abs(tilt));
}

/** The point where a pan hangs (side -1 left, +1 right), and its rim, for the beam's angle. */
export function panAt(side, angle) {
  const a = (angle * Math.PI) / 180;
  const x = AT.pivot.x + side * AT.arm * Math.cos(a);
  const y = AT.pivot.y + side * AT.arm * Math.sin(a);
  return { x, y, rim: y + AT.hang };
}

/** Where the weights hang on the shelf: three on each board, with gaps; returns [{ x, y }] (the middle of each). */
export const PER_BOARD = 3;
export function shelfSpots(n) {
  const step = (AT.shelf.width - 2 * GRAB) / (PER_BOARD - 1);
  return Array.from({ length: n }, (_, i) => {
    const board = Math.floor(i / PER_BOARD);
    const inRow = Math.min(PER_BOARD, n - board * PER_BOARD);
    return { x: AT.shelf.x + ((i % PER_BOARD) - (inRow - 1) / 2) * step, y: AT.shelf.boards[board] - WEIGHT.r - 4 };
  });
}

/** Where the weights stand in their pan (up to three), as offsets from where it hangs: [{ dx, dy }]. */
export function panSpots(count) {
  const r = WEIGHT.r * WEIGHT.inPan;
  return Array.from({ length: count }, (_, i) => ({ dx: (i - (count - 1) / 2) * (2 * r + 4), dy: AT.hang - r - 2 }));
}

/** Where the balls lie in their pan, as offsets from where it hangs: rows of five from the bottom. */
export function ballSpots(count) {
  const rows = [];
  for (let left = count; left > 0; left -= 5) rows.push(Math.min(5, left));
  return rows.flatMap((n, row) =>
    Array.from({ length: n }, (_, k) => ({
      dx: (k - (n - 1) / 2) * (2 * BALL + 2),
      dy: AT.hang - BALL - 2 - row * (2 * BALL - 2),
    })),
  );
}

/**
 * Is a weight let go at (x, y) over the weights' pan? Everything between the shelf and the middle
 * of the balance catches, from high over the pan down to the ground.
 */
export function overPan(x, y) {
  return (
    x > AT.shelf.x + AT.shelf.width / 2 + 10 && x < AT.pivot.x - 10 && y > AT.pivot.y - 190 && y < STAGE.ground + 10
  );
}
