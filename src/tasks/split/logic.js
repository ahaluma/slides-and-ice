import twoFunnelLevels from '../../data/tasks/two-funnels.json';
import fiveLevels from '../../data/tasks/funnel-five.json';
import { arrange } from '../../core/amounts.js';

/**
 * Put two amounts together and split an amount in two (`split`), played on the two-funnel
 * automat (src/obstacles/funnels). Balls dropped into the left and the right funnel roll through
 * glass tubes into one shared box, where the left ones fill from the left and the right ones
 * from the right, so both parts and the whole are seen at once.
 *
 * - level 1, put together: each funnel has a sign with its amount (1 to 3, dots). The child fills
 *   each funnel with as many and sees both parts become one amount in the box.
 * - level 2, split: the display shows the whole (4 to 6). Both funnels must get some, together as
 *   many as the display; every split counts.
 * - level 3, after the board: the whole is 5 to 8, and a board over the funnels shows a split.
 *   The child makes exactly that split: the board's left side into the left funnel, its right
 *   side into the right one.
 * - level 4, the same with a whole of always 10 (friends of ten).
 *
 *
 * The same automat also plays friends of five (`funnel-five`, skill `five-friends`): the whole is
 * always 5, so the child learns the pairs that make five.
 * - level 1: split five, any split counts
 * - level 2: after the board: a board over the funnels shows the split to make
 * - level 3: after the board, and the display shows only the digit 5; its balls appear when the
 *   whole is not right (to lay the balls against them) and when the door opens
 *
 * params: { mode, target, parts, given, basket, digitOnly, display: { layout, spots } }
 *   mode:    'join' | 'split'
 *   parts:   join: [left, right], the amounts on the signs; split: null
 *   given:   with a board: [left, right], the split to make; otherwise null
 *   basket:  more balls than needed, so too many is possible
 *   display: the whole, as a digit with its amount
 */
function funnelsTask(id, skill, levels) {
  return {
    id,
    skills: [skill],
    obstacles: ['funnels'],
    generate({ difficulty, rng, eased = false }) {
      const lvl = levels.levels[difficulty] ?? levels.levels[1];
      let target;
      let parts = null;
      let given = null;
      if (lvl.mode === 'join') {
        const most = eased ? 2 : lvl.part;
        parts = [rng.int(1, most), rng.int(1, most)];
        target = parts[0] + parts[1];
      } else {
        target = rng.int(lvl.min, eased ? Math.max(lvl.min, lvl.max - 1) : lvl.max);
        if (lvl.board) {
          const left = rng.int(1, target - 1);
          given = [left, target - left];
        }
      }
      return {
        mode: lvl.mode,
        target,
        parts,
        given,
        basket: target + lvl.spare,
        digitOnly: Boolean(lvl.digitOnly) && !eased, // eased: the balls of the whole are seen again
        display: { layout: target > 6 ? 'fives' : 'dice', spots: arrange(target, target > 6 ? 'fives' : 'dice', rng) },
      };
    },
  };
}

export const twoFunnels = funnelsTask('two-funnels', 'split', twoFunnelLevels);
export const funnelFive = funnelsTask('funnel-five', 'five-friends', fiveLevels);
