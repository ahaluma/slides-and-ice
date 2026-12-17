import { STAGE } from '../stage.js';

/**
 * Where everything of the pier bridge is in the close-up, without pictures. From left to right:
 * Piko and the child on the near bank, the river with a stone pier in it, and the slide on the far
 * bank. The river is as wide as the task's whole (`total` units); the pier stands where the near
 * part ends. The planks to choose from lie on a board that hangs over the river, in one to three
 * rows, drawn as long as they are on the bridge, so the child can hold one against a part.
 */
export const THICK = 34; // how thick a plank looks from the side
export const MIDDLE = 560; // the middle of the river, and of the board
const SPAN = 520; // the river is at most this wide
const ROW = 640; // a row on the board is at most this wide
const SPACE = 44; // between two planks on the board
const ROW_PITCH = 80;

/** Pixels of one unit: big for a narrow whole, smaller for a wide one, so the river always fits. */
export const unitOf = (total) => Math.min(90, Math.floor(SPAN / total));

/** The positions of a task's close-up: the banks, the pier, the board, Piko, the child, the slide. */
export function pierAt(params) {
  const unit = unitOf(params.total);
  const left = Math.round(MIDDLE - (params.total * unit) / 2);
  return {
    unit,
    piko: { x: 52, y: 650 },
    child: { x: 172, y: 648 },
    left,
    right: left + params.total * unit,
    pier: left + params.parts[0] * unit,
    deck: STAGE.ground - 8, // the middle of a lying plank
    board: { x: MIDDLE },
    slide: { x: 896, y: 273 },
  };
}

/** The two places: from the near bank to the pier, and from the pier to the far bank. { spots, widths, reach }. */
export function partsLayout(params, at) {
  const widths = params.parts.map((p) => p * at.unit);
  const spots = [
    { x: (at.left + at.pier) / 2, y: at.deck },
    { x: (at.pier + at.right) / 2, y: at.deck },
  ];
  return { widths, spots, reach: { x: Math.max(...widths) / 2 + 60, y: 150 } };
}

/**
 * The planks on the board, row by row from the top, each as long as on the bridge:
 * { width, shelf, rows, spots }. A spot is the middle of a plank; `shelf` is the top of the lowest
 * shelf, `rows` the y of each shelf's top.
 */
export function shelfLayout(params, at) {
  // Each plank goes into the first row that has room for it, so there are as few rows as can be.
  const rows = [];
  const used = [];
  for (const p of params.planks) {
    const w = p.len * at.unit;
    let r = rows.findIndex((_, i) => used[i] + SPACE + w <= ROW);
    if (r < 0) {
      r = rows.push([]) - 1;
      used[r] = -SPACE;
    }
    used[r] += SPACE + w;
    rows[r].push(p.id);
  }
  const bottom = 372;
  const spots = [];
  const tops = [];
  let width = 0;
  rows.forEach((ids, r) => {
    const y = bottom - (rows.length - 1 - r) * ROW_PITCH;
    tops.push(y + THICK / 2 + 4);
    const total = ids.reduce((s, id) => s + params.planks[id].len * at.unit, 0) + SPACE * (ids.length - 1);
    width = Math.max(width, total);
    let x = at.board.x - total / 2;
    for (const id of ids) {
      const w = params.planks[id].len * at.unit;
      spots[id] = { x: x + w / 2, y };
      x += w + SPACE;
    }
  });
  return { width: width + 70, shelf: tops.at(-1), rows: tops, spots };
}
