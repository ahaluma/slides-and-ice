import { STAGE } from '../stage.js';

/**
 * Where everything of the locker wall is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child, the wall of
 * lockers (the speaker on its top), the door and the slide behind it. Door and slide stand where
 * they stand at the other automats.
 */
export { STAGE };

export const AT = {
  piko: { x: 96, y: 650 },
  child: { x: 222, y: 648 },
  wall: { x: 384, y: 226, width: 380, height: 414 },
  speaker: { x: 574, y: 196, r: 40 }, // on top of the wall
  door: { x: 860, top: 436, width: 120 },
  lamp: { x: 860, y: 408 },
  sign: { x: 860, y: 352 },
  slide: { x: 884, y: 273 },
};

/** Inside the wall's frame, where the lockers are. */
const PAD = 24;
const GAP = 16;

/** How the doors stand: 3 in a row, 4 as two by two, 6 as two rows of three. */
export function grid(count) {
  const cols = count === 4 ? 2 : Math.min(3, count);
  return { cols, rows: Math.ceil(count / cols) };
}

/**
 * The lockers, from top left to bottom right: [{ x, y, width, height }] (top left corner).
 * A row of three stands in the middle of the wall and is taller.
 */
export function lockerSpots(count) {
  const { cols, rows } = grid(count);
  const w = AT.wall;
  const innerW = w.width - 2 * PAD;
  const innerH = w.height - 2 * PAD - 20; // the wall's feet
  const width = (innerW - (cols - 1) * GAP) / cols;
  const height = rows === 1 ? Math.min(240, innerH) : (innerH - (rows - 1) * GAP) / rows;
  const top = w.y + PAD + (innerH - rows * height - (rows - 1) * GAP) / 2;
  return Array.from({ length: count }, (_, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    return { x: w.x + PAD + c * (width + GAP), y: top + r * (height + GAP), width, height };
  });
}

/** The middle of a locker. */
export const middle = (s) => ({ x: s.x + s.width / 2, y: s.y + s.height / 2 });

/** Size of the digit on a door: big, and a little smaller for 10. */
export function digitSize(spot, number) {
  return Math.round(Math.min(spot.height * 0.5, spot.width * (number >= 10 ? 0.55 : 0.75)));
}
