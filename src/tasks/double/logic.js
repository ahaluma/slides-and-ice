import data from '../../data/tasks/double.json';
import { SLIP } from '../../core/traps.js';

/**
 * Note: the mirror automat this describes was removed in December 2026; its task and checks live on in the
 * practice sheets (src/uebung), which the question gate asks.
 *
 * Doubling (`double`, Verdoppeln), played on the mirror automat (src/obstacles/mirror). The top
 * window of the automat shows how many balls the machine wants, as the automatic door does. In the
 * lower window stands a mirror: every ball the child puts left of it shows a second time on its
 * right. So the child puts in half of what the top wants, and sees that it makes the whole: 3 and
 * the same 3 again make 6. Then the green button.
 *
 * - level 1: the top wants 2, 4 or 6, its balls in a row
 * - level 2: 4, 6 or 8, scattered
 * - level 3: 6, 8 or 10, under a lid with the digit (and the balls beside it, small, while the
 *   child does not know digits yet, `numeral-set`)
 *
 * params: { half, total, top, show, seed, digit, picture, spare }
 *   half:  the balls the child puts left of the mirror, the answer
 *   total: 2 * half, what the top window wants (`top` too, for the neighbour automat's top window)
 *   spare: balls in the basket: enough to put in all of `total` (the trap)
 *
 * `eased` (the child struggled): the lower half of the level's numbers.
 *
 * Traps (core/traps.js), the answer is how many balls the child put left of the mirror:
 * - `no-mirror`: as many as the top wants, as if the mirror were not there (where that is at least
 *   2 from the answer).
 * - `off-by-one`: one off; a counting slip, never a trap of its own.
 */
export const double = {
  id: 'double',
  skills: ['double'],
  // No obstacle since December 2026: the skill is asked at the question gate (tasks/gate). This task
  // still makes the practice sheets of the skill (src/sheets/types), which the gate shows.
  obstacles: [],
  eases: true,
  generate({ difficulty, rng, eased = false, digits = true, trap = null }) {
    const lvl = data.levels[difficulty] ?? data.levels[1];
    let [lo, hi] = lvl.half;
    if (eased) hi = lo + Math.floor((hi - lo) / 2);
    const min = trap === 'no-mirror' ? Math.max(lo, 2) : lo;
    const half = rng.int(min, Math.max(hi, min));
    const total = 2 * half;
    const digit = lvl.show === 'lid';
    return {
      half,
      total,
      top: total,
      show: lvl.show,
      seed: rng.int(0, 9999),
      digit,
      picture: digit && !digits,
      spare: Math.min(10, total + 2),
    };
  },
  /** Guessing: about one of the amounts the child can put in. */
  guess: (params) => 1 / (params.spare + 1),
  trapsOpen: (params) => (params.half >= 2 ? ['no-mirror'] : []),
  /** The name of a wrong answer (the balls the child put left of the mirror), or null. One off is always the slip. */
  trapOf(params, n) {
    if (Math.abs(n - params.half) === 1) return SLIP;
    if (params.half >= 2 && n === params.total) return 'no-mirror';
    return null;
  },
  /** With the mirror, are there as many as the top wants? */
  check(params, n) {
    return 2 * n === params.total;
  },
};
