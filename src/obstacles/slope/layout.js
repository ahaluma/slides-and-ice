import { ITEM, PILE } from '../seesaw/layout.js';

export { ITEM, PILE, pileCounts } from '../seesaw/layout.js';

/**
 * Where everything of the ladder bridge is in the close-up, without pictures. A drawbridge: the
 * board turns on a hinge at the edge of the near bank, where the child's path ends. Its long arm
 * reaches over the river with the far basket at its end; its short arm lies behind the hinge over
 * a pit, with the near basket that the child fills. The far bank's path lies `target` steps of
 * `RUNG` higher (one more, two more, ...) or lower (fewer) than the near path. Every thing of
 * difference moves the far end one step, so with the right load it meets the far path exactly.
 *
 * The near bank is higher than in the other close-ups (`NEAR`), so a far path under it still
 * lies over the water. Things on the board are given in the board's own measure (x along the
 * board from the hinge, y up from its top is negative); `onBoard` turns them into stage points.
 */
export const NEAR = 530; // the top of the near path
export const RUNG = 32; // one step of the far path
export const RUNGS = 4; // how far the far end can go, in steps, over and under the near path

export const AT = {
  piko: { x: 41, y: NEAR + 5 },
  child: { x: 100, y: NEAR + 3 },
  figures: 0.5, // little room here: both figures are smaller
  pile: { x: 216, y: NEAR }, // the middle of the fruit stand
  pit: { left: 352, right: 572, bottom: NEAR + 150 },
  hinge: { x: 590, y: NEAR }, // the top of the board over the hinge
  far: 958, // the edge of the far bank
  water: 668,
};

export const BOARD = { arm: 362, back: 178, thick: 22 };
export const BASKET = { near: -110, far: 250, width: 190, rim: -46, reach: { x: 115, y: 150 } };

/** The height of the far path for a task: `target` steps over the near path (under it for fewer). */
export const farGround = (target) => NEAR - target * RUNG;

/** The slide stands on the far path, its foot where the other close-ups have it on the ground. */
export const slideAt = (target) => ({ x: 1004, y: farGround(target) - 372 });

/** The board's angle in degrees when its far end stands `rung` steps over the near path. */
export const angleAt = (rung) => (-Math.asin((rung * RUNG) / BOARD.arm) * 180) / Math.PI;

/** A point of the board on the stage, for the board's angle in degrees. */
export function onBoard(p, angle) {
  const a = (angle * Math.PI) / 180;
  return {
    x: AT.hinge.x + p.x * Math.cos(a) - p.y * Math.sin(a),
    y: AT.hinge.y + p.x * Math.sin(a) + p.y * Math.cos(a),
  };
}

export const farEnd = (angle) => onBoard({ x: BOARD.arm, y: 0 }, angle);
export const backEnd = (angle) => onBoard({ x: -BOARD.back, y: 0 }, angle);

const PER_ROW = 4;
/** Where `n` things lie in a basket, on the board: rows of four on the rim, more rows on top. */
export function basketSpots(side, n) {
  const spots = [];
  for (let row = 0; row * PER_ROW < n; row++) {
    const inRow = Math.min(PER_ROW, n - row * PER_ROW);
    const step = ITEM * 2 + 2;
    for (let i = 0; i < inRow; i++)
      spots.push({ x: BASKET[side] + (i - (inRow - 1) / 2) * step, y: BASKET.rim - ITEM - row * (ITEM * 2 - 4) });
  }
  return spots;
}

/**
 * The fruit stand on the near path, as on the seesaw bridge (seesaw/layout.js, `pileLayout`):
 * shelves of three from the path up. Returns { spots: { [kind]: [{ x, y }] }, shelves }.
 */
export function pileLayout(counts) {
  const spots = {};
  const shelves = [];
  for (const [kind, n] of counts) {
    spots[kind] = [];
    for (let i = 0; i < n; i++) {
      if (i % PILE.perRow === 0) shelves.push(AT.pile.y - 4 - shelves.length * PILE.shelf);
      const x = AT.pile.x + ((i % PILE.perRow) - (PILE.perRow - 1) / 2) * PILE.step;
      spots[kind].push({ x, y: shelves.at(-1) - PILE.r });
    }
  }
  return { spots, shelves };
}
