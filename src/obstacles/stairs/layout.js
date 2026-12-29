import { STAGE } from '../stage.js';

/**
 * Where everything of the stairs bridge is in the close-up, without pictures. The near bank
 * reaches out to `left`; there the stair leads up from the sandy way to the deck of a high
 * bridge, which goes over the river to the far bank (`right`), where a whole stair leads down to
 * the slide. The blocks lie on a rack that hangs over the bridge, one on each shelf.
 */
export const AT = {
  piko: { x: 58, y: 650 },
  child: { x: 148, y: 648 },
  left: 600, // the edges of the two banks
  right: 800,
  deck: 365, // the top of the high bridge
  start: 214, // where the stair begins on the way
  down: 70, // how far the stair down on the far bank reaches
  rack: { x: 700, top: 52, width: 310 },
  board: { x: 700 }, // the middle of the rack, where the hand starts
  slide: { x: 896, y: 273 },
};

/**
 * The stairs with the minus-1 machine (machines/magic): the machine stands on the near bank between
 * the figures and the stair, and a block it made stands in front of it. The stair starts later, and
 * the bridge, the rack and the slide move a little to the right.
 */
export const MAGIC_AT = {
  ...AT,
  piko: { x: 42, y: 650 },
  child: { x: 108, y: 648 },
  figures: 0.5, // little room here: both figures are smaller
  machine: { x: 150 },
  left: 690,
  right: 850,
  start: 360,
  rack: { x: 740, top: 52, width: 310 },
  board: { x: 740 },
  slide: { x: 940, y: 273 },
};

export const LYING = 48; // how thick a block is on the rack
const SHELF_PITCH = LYING + 10;

/** The stair of `lengths` (in units, from the bottom): { unit, width, spots, steps }. A step's spot is its middle. */
export function stairLayout(lengths, at = AT) {
  const n = lengths.length;
  const width = Math.min(60, (at.left - at.start) / n);
  const unit = (STAGE.ground - at.deck) / lengths.at(-1);
  const x0 = at.left - n * width;
  const steps = lengths.map((len, i) => ({
    x: x0 + i * width,
    width,
    height: len * unit,
    top: STAGE.ground - len * unit,
  }));
  return {
    unit,
    width,
    steps,
    spots: steps.map((s) => ({ x: s.x + s.width / 2, y: s.top + s.height / 2 })),
    // A block is put in near a gap: the nearest open gap takes it.
    reach: { x: Math.max(width * 0.8, 46), y: (STAGE.ground - at.deck) / 2 + 60 },
  };
}

/** The rack with `k` shelves: { width, shelf, spots } where a spot is the left end and middle height of a lying block. */
export function rackLayout(k, at = AT) {
  const spots = Array.from({ length: k }, (_, i) => ({
    x: at.rack.x - at.rack.width / 2 + 14,
    y: at.rack.top + i * SHELF_PITCH + LYING / 2,
  }));
  return {
    width: at.rack.width,
    shelf: at.rack.top + k * SHELF_PITCH,
    spots,
    shelves: spots.map((s) => s.y + LYING / 2 + 2),
  };
}
