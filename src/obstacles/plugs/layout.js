import { STAGE } from '../stage.js';

/**
 * Where everything of the plug automat is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child, the automat (its
 * lamps on top, a column of cards with plugs on the left, a column of cards with sockets on the
 * right), the door and the slide behind it.
 */
export { STAGE };

export const AT = {
  piko: { x: 96, y: 650 },
  child: { x: 222, y: 648 },
  machine: { x: 380, y: 110, width: 470, height: 530 },
  lamps: { x: 615, y: 146, step: 46 },
  door: { x: 920, top: 436, width: 120 },
  lamp: { x: 920, y: 408 },
  sign: { x: 920, y: 352 },
  slide: { x: 944, y: 273 },
};

export const CARD = { width: 132, height: 106 };
export const PLUG = { r: 22, grab: 48 };
export const COLUMNS = { left: 470, right: 760 };

/** The middle of each card of a column with `count` cards, from the top. */
export function cardSpots(side, count) {
  const top = count === 4 ? 238 : 270;
  const step = count === 4 ? 112 : 130;
  return Array.from({ length: count }, (_, i) => ({ x: COLUMNS[side], y: top + i * step }));
}

/** The socket of a card: at the inner edge, facing the other column. */
export function socketOf(card, side) {
  return { x: card.x + (side === 'left' ? 1 : -1) * (CARD.width / 2 + 18), y: card.y };
}

/**
 * The right card whose socket is nearest to (x, y), if a plug let go there is near enough; else -1.
 * A plug is taken by a socket close to it, or by its card when let go on the card. The reach is
 * small, so a plug carried slantwise past another socket to the one it is meant for never stops at
 * the one it passes (core/drop.js, `crossedWays`).
 */
export const REACH = PLUG.r + 12;
export function nearestSocket(cards, x, y, reach = REACH) {
  let best = -1;
  let dist = reach;
  cards.forEach((c, j) => {
    const s = socketOf(c, 'right');
    const d = Math.min(
      Math.hypot(s.x - x, s.y - y),
      Math.abs(c.x - x) < CARD.width / 2 + 10 && Math.abs(c.y - y) < CARD.height / 2 + 10 ? 0 : Infinity,
    );
    if (d < dist) ((dist = d), (best = j));
  });
  return best;
}
