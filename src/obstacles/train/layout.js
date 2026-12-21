import { STAGE } from '../stage.js';

/**
 * Where everything of the parcel train is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child, the train on its
 * rails in front of the door, the door and the slide behind it. Over the middle of the train the
 * board hangs on two ropes, and under it a little shelf with the parcel, as the planks over a
 * bridge: the parcel is taken down into a wagon, and no wagon lies on the way to another one.
 */
export { STAGE };

export const AT = {
  piko: { x: 66, y: 650 },
  child: { x: 180, y: 648 },
  board: { x: 590, y: 120, width: 380, height: 130 }, // x is its middle, y its top
  shelf: { x: 590, width: 150, board: 330 }, // the little shelf with the parcel, hanging under the board
  rails: { y: 618, from: 236, to: 944 },
  door: { x: 1010, top: 436, width: 120 },
  lamp: { x: 1010, y: 408 },
  sign: { x: 1010, y: 352 },
  slide: { x: 1034, y: 273 },
};

export const WAGON = { width: 96, height: 84, gap: 12 };
export const ENGINE = { width: 140, height: 150 };
export const PARCEL = { width: 64, height: 52, grab: 54 };

/**
 * The engine and the wagons, from the left of the picture: { engine: { x }, wagons: [{ x }] } (the
 * middle of each), all standing on the rails. The engine is on the side `from`.
 */
export function trainSpots(wagons, from) {
  const length = ENGINE.width + wagons * (WAGON.width + WAGON.gap);
  const left = (AT.rails.from + AT.rails.to) / 2 - length / 2;
  const firstWagon = from === 'left' ? left + ENGINE.width + WAGON.gap : left;
  const list = Array.from({ length: wagons }, (_, i) => ({
    x: firstWagon + WAGON.width / 2 + i * (WAGON.width + WAGON.gap),
  }));
  const engine = { x: from === 'left' ? left + ENGINE.width / 2 : left + length - ENGINE.width / 2 };
  return { engine, wagons: list };
}

/** The top of a wagon, where the parcel sits. */
export const wagonTop = () => AT.rails.y - WAGON.height - 6;

/**
 * The wagon under a parcel let go at (x, y), or -1 (it goes back, and that is no mistake). Only a
 * wagon itself catches: the parcel must be laid on it or in it, not between two wagons and not
 * high over the train, so a parcel let go too early on its way down never lands in a wagon it was
 * not meant for.
 */
export function wagonAt(spots, x, y) {
  if (y < wagonTop() - 30 || y > AT.rails.y + 20) return -1;
  return spots.wagons.findIndex((w) => Math.abs(w.x - x) < WAGON.width / 2 + 4);
}

export const parcelHome = () => ({ x: AT.shelf.x, y: AT.shelf.board - PARCEL.height / 2 - 2 });
