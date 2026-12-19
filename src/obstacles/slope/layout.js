import { STAGE } from '../stage.js';

export { BASKET, ITEM, PILE, basketSpots, pileLayout, pileCounts } from '../seesaw/layout.js';

/**
 * Where everything of the slope bridge is in the close-up, without pictures. As the seesaw
 * bridge (seesaw/layout.js), but the rock is higher, so the board can tilt further, and a ladder
 * stands on the edge of the far bank. Its rungs are one `RUNG` apart: the level rung is where
 * the board's far end lies when both sides hold as many; every thing of difference moves it one
 * rung up or down.
 */
export const AT = {
  piko: { x: 24, y: 650 },
  child: { x: 74, y: 648 },
  left: 332, // the edges of the two banks
  right: 900,
  pivot: { x: 618, y: 490 }, // the top of the board over the rock
  ladder: { x: 942, width: 44, top: 330 }, // the middle of the ladder, its width, its top
  slide: { x: 990, y: 273 },
  pile: { x: 232, y: STAGE.ground },
};

/** The board is longer than the seesaw's, so its far end reaches past the far basket to the ladder. */
export const BOARD = { half: 300, thick: 22 };
export const RUNG = 30; // how far apart the rungs are
export const RUNGS = 4; // rungs over and under the level one

/** The board's angle in degrees when its far end stands at `rung` (+ up). */
export const angleAt = (rung) => (-Math.asin((rung * RUNG) / BOARD.half) * 180) / Math.PI;

/** The height of rung `k` on the stage: where the board's top lies when its far end is there. */
export const rungY = (k) => AT.pivot.y - k * RUNG;

/** A point of the board on the stage, for the board's angle in degrees. */
export function onBoard(p, angle) {
  const a = (angle * Math.PI) / 180;
  return { x: AT.pivot.x + p.x * Math.cos(a) - p.y * Math.sin(a), y: AT.pivot.y + p.x * Math.sin(a) + p.y * Math.cos(a) };
}

/** The far end of the board on the stage, for the angle. */
export const farEnd = (angle) => onBoard({ x: BOARD.half, y: 0 }, angle);
export const nearEnd = (angle) => onBoard({ x: -BOARD.half, y: 0 }, angle);
