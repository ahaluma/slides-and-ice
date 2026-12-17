import { describe, it, expect } from 'vitest';
import { guessAmount, guessChoice, PIKO_RIGHT } from '../src/core/piko.js';
import { createRng } from '../src/core/random.js';

/** Piko knows where things are, but at the math he is right only about half the time. */
describe("Piko's try at the math", () => {
  const N = 4000;

  it('guesses an amount right about half the time, otherwise one more or one less', () => {
    expect(PIKO_RIGHT).toBe(0.5);
    const rng = createRng(7);
    let right = 0;
    for (let i = 0; i < N; i++) {
      const want = 1 + (i % 6);
      const g = guessAmount(want, { max: 8, random: rng.next });
      if (g === want) right += 1;
      else expect(Math.abs(g - want)).toBe(1);
      expect(g).toBeGreaterThanOrEqual(1);
      expect(g).toBeLessThanOrEqual(8);
    }
    expect(right / N).toBeGreaterThan(0.45);
    expect(right / N).toBeLessThan(0.55);
  });

  it('never guesses 0 or more than there is', () => {
    const rng = createRng(3);
    for (let i = 0; i < 500; i++) {
      expect(guessAmount(1, { max: 1, random: rng.next })).toBe(1);
      expect(guessAmount(3, { max: 3, random: rng.next })).toBeLessThanOrEqual(3);
    }
  });

  it('picks the right one of several about half the time', () => {
    const rng = createRng(11);
    let right = 0;
    for (let i = 0; i < N; i++) if (guessChoice('a', ['a', 'b', 'c'], { random: rng.next }) === 'a') right += 1;
    expect(right / N).toBeGreaterThan(0.45);
    expect(right / N).toBeLessThan(0.55);
    expect(guessChoice('a', ['a'], { random: rng.next })).toBe('a');
  });
});
