import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { guessOf } from '../src/core/generator.js';
import { lockerNumeral } from '../src/tasks/numerals/logic.js';
import { flashAmount } from '../src/tasks/subitize/logic.js';
import { ordinalWagon } from '../src/tasks/ordinal/logic.js';
import { compareLength } from '../src/tasks/length/logic.js';
import { gateTask } from '../src/tasks/gate/logic.js';
import { matchPlugs } from '../src/tasks/match-sets/logic.js';
import { compareJars } from '../src/tasks/compare-jars/logic.js';
import { chance } from '../src/tasks/chance/logic.js';
import { countKnocks } from '../src/tasks/knocks/logic.js';

/**
 * The chance that guessing alone solves a task clean (learner.js, "not by luck"). A task type
 * with few choices says it; it is the chance that random taps get every step right at once.
 */
const make = (type, difficulty, seed = 7) =>
  type.generate({ difficulty, rng: createRng(seed), eased: false, digits: true });

describe('how likely a task comes out clean by guessing', () => {
  it('one pick among the choices', () => {
    expect(guessOf(lockerNumeral, make(lockerNumeral, 1))).toBe(1 / 3);
    expect(guessOf(flashAmount, make(flashAmount, 1))).toBe(1 / 3);
    expect(guessOf(ordinalWagon, make(ordinalWagon, 1))).toBe(1 / 3);
    expect(guessOf(ordinalWagon, make(ordinalWagon, 2))).toBe(1 / 5);
    expect(guessOf(compareLength, make(compareLength, 1))).toBe(1 / 2);
  });

  it('several picks: every one must be right', () => {
    expect(guessOf(compareJars, make(compareJars, 1))).toBe(1 / 2);
    expect(guessOf(compareJars, make(compareJars, 3))).toBeCloseTo(1 / 6);
    expect(guessOf(matchPlugs, make(matchPlugs, 1))).toBeCloseTo(1 / 6);
    const balls = make(chance, 1);
    expect(guessOf(chance, balls)).toBeCloseTo(0.5 ** balls.gaps.length);
  });

  it('the question gate: one main question, guessed as often as that question', () => {
    const conserve = gateTask('conserve');
    expect(guessOf(conserve, make(conserve, 1))).toBeCloseTo(1 / 2); // yes or no
    const share = gateTask('share');
    expect(guessOf(share, make(share, 2))).toBeCloseTo(1 / 2); // can we share fairly
    const pattern = gateTask('pattern-error');
    expect(guessOf(pattern, make(pattern, 2))).toBeCloseTo(1 / 3); // sheets: about one in three
  });

  it('a task that is counted, not picked, cannot be guessed', () => {
    expect(guessOf(countKnocks, make(countKnocks, 1))).toBe(0);
  });
});
