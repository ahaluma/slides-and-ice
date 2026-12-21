import five from '../../data/tasks/egg-five.json';
import ten from '../../data/tasks/egg-ten.json';
import { cupAmounts } from '../subitize/logic.js';

/**
 * Friends of five and friends of ten (`five-friends`, `ten-friends`), played on the egg automat
 * (src/obstacles/eggs). An egg carton stands in the machine: half a carton with one row of five
 * places, or a whole carton with two rows of five. Some eggs are in it already, filled from the
 * top left. Three baskets of eggs stand on a high shelf; the child puts in the basket with exactly
 * as many eggs as are missing, in one go. A full carton closes its lid and the door opens.
 *
 * The whole is always the same (5 or 10), so the child learns the pairs that make it.
 * - level 1: the carton is open, the empty places can be seen and counted
 * - level 2: the carton is open only for a moment (the eye opens it again): keep the gap in mind
 * - level 3: the lid stays shut and shows how many eggs are inside as a digit: find its partner
 * Harder is a harder question, not more baskets.
 *
 * params: { whole, inside, missing, look, digit, showMs, baskets, answer }
 *   inside:  eggs in the carton at the start (1 to whole - 1)
 *   look:    'open' | 'flash' (open for showMs, the eye opens it again) | 'none'
 *   digit:   the lid shows `inside` as a digit
 *   baskets: the eggs in each basket, from left to right; exactly one is `missing`
 *   answer:  the index of the right basket
 *
 * `eased` (the child struggled): fewer missing on level 1, the carton open longer on level 2,
 * and on level 3 the carton opens for a moment besides the digit.
 */
function eggTask(id, skill, config) {
  return {
    id,
    skills: [skill],
    obstacles: ['eggs'],
    eases: true, // makes its own easier task when `eased` (see generator.js)
    generate({ difficulty, rng, eased = false }) {
      const lvl = config.levels[difficulty] ?? config.levels[1];
      const whole = config.whole;
      let [lo, hi] = lvl.missing;
      if (eased && lvl.look === 'open') hi = Math.max(lo, Math.min(hi, Math.ceil(whole / 3)));
      const missing = rng.int(lo, hi);
      let look = lvl.look;
      let showMs = lvl.showMs ?? 2500;
      if (eased && look === 'flash') showMs += 800;
      if (eased && look === 'none') look = 'flash';
      const baskets = cupAmounts(missing, { near: lvl.near, most: whole - 1 }, rng);
      return {
        whole,
        inside: whole - missing,
        missing,
        look,
        digit: lvl.digit,
        showMs,
        baskets,
        answer: baskets.indexOf(missing),
      };
    },
    /** Does the basket at `index` fill the carton exactly? */
    check(params, index) {
      return params.inside + (params.baskets[index] ?? -1) === params.whole;
    },
  };
}

export const eggFive = eggTask('egg-five', 'five-friends', five);
export const eggTen = eggTask('egg-ten', 'ten-friends', ten);
