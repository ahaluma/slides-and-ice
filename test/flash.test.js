import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { flashAmount, cupAmounts } from '../src/tasks/subitize/logic.js';
import { createFlash, choose, lookAgain, rescueCup } from '../src/obstacles/flash/logic.js';
import { AT, CUP, cupSpots, windowBalls, compareRows, cupDots } from '../src/obstacles/flash/layout.js';
import { STAGE } from '../src/obstacles/stage.js';

const each = (fn) => {
  for (const difficulty of [1, 2, 3])
    for (let seed = 0; seed < 200; seed++)
      for (const eased of [false, true])
        fn(flashAmount.generate({ difficulty, rng: createRng(seed), eased }), difficulty, eased);
};

describe('flash window: the task', () => {
  it('asks small amounts that are seen at a glance', () => {
    const range = { 1: [1, 3], 2: [1, 4], 3: [2, 5] };
    each((p, d) => {
      expect(p.target).toBeGreaterThanOrEqual(range[d][0]);
      expect(p.target).toBeLessThanOrEqual(range[d][1]);
    });
  });

  it('never shows the window and the cups in the same picture', () => {
    each((p) => expect(p.window.layout === 'dice' && p.cups.look === 'dice').toBe(false));
    each((p, d) => expect(p.cups.look).toBe({ 1: 'dice', 2: 'dice', 3: 'fingers' }[d]));
  });

  it('has three different cups, exactly one right, and a neighbour from level 2 on', () => {
    each((p, d) => {
      expect(p.cups.amounts).toHaveLength(3);
      expect(new Set(p.cups.amounts).size).toBe(3);
      expect(p.cups.amounts[p.answer]).toBe(p.target);
      const near = p.cups.amounts.some((n) => Math.abs(n - p.target) === 1);
      if (d >= 2) expect(near).toBe(true);
      for (const n of p.cups.amounts) expect(n).toBeGreaterThanOrEqual(1);
      if (p.cups.look === 'fingers') expect(Math.max(...p.cups.amounts)).toBeLessThanOrEqual(5);
    });
  });

  it('keeps the first level about seeing: the other cups are two or more away where possible', () => {
    for (let seed = 0; seed < 200; seed++) {
      const a = cupAmounts(2, { near: false, most: 5 }, createRng(seed));
      expect(a.filter((n) => n !== 2).every((n) => Math.abs(n - 2) >= 2)).toBe(true);
    }
  });

  it('shows the window longer when the child struggled, and shorter on higher levels', () => {
    const show = (d, eased) => flashAmount.generate({ difficulty: d, rng: createRng(1), eased }).showMs;
    expect(show(1, false)).toBeGreaterThan(show(3, false));
    expect(show(2, true)).toBeGreaterThan(show(2, false));
  });
});

describe('flash window: the machine', () => {
  const p = { target: 3, cups: { amounts: [4, 3, 1] }, answer: 1 };

  it('opens for the right cup', () => {
    const f = createFlash(p);
    expect(choose(f, 1)).toMatchObject({ open: true, amount: 3 });
    expect(f.open && f.mistakes === 0).toBe(true);
  });

  it('shows what is left over or missing for a wrong cup, and counts the mistake', () => {
    const f = createFlash(p);
    expect(choose(f, 0)).toMatchObject({ open: false, amount: 4, matched: 3, extra: 1, missing: 0 });
    expect(choose(f, 2)).toMatchObject({ open: false, amount: 1, matched: 1, missing: 2, extra: 0 });
    expect(f.mistakes).toBe(2);
    expect(f.open).toBe(false);
  });

  it('lets the child look again as often as it wants, without a mistake', () => {
    const f = createFlash(p);
    for (let i = 0; i < 5; i++) expect(lookAgain(f)).toBe(true);
    expect(f.looks).toBe(5);
    expect(f.mistakes).toBe(0);
  });

  it('knows the right cup for the rescue', () => expect(rescueCup(createFlash(p))).toBe(1));
});

describe('flash window: where things are', () => {
  it('the cups stand well apart on the high shelf, above the heads of the child and Piko, clear of the machine', () => {
    const spots = cupSpots(3);
    for (let i = 1; i < spots.length; i++) expect(spots[i].x - spots[i - 1].x).toBeGreaterThanOrEqual(CUP.width + 40);
    for (const s of spots) expect(s.y).toBeLessThan(AT.child.y - 210);
    expect(spots.at(-1).x + CUP.width / 2).toBeLessThan(AT.machine.x - 30);
    for (const s of spots) expect(s.y).toBeLessThan(STAGE.ground);
  });

  it('the balls of the window fit in it and never touch', () => {
    each((p) => {
      const balls = windowBalls(p.window.spots);
      const w = AT.window;
      for (const b of balls) {
        expect(b.x - b.r).toBeGreaterThanOrEqual(w.x);
        expect(b.x + b.r).toBeLessThanOrEqual(w.x + w.width);
        expect(b.y - b.r).toBeGreaterThanOrEqual(w.y);
        expect(b.y + b.r).toBeLessThanOrEqual(w.y + w.height);
        expect(b.r).toBeGreaterThanOrEqual(12);
      }
      for (let i = 0; i < balls.length; i++)
        for (let k = i + 1; k < balls.length; k++)
          expect(Math.hypot(balls[i].x - balls[k].x, balls[i].y - balls[k].y)).toBeGreaterThan(balls[i].r + balls[k].r);
    });
  });

  it('pairs balls and dots one under the other, inside the window', () => {
    for (const [t, a] of [
      [5, 6],
      [1, 3],
      [4, 2],
    ]) {
      const { balls, dots } = compareRows(t, a);
      expect(balls).toHaveLength(t);
      expect(dots).toHaveLength(a);
      for (let i = 0; i < Math.min(t, a); i++) expect(dots[i].x).toBe(balls[i].x);
      for (const b of [...balls, ...dots]) expect(b.x - b.r).toBeGreaterThanOrEqual(AT.window.x);
    }
  });

  it('the dots of a cup stay on the cup', () => {
    for (const [look, most] of [
      ['dice', 6],
      ['fingers', 5],
    ])
      for (let n = 1; n <= most; n++)
        for (const d of cupDots(look, n)) {
          expect(Math.abs(d.x) + d.r).toBeLessThan(CUP.width / 2 - 10);
          expect(d.r).toBeGreaterThanOrEqual(12);
          expect(-d.y + d.r).toBeLessThan(CUP.height);
        }
  });
});
