import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import { createSlope, putIn, takeOut, rungOf, shownRung, judge, pull, pinBack, missing, pikoFills, rescueFills } from '../src/obstacles/slope/logic.js';
import { AT, BOARD, RUNG, RUNGS, angleAt, rungY, farEnd } from '../src/obstacles/slope/layout.js';
import { STAGE } from '../src/obstacles/stage.js';

const one = content.catalog.taskType('slope-one');
const diff = content.catalog.taskType('slope-diff');
const item = { id: 'apple', shape: 'apple', color: 1 };
const task = (count, target, pin = false) => ({ far: { apple: count }, count, target, answer: count + target, pin, dots: true, item, items: { apple: item }, pile: Array(Math.max(count + target + 2, count + 1)).fill('apple') });
const fill = (s, n) => {
  for (let i = 0; i < n; i++) putIn(s, 'apple');
};

describe('the slope bridge: one more, one less', () => {
  it('live: the far end climbs one rung per apple; short of the flag is no mistake', () => {
    const s = createSlope(task(3, 1), one);
    expect(rungOf(s)).toBe(-3);
    expect(judge(s)).toEqual({ state: 'short', mistake: false });
    fill(s, 3);
    expect(rungOf(s)).toBe(0);
    expect(judge(s)).toEqual({ state: 'short', mistake: false }); // as many is not one more
    fill(s, 1);
    expect(judge(s)).toEqual({ state: 'held', mistake: false });
    expect(s.mistakes).toBe(0);
  });

  it('live: past the flag is one mistake until the basket changes', () => {
    const s = createSlope(task(3, 1), one);
    fill(s, 5);
    expect(judge(s)).toEqual({ state: 'past', mistake: true });
    expect(judge(s)).toEqual({ state: 'past', mistake: false });
    takeOut(s, 'apple');
    expect(judge(s).state).toBe('held');
    expect(s.mistakes).toBe(1);
  });

  it('one less: as many as over there is already past the flag', () => {
    const s = createSlope(task(5, -1), one);
    fill(s, 5);
    expect(judge(s)).toEqual({ state: 'past', mistake: true });
    takeOut(s, 'apple');
    expect(judge(s).state).toBe('held');
  });

  it('with the pin the board stays level while filling; pulling it is the answer, and a short try is a mistake too', () => {
    const s = createSlope(task(2, 2, true), diff);
    fill(s, 3);
    expect(shownRung(s)).toBe(0);
    pull(s);
    expect(shownRung(s)).toBe(1);
    expect(judge(s)).toEqual({ state: 'short', mistake: true });
    pinBack(s);
    expect(s.pinned).toBe(true);
    fill(s, 1);
    pull(s);
    expect(judge(s)).toEqual({ state: 'held', mistake: false });
    expect(s.mistakes).toBe(1);
  });

  it('a helper\'s wrong load is not the child\'s mistake; the rescue always holds', () => {
    const s = createSlope(task(4, -2, true), diff);
    fill(s, 3);
    pull(s);
    expect(judge(s, { byHelper: true })).toEqual({ state: 'past', mistake: false });
    const r = createSlope(task(4, -2, true), diff);
    for (const id of rescueFills(r)) putIn(r, id);
    pull(r);
    expect(judge(r).state).toBe('held');
    expect(missing(r)).toBe(0);
  });

  it('Piko is off by at most one, and never asks for more than the pile has', () => {
    for (let k = 0; k < 50; k++) {
      const s = createSlope(task(3, 1), one);
      const n = pikoFills(s, () => (k % 10) / 10).length;
      expect(Math.abs(n - 4)).toBeLessThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(s.pile.length);
    }
  });
});

describe('the slope bridge: the generated tasks', () => {
  for (const type of [one, diff])
    it(`${type.id}: every level asks for at least one apple, the flag stays on the ladder, the pile goes one past it`, () => {
      for (let level = 1; level <= 3; level++)
        for (let seed = 0; seed < 120; seed++)
          for (const eased of [false, true]) {
            const p = type.generate({ difficulty: level, rng: createRng(seed), region: content.regions.meadow, eased });
            expect(p.answer).toBeGreaterThanOrEqual(1);
            expect(p.target).not.toBe(0);
            expect(Math.abs(p.target)).toBeLessThan(RUNGS);
            expect(p.answer).toBe(p.count + p.target);
            expect(p.pile.length).toBeGreaterThan(Math.max(p.answer, p.count));
            expect(p.pin).toBe(!(type === one && level === 1));
          }
    });

  it('slope-one asks only one more on level 1 and one more or less after; slope-diff goes up to three', () => {
    const targets = (type, level) => new Set(Array.from({ length: 200 }, (_, seed) => type.generate({ difficulty: level, rng: createRng(seed), region: content.regions.meadow }).target));
    expect([...targets(one, 1)]).toEqual([1]);
    expect([...targets(one, 2)].sort()).toEqual([-1, 1]);
    expect([...targets(diff, 1)]).toEqual([2]);
    expect(Math.max(...targets(diff, 3))).toBe(3);
    expect(Math.min(...targets(diff, 3))).toBe(-3);
  });
});

describe('the slope bridge: where things are', () => {
  it('every rung the far end can stand at is above the far bank and under the top of the ladder', () => {
    for (let k = -RUNGS; k <= RUNGS; k++) {
      const end = farEnd(angleAt(k));
      expect(end.y).toBeCloseTo(rungY(k), 5);
      expect(end.y + BOARD.thick).toBeLessThan(STAGE.ground - 12);
      expect(end.y).toBeGreaterThan(AT.ladder.top);
      expect(end.x).toBeLessThan(AT.ladder.x);
    }
    expect(rungY(1) - rungY(2)).toBe(RUNG);
  });
});
