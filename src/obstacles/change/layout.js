import { STAGE } from '../stage.js';

/**
 * Where everything of the change automat is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child under a high shelf
 * with two boards (the five-rods on the upper one, the single balls on the lower one), the machine
 * (the display, the slot, the glass ten-frame, the button), the door and the slide behind it.
 */
export { STAGE };

export const AT = {
  piko: { x: 66, y: 650 },
  child: { x: 180, y: 648 },
  shelf: { x: 224, width: 424, boards: [292, 410] },
  machine: { x: 452, y: 214, width: 380, height: 426 },
  display: { x: 482, y: 236, width: 320, height: 96 },
  slot: { x: 642, y: 352, width: 220 },
  tray: { x: 482, y: 374, width: 320, height: 164 },
  button: { x: 642, y: 592, r: 40 },
  door: { x: 920, top: 436, width: 120 },
  lamp: { x: 920, y: 408 },
  sign: { x: 920, y: 352 },
  slide: { x: 944, y: 273 },
};

/** A ball in a rod (`r`), and a single ball (`one`), bigger, for small fingers. A rod is five balls in a wooden holder. */
export const BALL = { r: 16, step: 34, one: 21 };
export const ROD = { width: 5 * BALL.step + 12, height: 2 * BALL.r + 14 };
export const GRAB = 44; // a single ball is taken anywhere within GRAB of its middle

/** In the frame everything is this much bigger than on the shelf, so a rod's balls sit on the cells. */
export const TRAY = 1.5;

/** The middle of each cell of the ten-frame: [row][cell]. A cell is as far apart as the balls of a rod in the frame. */
export function cells() {
  const t = AT.tray;
  const step = BALL.step * TRAY;
  const mid = t.x + t.width / 2;
  return [0, 1].map((row) =>
    Array.from({ length: 5 }, (_, c) => ({ x: mid + (c - 2) * step, y: t.y + (row === 0 ? 42 : 122) })),
  );
}

/** Where the pieces lie on the shelf: rods on the upper board, singles on the lower, well apart. */
export function shelfSpots(rods, ones) {
  const sh = AT.shelf;
  const rodStep = ROD.width + 22;
  const oneStep = Math.min(84, (sh.width - 2 * GRAB) / Math.max(1, ones - 1));
  return {
    rods: Array.from({ length: rods }, (_, i) => ({
      x: sh.x + (i - (rods - 1) / 2) * rodStep,
      y: sh.boards[0] - ROD.height / 2 - 4,
    })),
    ones: Array.from({ length: ones }, (_, i) => ({
      x: sh.x + (i - (ones - 1) / 2) * oneStep,
      y: sh.boards[1] - BALL.one - 4,
    })),
  };
}

/** Does a piece let go at (x, y) land in the machine? The whole machine catches, with a margin. */
export const CATCH_MARGIN = 28;
export function catches(x, y) {
  const m = AT.machine;
  return x > m.x - CATCH_MARGIN && x < m.x + m.width + CATCH_MARGIN && y > m.y - 80 && y < STAGE.ground + 10;
}
