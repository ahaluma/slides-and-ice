import { STAGE } from '../stage.js';

/**
 * Where everything of the sorting automat is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child, the machine (three
 * slots with their marks on top, a glass compartment under each), the door and the slide behind it.
 * A yellow funnel sits on top of the machine over each slot: the pieces go in there. The pieces
 * hang on a board high over the machine.
 */
export { STAGE };

export const AT = {
  piko: { x: 66, y: 650 },
  child: { x: 180, y: 648 },
  // The pieces lie on a board that hangs high over the machine, as the planks over a bridge: every
  // piece is taken down into its funnel, and no funnel lies on the way to another one.
  // `top` is the top of the board.
  board: { x: 656, top: 110 }, // left of it stay the way back and the help button
  machine: { x: 340, y: 300, width: 500, height: 340 },
  slots: [{ x: 420 }, { x: 590 }, { x: 760 }], // the middle of each slot and its compartment, far apart
  funnel: { y: 266, scale: 0.5 }, // the mouth of the funnel over each slot (the door's funnel picture)
  mark: { y: 350, r: 44 }, // the round mark over each slot: what it takes
  slot: { y: 412, width: 92 },
  compartment: { top: 432, bottom: 616, width: 110 },
  door: { x: 908, top: 436, width: 120 },
  lamp: { x: 908, y: 408 },
  sign: { x: 908, y: 352 },
  slide: { x: 932, y: 273 },
};

/**
 * How big a piece is, by its size: on the shelf, in a compartment, and as a mark. Even a small piece
 * is big enough to see and to take; a finger takes any piece within `GRAB` of its middle.
 */
export const SIZE = {
  tray: { small: 24, medium: 32, big: 41 },
  inside: { small: 20, medium: 28, big: 38 },
  mark: { small: 18, medium: 26, big: 36 },
};
export const GRAB = 46;

/** The places in a compartment, from the bottom up: [{ x, y }]. */
export function compartmentSpots(index, per) {
  const c = AT.compartment;
  const x = AT.slots[index].x;
  const step = 2 * SIZE.inside.big + 12;
  return Array.from({ length: per }, (_, k) => ({ x, y: c.bottom - 8 - SIZE.inside.big - k * step }));
}

/**
 * Where the pieces lie on the hanging board: in one row over the middle of the machine, with gaps of
 * at least a finger between the grab areas. `radii` are the pieces' radii, at most seven; each piece
 * stands on the board. Returns [{ x, y }], the middle of each piece.
 */
export const STEP = 96;
export function boardSpots(radii) {
  const n = radii.length;
  return radii.map((r, i) => ({ x: AT.board.x + (i - (n - 1) / 2) * STEP, y: AT.board.top - r - 4 }));
}

/** The board under `n` pieces: { x, width, top }. */
export const boardOf = (n) => ({ x: AT.board.x, width: n * STEP + 40, top: AT.board.top });

/**
 * Which slot takes a piece let go at (x, y): its index, or -1 (it goes back, and that is no mistake).
 * Only a slot itself catches: the mouth of its funnel, a little around it, and its column below it
 * (mark, slot and compartment). Between the columns, and over the funnels, nothing catches, so a
 * piece let go too early on its way never falls into a funnel it was not meant for.
 */
export const MOUTH = 56;
export const COLUMN = 58;
export function catchSlot(x, y) {
  return AT.slots.findIndex(
    (s) =>
      Math.hypot(x - s.x, y - AT.funnel.y) < MOUTH ||
      (Math.abs(x - s.x) < COLUMN && y > AT.funnel.y && y < STAGE.ground + 10),
  );
}
