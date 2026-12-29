import { STAGE } from '../stage.js';

/**
 * Where everything of the plank bridge is in the close-up, without pictures. From left to right:
 * Piko and the child on the near bank, the river with the bridge over it, and the slide on the
 * far bank. The planks to choose from wait on a board that hangs over the bridge.
 */
export const PLANK = { width: 92, height: 68 }; // a plank at full size

export const AT = {
  piko: { x: 58, y: 650 },
  child: { x: 172, y: 648 },
  left: 300, // the edges of the two banks
  right: 880,
  deck: STAGE.ground - 5, // the middle of a lying plank
  board: { x: 590, y: 336 }, // the middle of the planks on the board
  slide: { x: 896, y: 273 },
};

/**
 * The plank bridge with the plus-1 machine (machines/magic): the machine stands on the near bank
 * between the figures and the river, as at the stone bridge. The river is narrower.
 */
export const MAGIC_AT = {
  ...AT,
  piko: { x: 49, y: 650 },
  child: { x: 134, y: 648 },
  figures: 0.6, // little room here: both figures are smaller
  machine: { x: 180 },
  left: 400,
  right: 928,
  board: { x: 664, y: 336 },
  slide: { x: 944, y: 273 },
};

/**
 * The bridge of `n` planks side by side: { scale, pitch, reach, spots }. A long bridge has
 * narrower planks; `reach` is how far from a gap's middle a plank may be let go to go in.
 */
export function deckLayout(n, at = AT) {
  const pitch = (at.right - at.left) / n;
  const scale = Math.min(1, (pitch - 6) / PLANK.width);
  return {
    scale,
    pitch,
    reach: { x: Math.max(pitch * 0.62, 56), y: 120 },
    spots: Array.from({ length: n }, (_, i) => ({ x: at.left + pitch * (i + 0.5), y: at.deck })),
  };
}

export const BOARD_SCALE = 1.15;
const BOARD_PITCH = 136;

/** The board with `k` planks to choose from: { scale, width, shelf, spots }; each plank leans a little. */
export function boardLayout(k, at = AT) {
  const first = at.board.x - ((k - 1) * BOARD_PITCH) / 2;
  return {
    scale: BOARD_SCALE,
    width: k * BOARD_PITCH + 64,
    shelf: at.board.y + (PLANK.height / 2) * BOARD_SCALE + 6,
    spots: Array.from({ length: k }, (_, i) => ({ x: first + i * BOARD_PITCH, y: at.board.y, angle: i % 2 ? 4 : -3 })),
  };
}
