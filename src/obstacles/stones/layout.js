import { STAGE } from '../stage.js';

/**
 * Where everything of the stone bridge is in the close-up, without pictures. From left to right:
 * Piko and the child on the near bank, the river with the row of stone plates over it, and the
 * slide on the far bank. The stones to choose from wait on a board that hangs over the bridge.
 */
export const AT = {
  piko: { x: 58, y: 650 },
  child: { x: 172, y: 648 },
  left: 300, // the edges of the two banks
  right: 880,
  deck: STAGE.ground - 5, // the beam the plates lie on
  board: { x: 590, y: 200 }, // the middle of the stones on the board
  slide: { x: 896, y: 273 },
};

/**
 * The stone bridge with the magic machine (machines/magic): the machine stands on the near bank
 * between the figures and the river, so the stones go from the board into its funnel and from
 * its mouth into the holes. The river is narrower and the figures stand closer to the edge.
 */
export const MAGIC_AT = {
  ...AT,
  piko: { x: 49, y: 650 },
  child: { x: 134, y: 648 },
  figures: 0.6, // little room here: both figures are smaller
  left: 400,
  right: 928,
  board: { x: 664, y: 196 },
  slide: { x: 944, y: 273 },
};

/** How big a stone is on the stage for its size in the task data (tasks/shapes.json: big 30, small 20). */
export const GROW = 1.9;

/** The plates of `n` holes side by side: { pitch, plate: { width, height }, reach, spots } (the middle of each hole). */
export function plateLayout(n, at = AT) {
  const pitch = (at.right - at.left) / n;
  const plate = { width: Math.min(pitch - 6, 160), height: 144 };
  return {
    pitch,
    plate,
    reach: { x: Math.max(pitch * 0.6, 70), y: 130 },
    spots: Array.from({ length: n }, (_, i) => ({ x: at.left + pitch * (i + 0.5), y: at.deck - plate.height / 2 + 4 })),
  };
}

const BOARD_PITCH = 160;

/** The board with `k` stones: { width, shelf, spots }. Every stone sits on the shelf. */
export function boardLayout(k, at = AT) {
  const first = at.board.x - ((k - 1) * BOARD_PITCH) / 2;
  return {
    width: k * BOARD_PITCH + 60,
    shelf: at.board.y + 66,
    spots: Array.from({ length: k }, (_, i) => ({ x: first + i * BOARD_PITCH, y: at.board.y })),
  };
}
