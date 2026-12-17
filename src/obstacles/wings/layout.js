import { STAGE } from '../stage.js';
import { boardLayout as planBoard } from '../plan/layout.js';

/**
 * Where everything of the butterfly bridge is in the close-up, without pictures. Piko and the
 * child stand on the near bank; over the river lies the deck, a butterfly in its middle: the fields
 * of its left wing left of the body, of its right wing right of it (a second row stands behind the
 * first, a little higher). The tiles wait on a board that hangs over the bridge, as at the
 * building-plan bridge.
 */
export const AT = {
  piko: { x: 40, y: 650 },
  child: { x: 150, y: 648 },
  left: 300,
  right: 880,
  deck: STAGE.ground - 5,
  board: { x: 590, y: 200 },
  slide: { x: 896, y: 273 },
  body: 590, // the butterfly's body, the mirror line
};

export const TILE = 104;
export const BODY = 44; // the room the body takes in the middle
const GAP = 8;

/**
 * The fields of both wings, `rows` x `side` each: { pitch, left, right, reach }. Each list goes row
 * by row (the back row first), in each row from the body outwards; right[k] mirrors left[k].
 */
export function wingLayout(rows, side) {
  const pitch = Math.min((AT.right - AT.left - BODY) / (2 * side), TILE + 30);
  const front = AT.deck - TILE / 2 + 2;
  const left = [];
  const right = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < side; c++) {
      const dx = BODY / 2 + pitch / 2 + c * pitch;
      const y = front - (rows - 1 - r) * (TILE + GAP);
      left.push({ x: AT.body - dx, y });
      right.push({ x: AT.body + dx, y });
    }
  return { pitch, left, right, reach: { x: pitch * 0.55, y: rows > 1 ? (TILE + GAP) * 0.55 : 120 } };
}

/** The board with `k` tiles, as at the building-plan bridge. */
export const boardLayout = (k) => planBoard(k);
