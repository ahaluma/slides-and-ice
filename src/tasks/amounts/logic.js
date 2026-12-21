import matchAmountLevels from '../../data/tasks/match-amount.json';
import matchNumeralLevels from '../../data/tasks/match-numeral.json';
import completeAmountLevels from '../../data/tasks/complete-amount.json';
import { arrange } from '../../core/amounts.js';
import { SLIP } from '../../core/traps.js';

/**
 * The amount tasks of the automatic door. The door is the obstacle (src/obstacles/door); a task
 * only says what the display shows and how the machine starts:
 *
 * - match-amount:    throw in as many balls as the display shows.
 * - match-numeral:   the same with bigger numbers sooner: the digit leads, the amount confirms.
 * - complete-amount: some balls are already in the machine; throw in the rest.
 *
 * The display always shows the digit together with its amount as balls.
 *
 * params: { target, already, basket, tube, display: { layout, spots } }
 *   target:  how many balls the machine must hold
 *   already: how many it holds at the start (and again after a wrong answer)
 *   basket:  how many lie in the basket; always more than needed, so too many is possible
 *   tube:    'glass' (the balls inside are seen) or 'covered' (only the counter's lamps show them)
 *   display: spots - where the balls of the amount sit (see core/amounts.js)
 *
 * `eased` (the child struggled, see core/learner.js) takes the lower half of the level's numbers.
 *
 * Traps (core/traps.js), the answer is { inside }: the balls in the machine when the button was pressed.
 * - `total` (complete-amount): the child threw in as many as the display shows, as if the machine
 *   were empty. Possible when at least 2 balls are inside (with one, it is the same as one too
 *   many) and the basket holds enough. A task for this trap
 *   (`trap: 'total'`) has at least 2 balls inside, so the total and the rest are far apart.
 * - `off-by-one`: one ball too many or too few; a counting slip, never a trap of its own.
 */
function amountTask({ id, skill, levels }) {
  return {
    id,
    skills: [skill],
    obstacles: ['door'],
    eases: true, // makes its own smaller numbers when `eased` (see generator.js)
    generate({ difficulty, rng, eased = false, trap = null }) {
      const lvl = levels[difficulty] ?? levels[1];
      const max = eased ? Math.max(lvl.min, Math.floor((lvl.min + lvl.max) / 2)) : lvl.max;
      const total = trap === 'total' && lvl.alreadyMax >= 2;
      const target = rng.int(total ? Math.max(lvl.min, 3) : lvl.min, Math.max(max, total ? 3 : 0));
      const already = lvl.alreadyMax
        ? rng.int(total ? 2 : 1, Math.max(total ? 2 : 1, Math.min(lvl.alreadyMax, target - 1)))
        : 0;
      const basket = target - already + lvl.spare;
      return {
        target,
        already,
        basket: total ? Math.max(basket, target + 1) : basket,
        tube: lvl.tube,
        display: { layout: lvl.layout, spots: arrange(target, lvl.layout, rng) },
      };
    },
    /** The traps this task makes possible. */
    // With one ball inside, the whole amount again is one ball too many: a counting slip, not `total`.
    trapsOpen(params) {
      return params.already >= 2 && params.basket >= params.target ? ['total'] : [];
    },
    /** The name of a wrong answer { inside }, or null. One off is always the slip. */
    trapOf(params, { inside }) {
      if (Math.abs(inside - params.target) === 1) return SLIP;
      if (params.already >= 2 && inside - params.already === params.target) return 'total';
      return null;
    },
  };
}

export const matchAmount = amountTask({ id: 'match-amount', skill: 'count', levels: matchAmountLevels.levels });
export const matchNumeral = amountTask({
  id: 'match-numeral',
  skill: 'numeral-set',
  levels: matchNumeralLevels.levels,
});
export const completeAmount = amountTask({
  id: 'complete-amount',
  skill: 'complete',
  levels: completeAmountLevels.levels,
});
