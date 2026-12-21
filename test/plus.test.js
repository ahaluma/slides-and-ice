import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import { transform, machineLevels, machineOpen, kindRule } from '../src/machines/magic/logic.js';

/**
 * The plus-1 machine (machines/magic, kind `plus`) at the plank bridge with numbers: a plank goes
 * in, the plank with one more comes out. The plank of one gap is not on the board; the plank one
 * less hangs there instead. The board fills up again, so nothing can run out.
 */
const type = content.catalog.taskType('number-row');
const tasks = function* () {
  for (let level = 1; level <= content.skills['number-sequence'].maxLevel; level++)
    for (let seed = 0; seed < 300; seed++) {
      const rng = createRng(seed);
      yield {
        level,
        seed,
        params: type.withMachine(type.generate({ difficulty: level, rng, age: 5 }), { level: 1, rng, kind: 'plus' }),
      };
    }
};
const plus = (t, params) => transform({ token: t }, params.machine.rules).token;

describe('the plus-1 machine', () => {
  it('adds one, never past 10, and has one level', () => {
    const rule = { feature: 'token', ...kindRule('plus') };
    expect(transform({ token: 2 }, [rule]).token).toBe(3);
    expect(transform({ token: 9 }, [rule]).token).toBe(9);
    expect(machineLevels('plus')).toEqual([1]);
    expect(machineOpen('plus')).toBe(true);
  });
});

describe('the plank bridge with the plus-1 machine', () => {
  it('lacks exactly one plank, and the plank one less hangs there (that every gap can be filled: test/witness.test.js)', () => {
    for (const { params, level, seed } of tasks()) {
      const where = `level ${level}, seed ${seed}`;
      const lacking = params.gaps.filter((g) => !params.choices.some((t) => type.check(params, g, t)));
      expect(lacking.length, where).toBe(1);
      expect(params.choices.length, where).toBeGreaterThanOrEqual(2);
      expect(new Set(params.choices).size, where).toBe(params.choices.length);
      // Every plank, also after the machine, is a plank the bridge can show.
      const max = params.tokens[0].dots ? 5 : 10;
      for (const t of params.choices) expect(plus(t, params), where).toBeLessThan(10);
      expect(
        params.choices.every((t) => t >= 0 && t < max),
        where,
      ).toBe(true);
    }
  });

  it('the test plank comes out one more and is not on the board', () => {
    for (const { params } of tasks()) {
      const t = params.machine.tester.token;
      expect(plus(t, params)).toBe(t + 1);
      expect(params.choices.includes(t)).toBe(false);
    }
  });
});
