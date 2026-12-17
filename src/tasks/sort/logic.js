import data from '../../data/tasks/sort-pieces.json';
import { colorSet } from '../../core/colors.js';

const COLORS = colorSet(data.colors);

/**
 * Sort by one feature (`sort`), played on the sorting automat (src/obstacles/sorter). The machine
 * has three slots, each marked with what it takes; under each slot a glass compartment shows how
 * many it still wants. Mixed pieces lie on a tray beside it.
 *
 * - level 1: by colour (from the game's colours, core/colors.js; never green, which hides on the meadow); all
 *   pieces are round and the same size.
 * - level 2: by shape (circle, square, triangle); the colours are mixed, so colour does not help.
 * - level 3: by size (small, middle, big); colours and shapes are mixed.
 * Harder is a harder question (a feature that is less obvious, with the others mixed in to
 * distract), not more pieces.
 *
 * Each compartment wants `per` pieces (one when the child struggled); one piece more lies on the
 * tray than needed, so the last one has no place and the child has to look, not just put all in.
 *
 * params: { feature, values, per, pieces: [{ id, color, shape, size }] }
 *   values: what the three slots take, from left to right
 */
export const sortPieces = {
  id: 'sort-pieces',
  skills: ['sort'],
  obstacles: ['sorter'],
  generate({ difficulty, rng, eased = false }) {
    const lvl = data.levels[difficulty] ?? data.levels[1];
    const all = { color: COLORS, shape: data.shapes, size: data.sizes }[lvl.feature];
    const values = rng.shuffle(all).slice(0, 3);
    const per = eased ? 1 : lvl.per;
    const piece = (value) => {
      const p = {
        color: lvl.feature === 'color' ? value : difficulty >= 2 ? rng.pick(COLORS) : 'red',
        shape: lvl.feature === 'shape' ? value : difficulty >= 3 ? rng.pick(data.shapes) : 'circle',
        size: lvl.feature === 'size' ? value : 'medium',
      };
      return p;
    };
    const wanted = values.flatMap((v) => Array.from({ length: per }, () => piece(v)));
    const spare = Array.from({ length: lvl.spare }, () => piece(rng.pick(values)));
    const pieces = rng.shuffle([...wanted, ...spare]).map((p, i) => ({ id: i, ...p }));
    return { feature: lvl.feature, values, per, pieces };
  },
  /** Does piece `id` belong in the compartment at `index`? */
  check(params, id, index) {
    const p = params.pieces.find((x) => x.id === id);
    return Boolean(p) && p[params.feature] === params.values[index];
  },
};
