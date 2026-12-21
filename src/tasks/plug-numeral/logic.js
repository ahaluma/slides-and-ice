import levels from '../../data/tasks/plug-numeral.json';
import { arrange } from '../../core/amounts.js';

/**
 * Things and their digit (`numeral-set`, Ziffer und Menge), played on the plug automat
 * (src/obstacles/plugs). Three cards on the left of the automat show things (apples, red balls),
 * each with a cable and a plug; the cards on the right show digits, each with a socket. The child
 * plugs the cable of each card into the digit that says how many: 3 balls into the 3.
 *
 * - level 1: 1 to 4 apples in a row
 * - level 2: 1 to 6 balls scattered, two neighbour numbers among them
 * - level 3: 3 to 10 balls in rows of five, neighbours, and one digit more on the right that fits
 *   no cable
 *
 * params: { left: [card], right: [card], answer: [index on the right for each left card] }
 *   card: { n, look, spots } (look 'digit': the card shows the digit of n, and has no spots)
 *
 * `eased` (the child struggled) keeps the numbers to the lower part of the level, without the extra card.
 */
const PAIRS = 3;

/** How each look lays out its things (see core/amounts.js). */
const LAYOUT = { apples: 'row', scattered: 'scattered', fives: 'fives' };

export const plugNumeral = {
  id: 'plug-numeral',
  skills: ['numeral-set'],
  obstacles: ['plugs'],
  eases: true,
  generate({ difficulty, rng, eased = false }) {
    const lvl = levels.levels[difficulty] ?? levels.levels[1];
    const max = eased ? Math.max(lvl.min + PAIRS, lvl.max - 2) : lvl.max;
    const amounts = pickAmounts(lvl.min, max, PAIRS, lvl.near, rng);
    const extra = eased ? 0 : lvl.extra;
    const others = Array.from({ length: max - lvl.min + 1 }, (_, i) => lvl.min + i).filter((n) => !amounts.includes(n));
    const rightAmounts = rng.shuffle([...amounts, ...rng.shuffle(others).slice(0, extra)]);
    const left = rng
      .shuffle(amounts)
      .map((n) => ({ n, look: lvl.left, spots: lvl.left === 'fives' ? null : arrange(n, LAYOUT[lvl.left], rng) }));
    const right = rightAmounts.map((n) => ({ n, look: 'digit', spots: null }));
    return { left, right, answer: left.map((c) => right.findIndex((r) => r.n === c.n)) };
  },
  /** Guessing plugs each cable into one of the cards still free. */
  guess: (params) => params.left.reduce((p, _, i) => p / (params.right.length - i), 1),
  /** Does the cable of left card `i` fit right card `j`? */
  check(params, i, j) {
    return params.right[j]?.n === params.left[i]?.n;
  },
};

/** `count` different amounts from min to max; with `near` two of them are neighbours. */
function pickAmounts(min, max, count, near, rng) {
  const all = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const chosen = new Set();
  if (near) {
    const a = rng.int(min, max - 1);
    chosen.add(a).add(a + 1);
  }
  for (const n of rng.shuffle(all)) if (chosen.size < count) chosen.add(n);
  return [...chosen];
}
