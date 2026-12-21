import config from '../../data/tasks/number-row.json';
import { kindRule } from '../../machines/magic/logic.js';

/**
 * Number row: the planks of a row are numbered in order (1, 2, _, 4, 5) and some are
 * missing. The child drags the plank with the missing number into each gap.
 * Level 1 shows dots on the planks, later levels show digits.
 *
 * The params have the same shape as pattern-row (sequence of token indices, gaps, choices,
 * tokens), so the row view can be shared.
 */
export const numberRow = {
  id: 'number-row',
  skills: ['number-sequence'],
  obstacles: ['planks'],
  generate({ difficulty, rng }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const first = rng.int(lvl.firstMin, lvl.firstMax);
    const numbers = Array.from({ length: lvl.length }, (_, i) => first + i);
    // Tokens are the numbers 1 to 10; token index = number - 1.
    const tokens = Array.from({ length: 10 }, (_, i) => ({ number: i + 1, dots: lvl.dots }));
    const sequence = numbers.map((n) => n - 1);
    // Gaps never at the very start (the child needs a number to count from) and never side by side.
    const gaps = [];
    for (const i of rng.shuffle(numbers.map((_, i) => i).filter((i) => i > 0))) {
      if (gaps.length >= lvl.missing) break;
      if (gaps.some((g) => Math.abs(g - i) < 2)) continue;
      gaps.push(i);
    }
    gaps.sort((a, b) => a - b);
    const needed = [...new Set(gaps.map((g) => sequence[g]))];
    // Distractors are close numbers, so the child has to count and cannot just guess.
    const maxToken = lvl.dots ? 5 : 10;
    const near = [];
    for (const d of [1, -1, 2, -2, 3, -3]) {
      for (const tok of needed) {
        const c = tok + d;
        if (c >= 0 && c < maxToken && !needed.includes(c) && !near.includes(c)) near.push(c);
      }
    }
    const choices = rng.shuffle([...needed, ...near.slice(0, Math.max(0, lvl.choices - needed.length))]);
    return { unit: '', numbers: true, sequence, gaps, choices, tokens };
  },
  /**
   * The number row with the plus-1 machine (machines/magic, kind `plus`): the plank of one gap is
   * not on the board. Instead hangs the plank one less (the number before the gap, which the child
   * sees in the row); through the machine it comes out one more and fits. The board keeps as many
   * planks as before; the others fit no gap, not even through the machine. A plank laid gets a new
   * one of its kind on the board, so nothing runs out. A test plank (`tester`) shows what the
   * machine does. Tokens are numbers - 1; the machine changes `token`.
   */
  withMachine(params, { rng }) {
    const rule = { feature: 'token', ...kindRule('plus') };
    const needed = [...new Set(params.gaps.map((g) => params.sequence[g]))];
    const want = rng.pick(needed);
    const max = params.tokens[0].dots ? 5 : 10;
    const choices = params.choices.filter((t) => t !== want);
    if (!choices.includes(want - 1)) choices.push(want - 1);
    const fitsNowhere = (t) => !needed.includes(t) && !needed.includes(t + 1);
    for (const d of [2, -2, 3, -3, 4, -4, 5]) {
      const t = want + d;
      if (choices.length < params.choices.length && t >= 0 && t < max && !choices.includes(t) && fitsNowhere(t))
        choices.push(t);
    }
    // The test plank: a number not on the board that does not make a missing one.
    const tester =
      [1, 2, 3, 4, 5, 6, 7, 8].find((t) => !choices.includes(t) && !needed.includes(t + 1) && t + 1 < max) ?? 1;
    return {
      ...params,
      choices: rng.shuffle(choices),
      machine: { kind: 'plus', level: 1, rules: [rule], tester: { id: 'tester', token: tester } },
    };
  },
  check(params, gapIndex, token) {
    return params.sequence[gapIndex] === token;
  },
};
