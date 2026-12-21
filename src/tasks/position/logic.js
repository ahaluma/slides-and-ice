import config from '../../data/tasks/position.json';
import { colorSet, colorValue } from '../../core/colors.js';

const COLORS = colorSet(config.colors).map(colorValue);

const SHAPES = ['square', 'circle', 'triangle'];

/**
 * Building-plan bridge: the deck is a grid of empty fields. Beside the bridge stands a crate
 * whose lid shows the plan: the same grid with coloured tiles in it. The child lays each tile
 * where the plan has it (left, right, next to, between; on level 3 also front and back). A tile
 * that does not belong in that field slides back. The plan is never mirrored.
 */
export const position = {
  id: 'position',
  skills: ['position'],
  obstacles: ['plan'],
  generate({ difficulty, rng }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const colors = rng.shuffle(COLORS);
    let kinds;
    if (lvl.kinds === 'colors') kinds = colors.slice(0, lvl.count).map((color) => ({ color, shape: 'square' }));
    else if (lvl.kinds === 'colorsOrShapes')
      kinds =
        rng.next() < 0.5
          ? colors.slice(0, lvl.count).map((color) => ({ color, shape: 'square' }))
          : rng
              .shuffle(SHAPES)
              .slice(0, lvl.count)
              .map((shape) => ({ color: colors[0], shape }));
    else {
      // Colour and form together: two colours times two forms.
      const forms = rng.shuffle(SHAPES).slice(0, 2);
      kinds = colors.slice(0, 2).flatMap((color) => forms.map((shape) => ({ color, shape })));
    }
    const cells = lvl.rows * lvl.cols;
    // The plan uses at least two kinds (three from level 2 on), so position matters.
    const need = Math.min(kinds.length, lvl.kinds === 'colors' ? 2 : 3);
    let plan;
    do plan = Array.from({ length: cells }, () => rng.int(0, kinds.length - 1));
    while (new Set(plan).size < need);
    // One tile per field, and on levels 2 and 3 one tile too many.
    const tiles = [...plan];
    const unused = kinds.map((_, k) => k).filter((k) => !plan.includes(k));
    for (let i = 0; i < lvl.extra; i++) tiles.push(unused.length ? rng.pick(unused) : rng.int(0, kinds.length - 1));
    return { rows: lvl.rows, cols: lvl.cols, kinds, plan, tiles: rng.shuffle(tiles).map((kind, id) => ({ id, kind })) };
  },
  /** Does tile `id` belong in field `cell`? The same kind as the plan shows there. */
  check(params, cell, id) {
    return params.tiles[id]?.kind === params.plan[cell];
  },
};
