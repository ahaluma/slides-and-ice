import { STAGE } from '../stage.js';

/**
 * Where everything of the seesaw bridge is in the close-up, without pictures. Piko and the child
 * stand on the near bank beside the pile; the board lies over a rock in the river with a wide,
 * flat basket on each end; the slide is on the far bank.
 *
 * Things on the board are given in the board's own measure (x along the board from the rock,
 * y up from its top is negative); `onBoard` turns them into stage points for a tilt.
 */
export const AT = {
  piko: { x: 41, y: 650 },
  child: { x: 100, y: 648 },
  figures: 0.5, // little room here: both figures are smaller
  left: 332, // the edges of the two banks
  right: 880,
  pivot: { x: 618, y: 608 }, // the top of the board over the rock
  slide: { x: 896, y: 273 },
  pile: { x: 232, y: STAGE.ground }, // the middle of the fruit stand
};

export const BOARD = { half: 272, thick: 22 };
export const BASKET = { near: -158, far: 158, width: 228, rim: -46, reach: { x: 125, y: 150 } };
export const ITEM = 21; // radius of an apple
export const DEGREES = 4; // the board's angle for one thing more on a side
export const MAX_ANGLE = 9;

/** The board's angle in degrees for a tilt (positive: the far side is down). */
export const angleOf = (tilt) => Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, tilt * DEGREES));

/** A point of the board on the stage, for the board's angle in degrees. */
export function onBoard(p, angle) {
  const a = (angle * Math.PI) / 180;
  return {
    x: AT.pivot.x + p.x * Math.cos(a) - p.y * Math.sin(a),
    y: AT.pivot.y + p.x * Math.sin(a) + p.y * Math.cos(a),
  };
}

const PER_ROW = 5;
/**
 * Where `n` things lie in a basket, on the board: in one row on the rim, each to be counted;
 * more than five lie in a second row on top. `side` is 'near' or 'far'.
 */
export function basketSpots(side, n) {
  const spots = [];
  for (let row = 0; row * PER_ROW < n; row++) {
    const inRow = Math.min(PER_ROW, n - row * PER_ROW);
    const step = ITEM * 2 + 2;
    for (let i = 0; i < inRow; i++)
      spots.push({ x: BASKET[side] + (i - (inRow - 1) / 2) * step, y: BASKET.rim - ITEM - row * (ITEM * 2 - 4) });
  }
  return spots;
}

/**
 * The fruit stand on the near bank, between the child and the water: shelves of three, one kind
 * per shelf, so apples lie with apples and berries with berries, and no thing touches another.
 * The things are bigger than in the baskets: `r` is their radius here, `step` how far apart they
 * lie on a shelf, `shelf` how far one shelf is over the one below, `reach` how far from a thing
 * a finger may touch and still take it (the nearest thing wins, see core/drop.js).
 */
export const PILE = { perRow: 3, r: 25, step: 64, shelf: 62, reach: 46 };

/**
 * Where the things lie on the fruit stand, for `counts`: [[kind, n], ...] in the order the kinds
 * come (what the far basket holds first). Every kind starts on a new shelf, from the ground up.
 * Returns { spots: { [kind]: [{ x, y }] }, shelves: [y of the shelf's top, ...] }.
 */
export function pileLayout(counts) {
  const spots = {};
  const shelves = [];
  for (const [kind, n] of counts) {
    spots[kind] = [];
    for (let i = 0; i < n; i++) {
      if (i % PILE.perRow === 0) shelves.push(AT.pile.y - 4 - shelves.length * PILE.shelf);
      const x = AT.pile.x + ((i % PILE.perRow) - (PILE.perRow - 1) / 2) * PILE.step;
      spots[kind].push({ x, y: shelves.at(-1) - PILE.r });
    }
  }
  return { spots, shelves };
}

/** How many of each kind lie on a pile: [[kind, n], ...], the kinds of `first` first. */
export function pileCounts(pile, first = []) {
  const kinds = [...new Set([...first.filter((k) => pile.includes(k)), ...pile])];
  return kinds.map((k) => [k, pile.filter((id) => id === k).length]);
}
