import config from '../../data/tasks/symmetry.json';
import { colorSet, colorValue } from '../../core/colors.js';

const COLORS = colorSet(config.colors).map(colorValue);

/**
 * Symmetry (`symmetry`, Symmetrie), played on the butterfly bridge (src/obstacles/wings). A
 * butterfly sits in the middle of the deck. Its left wing is whole: coloured tiles lie in the
 * fields left of it. The fields of the right wing are empty. The child lays the mirror image: the
 * tile next to the body on the left belongs next to the body on the right, the outer one outside,
 * and a wedge (a tile that leans to one side) leans the other way on the right.
 *
 * - level 1: one row, two fields a side, two colours, the two left tiles differ (so copying the
 *   order is not mirroring)
 * - level 2: one row, one of the left tiles is a wedge; one tile too many on the board: the same
 *   wedge, not turned
 * - level 3: two rows, two wedges, one tile too many (a wedge not turned)
 *
 * params: { rows, side, kinds, left, tiles }
 *   kinds: [{ color, shape: 'square' | 'wedge', lean: 'left' | 'right' | null }]
 *   left:  the kind in each field of the left wing, row by row (the back row first), in each row
 *          from the body outwards
 *   tiles: the pieces on the board, [{ id, kind }]
 * The right wing's fields are numbered the same way: field k mirrors left[k].
 */
export const mirrorOf = (kind) =>
  kind.shape === 'wedge' ? { ...kind, lean: kind.lean === 'left' ? 'right' : 'left' } : kind;
const same = (a, b) => a.color === b.color && a.shape === b.shape && (a.lean ?? null) === (b.lean ?? null);

export const symmetry = {
  id: 'symmetry',
  skills: ['symmetry'],
  obstacles: ['wings'],
  generate({ difficulty, rng }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const colors = rng.shuffle(COLORS).slice(0, lvl.colors);
    const n = lvl.rows * lvl.side;
    let left;
    for (;;) {
      left = Array.from({ length: n }, () => ({ color: rng.pick(colors), shape: 'square', lean: null }));
      const wedges = rng.shuffle(left.map((_, i) => i)).slice(0, lvl.wedges);
      for (const i of wedges) left[i] = { ...left[i], shape: 'wedge', lean: rng.pick(['left', 'right']) };
      // In every row the tiles differ, so laying them in the same order is not the mirror image.
      const rows = Array.from({ length: lvl.rows }, (_, r) => left.slice(r * lvl.side, (r + 1) * lvl.side));
      if (rows.every((row) => row.some((k) => !same(k, row[0])))) break;
    }
    // Every kind the task shows, with its mirror image.
    const kinds = [];
    const index = (k) => {
      let i = kinds.findIndex((x) => same(x, k));
      if (i < 0) i = kinds.push({ ...k }) - 1;
      return i;
    };
    left.forEach((k) => {
      index(k);
      index(mirrorOf(k));
    });
    const needed = left.map((k) => index(mirrorOf(k)));
    // A tile too many: a wedge as it is on the left (not turned), else another colour.
    const extra = [];
    for (let i = 0; i < lvl.extra; i++) {
      const wedge = left.find((k) => k.shape === 'wedge');
      extra.push(
        index(wedge ?? { color: rng.pick(COLORS.filter((c) => !colors.includes(c))), shape: 'square', lean: null }),
      );
    }
    const tiles = rng.shuffle([...needed, ...extra]).map((kind, id) => ({ id, kind }));
    return { rows: lvl.rows, side: lvl.side, kinds, left: left.map(index), tiles };
  },
  /** Does tile `id` belong in field `k` of the right wing? The mirror image of the left tile. */
  check(params, k, id) {
    const tile = params.tiles[id];
    if (!tile || params.left[k] === undefined) return false;
    return same(params.kinds[tile.kind], mirrorOf(params.kinds[params.left[k]]));
  },
};
