import levels from '../../data/tasks/match-plugs.json';
import { arrange } from '../../core/amounts.js';

/**
 * Note: the plug automat this describes was removed in December 2026; its task and checks live on in the
 * practice sheets (src/uebung), which the question gate asks.
 *
 * The same amount, shown in another way (`match-sets`), played on the plug automat
 * (src/obstacles/plugs). Three cards on the left of the automat show amounts one way (dots like a
 * die, fingers), the cards on the right the same amounts another way (apples in a row, scattered
 * dots, rows of five). The child plugs the cable of each left card into the right card with as many.
 *
 * - level 1: 1 to 4, die on the left, apples in a row on the right
 * - level 2: 1 to 6, die on the left, scattered dots on the right, neighbour numbers among them
 * - level 3: 3 to 8, fingers on the left, rows of five on the right, neighbours, and one card more
 *   on the right that fits no cable
 *
 * params: { left: [card], right: [card], answer: [index on the right for each left card] }
 *   card: { n, look, spots } (spots: where the dots or apples are, in units of one dot; none for fingers)
 *
 * `eased` (the child struggled) keeps the numbers to the lower part of the level, without the extra card.
 */
const PAIRS = 3;

export const matchPlugs = {
  id: 'match-plugs',
  skills: ['match-sets'],
  // No obstacle since December 2026: the skill is asked at the question gate (tasks/gate). This task
  // still makes the practice sheets of the skill (src/sheets/types), which the gate shows.
  obstacles: [],
  eases: true,
  generate({ difficulty, rng, eased = false }) {
    const lvl = levels.levels[difficulty] ?? levels.levels[1];
    const max = eased ? Math.max(lvl.min + PAIRS, lvl.max - 2) : lvl.max;
    const amounts = pickAmounts(lvl.min, max, PAIRS, lvl.near, rng);
    const extra = eased ? 0 : lvl.extra;
    const others = Array.from({ length: max - lvl.min + 1 }, (_, i) => lvl.min + i).filter((n) => !amounts.includes(n));
    const rightAmounts = rng.shuffle([...amounts, ...rng.shuffle(others).slice(0, extra)]);
    const card = (n, look) => ({ n, look, spots: look === 'fingers' ? null : arrange(n, LAYOUT[look], rng) });
    const left = rng.shuffle(amounts).map((n) => card(n, lvl.left));
    const right = rightAmounts.map((n) => card(n, lvl.right));
    return { left, right, answer: left.map((c) => right.findIndex((r) => r.n === c.n)) };
  },
  /** Guessing plugs each cable into one of the cards still free. */
  guess: (params) => params.left.reduce((p, _, i) => p / (params.right.length - i), 1),
  /** Does the cable of left card `i` fit right card `j`? */
  check(params, i, j) {
    return params.right[j]?.n === params.left[i]?.n;
  },
};

/** How each look lays out its dots (see core/amounts.js). */
const LAYOUT = { dice: 'dice', apples: 'row', scattered: 'scattered', fives: 'fives' };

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
