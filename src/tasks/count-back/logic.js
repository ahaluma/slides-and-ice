import levels from '../../data/tasks/count-down.json';
import { kindRule } from '../../machines/magic/logic.js';

/**
 * Counting backward and "one less" (`count-back`), played on the lift automat
 * (src/obstacles/lift). A tower with floors, its buttons in a column from the highest number at the
 * top down to 1 at the bottom; some buttons are missing. The lift wants to ride down floor by floor.
 * The child puts the missing buttons in.
 *
 * - level 1: 5 down to 1, one button missing, the buttons show dots
 * - level 2: 6 to 8 down to 1, the lift stands at a floor and the button right below it is missing:
 *   one less than the lit number
 * - level 3: 10 down to 1, two buttons missing, never side by side
 * The top button is never missing: the child needs a number to count down from.
 *
 * params: { top, numbers, gaps, at, dots, pieces }
 *   numbers: the floors from the top: [top, top - 1, ..., 1]
 *   gaps:    indexes into numbers of the missing buttons, from the top
 *   at:      index into numbers of the floor where the lift stands (its button is lit)
 *   pieces:  [{ id, n }] the buttons on the shelf, the missing ones and close numbers
 *
 * `eased` (the child struggled) asks for one button only, with dots.
 */
export const countDown = {
  id: 'count-down',
  skills: ['count-back'],
  obstacles: ['lift'],
  eases: true,
  generate({ difficulty, rng, eased = false }) {
    const lvl = levels.levels[difficulty] ?? levels.levels[1];
    const top = rng.int(lvl.topMin, lvl.topMax);
    const numbers = Array.from({ length: top }, (_, i) => top - i);
    const missing = eased ? 1 : lvl.missing;
    let gaps;
    let at = 0;
    if (lvl.below) {
      // The lift stands somewhere above the bottom; the button below it is missing.
      at = rng.int(0, top - 3);
      gaps = [at + 1];
    } else {
      gaps = [];
      for (const i of rng.shuffle(numbers.map((_, i) => i).filter((i) => i > 0))) {
        if (gaps.length >= missing) break;
        if (gaps.some((g) => Math.abs(g - i) < 2)) continue;
        gaps.push(i);
      }
      gaps.sort((a, b) => a - b);
    }
    const wanted = gaps.map((g) => numbers[g]);
    const near = [];
    for (const d of [1, -1, 2, -2])
      for (const n of wanted)
        if (n + d >= 1 && n + d <= Math.max(top, 5) && !wanted.includes(n + d) && !near.includes(n + d))
          near.push(n + d);
    const ns = rng.shuffle([...wanted, ...near.slice(0, Math.max(0, lvl.choices - wanted.length + (missing - 1)))]);
    return { top, numbers, gaps, at, dots: lvl.dots || eased, pieces: ns.map((n, i) => ({ id: `b${i}`, n })) };
  },
  /**
   * The lift with the minus-1 machine (machines/magic, kind `minus`): one missing button is not on
   * the shelf. Instead lies the button one higher (on level 2 the lit number itself); through the
   * machine it comes out one less and fits. The shelf keeps as many buttons as before, and a
   * button of the shelf fits no other gap, so the child must think which one goes through. A test
   * button (`tester`) shows what the machine does.
   */
  withMachine(params, { rng }) {
    const rule = { feature: 'n', ...kindRule('minus') };
    const wanted = params.gaps.map((g) => params.numbers[g]);
    const want = rng.pick(wanted);
    const max = Math.max(params.top, 5);
    const ns = params.pieces.map((p) => p.n).filter((n) => n !== want);
    if (!ns.includes(want + 1)) ns.push(want + 1);
    // Fill up with buttons that fit nowhere, not even through the machine.
    const fitsNowhere = (n) => !wanted.includes(n) && !wanted.includes(n - 1) && n >= 2;
    for (const n of [want + 2, want - 1, want + 3, want - 2, want + 4])
      if (ns.length < params.pieces.length && n >= 1 && n <= max && !ns.includes(n) && fitsNowhere(n)) ns.push(n);
    const pieces = rng.shuffle(ns).map((n, i) => ({ id: `b${i}`, n }));
    // The test button: a small number that is not on the shelf and does not make a missing one.
    const t =
      Array.from({ length: max - 2 }, (_, i) => i + 3).find(
        (n) => !ns.includes(n) && !wanted.includes(n - 1) && n <= 6,
      ) ?? 3;
    return { ...params, pieces, machine: { kind: 'minus', level: 1, rules: [rule], tester: { id: 'tester', n: t } } };
  },
  /** Does piece `id` fit the missing button `slot` (an index into gaps)? */
  check(params, slot, id) {
    const piece = params.pieces.find((p) => p.id === id);
    return !!piece && params.numbers[params.gaps[slot]] === piece.n;
  },
};
