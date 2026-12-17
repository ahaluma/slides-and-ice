import config from '../../data/tasks/compare-jars.json';
import { bowlBalls } from '../../obstacles/jars/layout.js';

/**
 * More and fewer (`compare-sets`), played on the jar automat (src/obstacles/jars). Glass jars stand
 * in the machine, a small one and a large one (with three bowls also a middle one). Bowls of balls
 * stand on a high shelf; the child pours the bowl with fewer balls into the small jar and the one
 * with more into the large jar. Every amount is different, so exactly one bowl fits each jar.
 *
 * - level 1: two bowls, 1 to 5 balls, at least 2 apart, laid out as on a die
 * - level 2: two bowls, 2 to 7 balls, only 1 apart, in a row; often the bowl with fewer has its
 *   balls spread wide and the one with more packed close, so the longer row is not the larger
 *   amount: the child has to count, not guess by the look
 * - level 3: three bowls and three jars (small, middle, large), 2 to 9 balls, scattered: order
 *   three amounts
 *
 * Trap (core/traps.js), the answer is { bowl, jar }:
 * - `longer-row`: on a level with rows, where the bowl with fewer balls lies wider, the child pours
 *   the fewer into the large jar or the more into the small jar: the longer row looked like more.
 *   A task for this trap (`trap: 'longer-row'`) always lays the fewer balls wide. Since with two jars
 *   every wrong pour looks like this, it counts only when a row task without the trick went right
 *   (`trapsControl`, core/traps.js NEEDS_CONTROL).
 *
 * params: { look, bowls: [{ n, balls: [{ x, y }] }], jars: [n, ...], trick }
 *   trick: the bowl with fewer balls is laid out wider (only with rows)
 *   bowls: from left to right on the shelf, in random order; balls relative to the bowl's bottom
 *   jars:  how many balls each jar takes, from small to large (the amounts, sorted)
 */
export const compareJars = {
  id: 'compare-jars',
  skills: ['compare-sets'],
  obstacles: ['jars'],
  generate({ difficulty, rng, trap = null }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    // Build the amounts from the smallest up, each a gap of minGap to maxGap above the last.
    let amounts = null;
    for (let i = 0; i < 50 && !amounts; i++) {
      const out = [rng.int(lvl.min, lvl.max)];
      while (out.length < lvl.bowls) out.push(out.at(-1) + rng.int(lvl.minGap, lvl.maxGap));
      if (out.at(-1) <= lvl.max) amounts = out;
    }
    if (!amounts) amounts = Array.from({ length: lvl.bowls }, (_, i) => lvl.min + i * lvl.minGap);
    const jars = amounts.slice();
    const order = rng.shuffle(amounts);
    // In a row, most of the time the fewer balls lie wider apart than the more.
    const trick = lvl.look === 'row' && (trap === 'longer-row' || rng.next() < 0.7);
    const fewest = Math.min(...amounts);
    const bowls = order.map((n) => {
      const spread = lvl.look !== 'row' ? 0 : trick ? (n === fewest ? 1 : 0) : rng.range(0, 0.6);
      return { n, balls: bowlBalls(n, lvl.look, { count: lvl.bowls, spread, rng }) };
    });
    return { look: lvl.look, bowls, jars, trick };
  },
  /** Guessing pours each bowl into one of the jars still empty: right one time in n! (two bowls: half the time). */
  guess: (params) => params.bowls.reduce((p, _, i) => p / (i + 1), 1),
  /** The traps this task makes possible. */
  trapsOpen: (params) => (params.trick ? ['longer-row'] : []),
  /**
   * The same task without the trap: rows, but the fewer balls not laid wider. With two jars every
   * wrong pour of a trick task looks like `longer-row`; it counts only when this one goes right.
   */
  trapsControl: (params) => (params.look === 'row' && !params.trick ? ['longer-row'] : []),
  /** The name of a wrong answer { bowl, jar }, or null. */
  trapOf(params, { bowl, jar }) {
    if (!params.trick) return null;
    const amounts = params.bowls.map((b) => b.n);
    const fewest = Math.min(...amounts);
    const most = Math.max(...amounts);
    const n = amounts[bowl];
    if ((n === fewest && jar === amounts.length - 1) || (n === most && jar === 0)) return 'longer-row';
    return null;
  },
  /** Does bowl `bowl` belong into jar `jar`? As many bowls hold fewer balls as there are smaller jars. */
  check(params, bowl, jar) {
    const amounts = params.bowls.map((b) => b.n);
    if (amounts[bowl] === undefined || jar < 0 || jar >= amounts.length) return false;
    return amounts.filter((n) => n < amounts[bowl]).length === jar;
  },
};
