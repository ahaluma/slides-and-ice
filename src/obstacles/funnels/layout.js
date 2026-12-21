import { STAGE } from '../stage.js';
import { extent } from '../../core/amounts.js';

/**
 * Where everything of the two-funnel automat is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child, the machine (two
 * funnels on top, the display of the whole between their tubes, the shared box, the button), the
 * door and the slide behind it. The balls lie on a board that hangs high over the machine, as the
 * planks over a bridge: each ball is taken down into a funnel, and no funnel lies on the way to the
 * other one. What each funnel wants stands on a sign beside it, on its outer side.
 */
export { STAGE };

export const AT = {
  piko: { x: 66, y: 650 },
  child: { x: 180, y: 648 },
  board: { x: 615, top: 124 }, // the hanging board with the balls; `top` is the top of the board
  machine: { x: 470, y: 250, width: 290, height: 390 },
  // The middle of each funnel's mouth: big funnels, far apart, so the child hits the one it means.
  funnels: { left: { x: 510, y: 222 }, right: { x: 720, y: 222 } },
  funnelScale: 0.62,
  // What each funnel wants (put together), or the split to make (after the board): beside each
  // funnel, on its outer side, never on the way from the board to a funnel.
  signs: { left: { x: 372, y: 236 }, right: { x: 858, y: 236 } },
  display: { x: 557, y: 264, width: 116, height: 82 },
  box: { x: 507, y: 398, width: 216, height: 108 },
  button: { x: 615, y: 572, r: 40 },
  flap: { x: 615, y: 520 },
  door: { x: 860, top: 436, width: 120 },
  lamp: { x: 860, y: 408 },
  sign: { x: 860, y: 352 },
  slide: { x: 884, y: 273 },
};

export const BALL = 21; // radius of a ball in the basket
export const BOX_BALL = 16; // radius of a ball in the box

/** The ten places of the box, two rows of five: [{ x, y }]. */
export function boxSpots() {
  const b = AT.box;
  const step = (b.width - 2 * 26) / 4;
  return Array.from({ length: 10 }, (_, i) => ({ x: b.x + 26 + (i % 5) * step, y: b.y + 30 + Math.floor(i / 5) * 48 }));
}

/** The place in the box of the k-th ball (from 0) of a side: the left ones from the top left, the right ones from the bottom right. */
export function boxPlace(side, k) {
  const spots = boxSpots();
  return side === 'left' ? spots[k] : spots[spots.length - 1 - k];
}

/** The way a ball rolls from a funnel down its glass tube into the box: [{ x, y }]. */
export function tubeWay(side, to) {
  const f = AT.funnels[side];
  const inner = side === 'left' ? 1 : -1;
  return [
    { x: f.x, y: f.y + 30 },
    { x: f.x, y: 330 },
    { x: f.x + inner * 30, y: 376 },
    { x: to.x, y: to.y },
  ];
}

/**
 * Which funnel takes a ball let go at (x, y): 'left', 'right', or null (it goes back to the board,
 * and that is no mistake). Only a funnel itself catches: its mouth, a little around it, and the
 * machine right under it. Between the funnels (over the display) nothing catches, so a ball let go
 * too early on its way never falls into the funnel it was not meant for.
 */
export const MOUTH = 64;
export const COLUMN = 64;
export function catchSide(x, y) {
  for (const side of ['left', 'right']) {
    const f = AT.funnels[side];
    if (Math.hypot(x - f.x, y - f.y) < MOUTH || (Math.abs(x - f.x) < COLUMN && y > f.y && y < STAGE.ground + 10))
      return side;
  }
  return null;
}

/**
 * The balls lie on the hanging board in one row, with clear gaps, so one can be taken cleanly. 11
 * at most. The places are given from the middle outwards, so a few balls lie in the middle.
 */
export const STEP = 54;
export function boardSpots() {
  const order = [5, 4, 6, 3, 7, 2, 8, 1, 9, 0, 10];
  return order.map((i) => ({ x: AT.board.x + (i - 5) * STEP, y: AT.board.top - BALL - 3 }));
}

/** The board under 11 balls: { x, width, top }. */
export const boardOf = () => ({ x: AT.board.x, width: 11 * STEP + 30, top: AT.board.top });

/** The whole on the display: the digit on the left, its amount as balls on the right. */
export function displayLayout(params) {
  const d = AT.display;
  const pad = 5;
  const wide = params.target > 9; // two digits need more room, and a smaller font
  const digitWidth = wide ? 54 : 40;
  const box = {
    x: d.x + pad + digitWidth,
    y: d.y + pad,
    width: d.width - 2 * pad - digitWidth,
    height: d.height - 2 * pad,
  };
  const ext = extent(params.display.spots);
  const size = Math.min(26, box.width / (2 * ext.x + 1), box.height / (2 * ext.y + 1));
  return {
    digit: { text: String(params.target), size: wide ? 42 : 56, x: d.x + pad + digitWidth / 2, y: d.y + d.height / 2 },
    balls: params.display.spots.map((s) => ({
      x: box.x + box.width / 2 + s.x * size,
      y: box.y + box.height / 2 + s.y * size,
      r: size * 0.46,
    })),
  };
}

/** Dots of a small amount on a sign, around (cx, cy): [{ x, y }], in one row. */
export function rowDots(n, cx, cy, step = 18) {
  return Array.from({ length: n }, (_, i) => ({ x: cx + (i - (n - 1) / 2) * step, y: cy }));
}

/** Dots of one part on the board, around (cx, cy): rows of three, [{ x, y }]. */
export function gridDots(n, cx, cy, step = 30) {
  const rows = Math.ceil(n / 3);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / 3);
    const inRow = Math.min(3, n - row * 3);
    return { x: cx + ((i % 3) - (inRow - 1) / 2) * step, y: cy + (row - (rows - 1) / 2) * step };
  });
}

/**
 * When the whole is not right: the balls of the box lie down at the balls of the display, one
 * each; balls left over line up on the machine, under the box. Returns [{ x, y, r, extra }].
 */
export function compareSpots(shown, inside) {
  const extras = Math.max(0, inside - shown.length);
  const m = AT.machine;
  return Array.from({ length: inside }, (_, i) => {
    if (i < shown.length) {
      const b = shown[i];
      return { x: b.x + b.r * 0.45, y: b.y + b.r * 0.45, r: b.r * 0.8, extra: false };
    }
    const k = i - shown.length;
    return { x: m.x + m.width / 2 + (k - (extras - 1) / 2) * 40, y: AT.box.y + AT.box.height + 14, r: 13, extra: true };
  });
}
