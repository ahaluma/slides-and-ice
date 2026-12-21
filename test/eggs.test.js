import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { eggFive, eggTen } from '../src/tasks/friends/logic.js';
import { createEggs, choose, lookAgain, rescueBasket } from '../src/obstacles/eggs/logic.js';
import { AT, BASKET, EGG, carton, places, basketSpots, basketEggs } from '../src/obstacles/eggs/layout.js';
import { eggsTextures, basketKey } from '../src/view/eggsart.js';
import { STAGE } from '../src/obstacles/stage.js';

const each = (type, fn) => {
  for (const difficulty of [1, 2, 3])
    for (let seed = 0; seed < 200; seed++)
      for (const eased of [false, true])
        fn(type.generate({ difficulty, rng: createRng(seed), eased }), difficulty, eased);
};

describe('egg automat: the task', () => {
  it('the whole is always five or always ten', () => {
    each(eggFive, (p) => expect(p.whole).toBe(5));
    each(eggTen, (p) => expect(p.whole).toBe(10));
    for (const type of [eggFive, eggTen])
      each(type, (p) => {
        expect(p.inside + p.missing).toBe(p.whole);
        expect(p.inside).toBeGreaterThanOrEqual(1);
        expect(p.missing).toBeGreaterThanOrEqual(1);
      });
  });

  it('asks every pair of ten from level 2, and few missing eggs to count on level 1', () => {
    const seen = new Set();
    each(eggTen, (p, d) => {
      if (d === 1) expect(p.missing).toBeLessThanOrEqual(5);
      if (d >= 2) seen.add(p.missing);
    });
    expect([...seen].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('open, then open for a moment, then only the digit on the lid', () => {
    for (const type of [eggFive, eggTen])
      each(type, (p, d, eased) => {
        const look = { 1: 'open', 2: 'flash', 3: eased ? 'flash' : 'none' }[d];
        expect(p.look).toBe(look);
        expect(p.digit).toBe(d === 3);
      });
    const show = (d, eased) => eggTen.generate({ difficulty: d, rng: createRng(1), eased }).showMs;
    expect(show(2, true)).toBeGreaterThan(show(2, false));
  });

  it('has three different baskets, exactly one fills the carton, and a neighbour from level 2 on', () => {
    for (const type of [eggFive, eggTen])
      each(type, (p, d) => {
        expect(p.baskets).toHaveLength(3);
        expect(new Set(p.baskets).size).toBe(3);
        expect(p.baskets[p.answer]).toBe(p.missing);
        for (const [i, n] of p.baskets.entries()) {
          expect(type.check(p, i)).toBe(n === p.missing);
          expect(n).toBeGreaterThanOrEqual(1);
          expect(n).toBeLessThan(p.whole);
        }
        if (d >= 2) expect(p.baskets.some((n) => Math.abs(n - p.missing) === 1)).toBe(true);
      });
  });
});

describe('egg automat: the machine', () => {
  const p = { whole: 10, inside: 7, baskets: [4, 3, 1], answer: 1 };

  it('fills up for the right basket', () => {
    const e = createEggs(p);
    expect(choose(e, 1)).toMatchObject({ full: true, amount: 3 });
    expect(e.full && e.mistakes === 0).toBe(true);
    expect(choose(e, 0)).toEqual({ full: true });
  });

  it('shows the eggs left over, or the places still empty, and counts the mistake', () => {
    const e = createEggs(p);
    expect(choose(e, 0)).toMatchObject({ full: false, amount: 4, extra: 1, missing: 0 });
    expect(choose(e, 2)).toMatchObject({ full: false, amount: 1, extra: 0, missing: 2 });
    expect(e.mistakes).toBe(2);
    expect(e.full).toBe(false);
    expect(e.inside).toBe(7); // the eggs went back
  });

  it('lets the child look again as often as it wants, without a mistake', () => {
    const e = createEggs(p);
    for (let i = 0; i < 4; i++) expect(lookAgain(e)).toBe(true);
    expect(e.looks).toBe(4);
    expect(e.mistakes).toBe(0);
  });

  it('knows the right basket for the rescue', () => expect(rescueBasket(createEggs(p))).toBe(1));
});

describe('egg automat: where things are', () => {
  it('the baskets stand apart on the high shelf, above the heads, clear of the machine', () => {
    const spots = basketSpots(3);
    for (let i = 1; i < spots.length; i++)
      expect(spots[i].x - spots[i - 1].x).toBeGreaterThanOrEqual(BASKET.width + 10);
    for (const s of spots) expect(s.y).toBeLessThan(AT.child.y - 210);
    expect(spots.at(-1).x + BASKET.width / 2).toBeLessThan(AT.machine.x - 10);
    expect(spots[0].x - BASKET.width / 2).toBeGreaterThan(0);
  });

  it('the carton sits in the machine, its places in two rows of five (or one), eggs never touch', () => {
    for (const whole of [5, 10]) {
      const c = carton(whole);
      const m = AT.machine;
      expect(c.x).toBeGreaterThan(m.x);
      expect(c.x + c.width).toBeLessThan(m.x + m.width);
      expect(c.y + c.height).toBeLessThan(AT.holder.y - BASKET.height);
      const ps = places(whole);
      expect(ps).toHaveLength(whole);
      expect(new Set(ps.map((s) => s.y)).size).toBe(whole / 5);
      for (const s of ps) {
        expect(s.x - EGG.width / 2).toBeGreaterThan(c.x);
        expect(s.x + EGG.width / 2).toBeLessThan(c.x + c.width);
        expect(s.y - EGG.height / 2).toBeGreaterThan(c.y);
        expect(s.y + EGG.height / 2).toBeLessThan(c.y + c.height);
      }
      for (let i = 1; i < 5; i++) expect(ps[i].x - ps[i - 1].x).toBeGreaterThan(EGG.width + 4);
    }
  });

  it('a basket shows its eggs in rows of five, inside the basket', () => {
    for (let n = 1; n <= 9; n++) {
      const eggs = basketEggs(n);
      expect(eggs).toHaveLength(n);
      expect(new Set(eggs.map((e) => e.y)).size).toBe(n > 5 ? 2 : 1);
      expect(eggs.filter((e) => e.y === eggs[0].y)).toHaveLength(Math.min(5, n));
      for (const e of eggs) {
        expect(Math.abs(e.x) + (EGG.width * EGG.small) / 2).toBeLessThan(BASKET.width / 2);
        expect(-e.y + (EGG.height * EGG.small) / 2).toBeLessThan(BASKET.height);
      }
    }
  });

  it('eggs left over roll down in front of the machine, clear of the child and of the door', () => {
    // At most eight are left over (one missing, a basket of nine), 30 apart, leftwards from the floor spot.
    expect(AT.floor.x).toBeLessThan(AT.door.x - AT.door.width / 2);
    expect(AT.floor.x - 7 * 30).toBeGreaterThan(AT.child.x + 80);
    expect(AT.floor.y).toBeGreaterThan(STAGE.ground - 10);
  });

  it('there is a picture for every basket, the empty basket and the digit on the lid', () => {
    const p = eggTen.generate({ difficulty: 3, rng: createRng(3) });
    const t = eggsTextures(p);
    for (const n of [0, ...p.baskets]) expect(t[basketKey(n)]).toMatch(/^<svg/);
    expect(t[`eggs-label-${p.inside}`]).toContain(`>${p.inside}</text>`);
    expect(t['eggs-machine-10-plain']).toMatch(/^<svg/);
    expect(t['eggs-machine-10-plain']).not.toContain('r="40"'); // no seat without the eye
  });
});
