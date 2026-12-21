import { STAGE } from '../stage.js';

/**
 * Where everything of the building-plan bridge is in the close-up, without pictures. Piko and the
 * child stand on the near bank, beside them the crate whose lid shows the plan; the grid of fields
 * lies over the river (a second row stands behind the first, a little higher); the slide is on the
 * far bank. The tiles wait on a board that hangs over the bridge.
 */
export const AT = {
  piko: { x: 40, y: 650 },
  child: { x: 150, y: 648 },
  left: 300, // the edges of the two banks
  right: 880,
  deck: STAGE.ground - 5,
  board: { x: 590, y: 200 },
  slide: { x: 896, y: 273 },
  crate: { x: 252, y: STAGE.ground - 6 }, // the bottom middle of the crate
  lid: { x: 236, y: 372 }, // the middle of the plan on its post
};

export const TILE = 104; // a tile on the board and in its field
export const PLAN_TILE = 44; // a tile on the plan
const GAP = 8;

/** The fields of a grid of `rows` x `cols`, row by row, the back row first: { pitch, spots, reach }. */
export function fieldLayout(rows, cols) {
  const pitch = Math.min((AT.right - AT.left) / cols, TILE + 30);
  const first = (AT.left + AT.right) / 2 - ((cols - 1) * pitch) / 2;
  const front = AT.deck - TILE / 2 + 2;
  const spots = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) spots.push({ x: first + c * pitch, y: front - (rows - 1 - r) * (TILE + GAP) });
  return { pitch, spots, reach: { x: pitch * 0.55, y: rows > 1 ? (TILE + GAP) * 0.55 : 120 } };
}

/** The plan on the lid, the same grid small: { width, height, spots }. Never mirrored. */
export function planLayout(rows, cols) {
  const step = PLAN_TILE + 6;
  const width = cols * step + 18;
  const height = rows * step + 18;
  const spots = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      spots.push({
        x: AT.lid.x - ((cols - 1) * step) / 2 + c * step,
        y: AT.lid.y - ((rows - 1) * step) / 2 + r * step,
      });
  return { width, height, spots };
}

const BOARD_PITCH = 132;

/** The board with `k` tiles: { width, shelf, spots }. */
export function boardLayout(k) {
  const first = AT.board.x - ((k - 1) * BOARD_PITCH) / 2;
  return {
    width: k * BOARD_PITCH + 60,
    shelf: AT.board.y + 66,
    spots: Array.from({ length: k }, (_, i) => ({ x: first + i * BOARD_PITCH, y: AT.board.y + 66 - 4 - TILE / 2 })),
  };
}
