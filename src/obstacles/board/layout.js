import { STAGE } from '../stage.js';

/**
 * Where everything of the board bridge is in the close-up, without pictures. From left to right:
 * Piko and the child on the near bank, the boards lying on the meadow of the near bank, a small
 * stream from `left` to `right` (as wide as the task's gap), and the slide on the far bank. On
 * level 3 a big stone lies on the far bank; `rock` is the x of its side that faces the water.
 */
export const UNIT = 10; // pixels of one unit of length (tasks/length)
export const THICK = 50; // how thick a board is
const PITCH = THICK + 32; // from one row of boards to the next: room for a finger between them

export const BASE = {
  piko: { x: 52, y: 650 },
  child: { x: 172, y: 648 },
  left: 600, // the near edge of the stream; the far edge comes from the task
  field: { from: 300, to: 670 }, // the boards lie between these, each in its own row
  bottom: 584, // the middle of the lowest row
  slide: { x: 896, y: 273 },
};

export const ROCK = { width: 62, height: 56 }; // the stone on the far bank

/** The positions of a task's close-up: BASE with the far edge of its stream, the stone, and the middle of the boards. */
export function boardAt(params) {
  const right = BASE.left + params.gap * UNIT;
  return {
    ...BASE,
    right,
    rock: params.rock ? right + params.rock * UNIT : null,
    board: { x: (BASE.field.from + BASE.field.to) / 2 },
  };
}

/** The one place: the middle of the stream, where a board lies on both banks. { spots, reach, width }. */
export function deckLayout(at) {
  const width = at.right - at.left;
  return { width, spots: [{ x: (at.left + at.right) / 2, y: STAGE.ground - 8 }], reach: { x: width / 2 + 90, y: 150 } };
}

/**
 * The boards on the meadow, one in each row, the lowest just above the way: { width, shelf, spots }.
 * A spot is the left end and the middle height of a board. Flush on the left on level 1, else
 * spread by the task's offsets (0..1 of the room the board leaves in its row).
 */
export function rowsLayout(params) {
  const { from, to } = BASE.field;
  const k = params.boards.length;
  const spots = params.boards.map((b, i) => ({
    x: from + (params.offsets[i] ?? 0) * (to - from - b.len * UNIT),
    y: BASE.bottom - (k - 1 - i) * PITCH,
  }));
  const middle = (spots[0].y + spots.at(-1).y) / 2;
  return { width: to - from, shelf: middle + 50, spots };
}
