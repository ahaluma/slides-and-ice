import levels from '../../data/tasks/flash-amount.json';
import { arrange } from '../../core/amounts.js';

/**
 * See a small amount at a glance (`subitize`), played on the flash window (src/obstacles/flash).
 * The window of the machine shows some balls for a moment, then its flap closes. Three cups stand
 * beside the machine, each with an amount on it; the child puts the cup with as many in.
 *
 * The window and the cups never show the amount in the same picture, so the child has to see how
 * many and cannot just look for the same picture:
 * - level 1: 1 to 3, the window a short row, the cups with big dots like a die
 * - level 2: 1 to 4, the window scattered, the cups like a die; one cup is one more or one less
 * - level 3: 2 to 5, the window scattered, the cups show fingers; one cup is one more or one less,
 *   and the window shows the balls for a shorter time
 * Harder is a harder question (scattered, a neighbour amount, fingers), not more cups.
 *
 * params: { target, showMs, window: { layout, spots }, cups: { look, amounts }, answer }
 *   showMs:  how long the window is open each time (the child can open it again: the eye)
 *   cups:    look 'dice' | 'fingers'; amounts, one per cup, from left to right
 *   answer:  the index of the right cup
 *
 * `eased` (the child struggled) keeps the amounts to the lower part of the level and the
 * window open longer.
 */
const MOST = { dice: 5, fingers: 5 };

export const flashAmount = {
  id: 'flash-amount',
  skills: ['subitize'],
  obstacles: ['flash'],
  generate({ difficulty, rng, eased = false }) {
    const lvl = levels.levels[difficulty] ?? levels.levels[1];
    const max = eased ? Math.max(lvl.min, lvl.max - 1) : lvl.max;
    const target = rng.int(lvl.min, max);
    const amounts = cupAmounts(target, { near: lvl.near, most: MOST[lvl.cups] }, rng);
    return {
      target,
      showMs: eased ? lvl.showMs + 800 : lvl.showMs,
      window: { layout: lvl.window, spots: arrange(target, lvl.window, rng) },
      cups: { look: lvl.cups, amounts },
      answer: amounts.indexOf(target),
    };
  },
  /** Guessing puts one cup of all in. */
  guess: (params) => 1 / params.cups.amounts.length,
  /** Is the cup at `index` the right one? */
  check(params, index) {
    return params.cups.amounts[index] === params.target;
  },
};

/**
 * Three different amounts, one of them the target, in a random order. With `near` one of the
 * others is the target's neighbour (one more or one less); without, the others are at least two
 * away where that is possible, so the first level is about seeing, not about telling 3 from 4.
 */
export function cupAmounts(target, { near, most }, rng) {
  const all = Array.from({ length: most }, (_, i) => i + 1).filter((n) => n !== target);
  let others;
  if (near) {
    const neighbour = rng.pick(all.filter((n) => Math.abs(n - target) === 1));
    others = [neighbour, rng.pick(all.filter((n) => n !== neighbour))];
  } else {
    const far = all.filter((n) => Math.abs(n - target) >= 2);
    const pool = far.length >= 2 ? far : all;
    const first = rng.pick(pool);
    others = [first, rng.pick(pool.filter((n) => n !== first))];
  }
  return rng.shuffle([target, ...others]);
}
