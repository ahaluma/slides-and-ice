import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { twoFunnels, funnelFive } from '../src/tasks/split/logic.js';
import {
  createFunnels,
  dropIn,
  press,
  emptyOut,
  rightSplit,
  pikoDrops,
  rescueDrops,
  ROOM,
} from '../src/obstacles/funnels/logic.js';
import {
  AT,
  boxSpots,
  boxPlace,
  catchSide,
  boardSpots,
  boardOf,
  BALL,
  BOX_BALL,
} from '../src/obstacles/funnels/layout.js';
import { crossedWays } from '../src/core/drop.js';

const fill = (f, left, right) => {
  for (let i = 0; i < left; i++) dropIn(f, 'left');
  for (let i = 0; i < right; i++) dropIn(f, 'right');
  return f;
};
const each = (fn) => {
  for (const difficulty of [1, 2, 3, 4])
    for (let seed = 0; seed < 200; seed++)
      for (const eased of [false, true])
        fn(twoFunnels.generate({ difficulty, rng: createRng(seed), eased }), difficulty);
};

describe('two funnels: the task', () => {
  it('puts together on level 1, splits on level 2, makes the split on the board on level 3 and on level 4 (ten)', () => {
    each((p, d) => {
      expect(p.mode).toBe(d === 1 ? 'join' : 'split');
      if (d === 1) expect(p.parts[0] + p.parts[1]).toBe(p.target);
      if (d === 1) for (const n of p.parts) expect(n >= 1 && n <= 3).toBe(true);
      if (d === 2) expect(p.target >= 4 && p.target <= 6).toBe(true);
      if (d === 3) expect(p.target >= 5 && p.target <= 8).toBe(true);
      if (d === 4) expect(p.target).toBe(10); // friends of ten: the whole is always ten, also when eased
      if (d >= 3) {
        expect(p.given[0] + p.given[1]).toBe(p.target);
        expect(Math.min(...p.given)).toBeGreaterThanOrEqual(1);
      } else expect(p.given).toBeNull();
    });
  });

  it('has more balls in the basket than needed, and the box has room for too many', () => {
    each((p) => {
      expect(p.basket).toBeGreaterThan(p.target);
      expect(p.basket).toBeLessThanOrEqual(boardSpots().length);
      // The box has room for too many; with ten it is full, and a wrong split is the mistake.
      expect(ROOM).toBeGreaterThanOrEqual(p.target);
      if (p.target < ROOM) expect(ROOM).toBeGreaterThan(p.target);
    });
  });
});

describe('two funnels: the machine', () => {
  it('put together: right only when each funnel has its part', () => {
    const p = { mode: 'join', target: 5, parts: [2, 3], basket: 8 };
    expect(press(fill(createFunnels(p), 2, 3)).open).toBe(true);
    const swapped = press(fill(createFunnels(p), 3, 2));
    expect(swapped).toMatchObject({ open: false, reason: 'parts', sides: ['left', 'right'] });
    expect(press(fill(createFunnels(p), 2, 4))).toMatchObject({
      open: false,
      reason: 'parts',
      sides: ['right'],
      extra: 1,
    });
  });

  it('split: every split counts, but both funnels need some and the whole must be right', () => {
    const p = { mode: 'split', target: 6, basket: 9 };
    for (let left = 1; left < 6; left++) expect(press(fill(createFunnels(p), left, 6 - left)).open).toBe(true);
    expect(press(fill(createFunnels(p), 6, 0))).toMatchObject({ open: false, reason: 'empty', sides: ['right'] });
    expect(press(fill(createFunnels(p), 3, 4))).toMatchObject({ open: false, reason: 'total', extra: 1 });
    expect(press(fill(createFunnels(p), 2, 2))).toMatchObject({ open: false, reason: 'total', missing: 2 });
  });

  it("with a board: only the board's split counts, not its mirror", () => {
    const p = { mode: 'split', target: 6, given: [2, 4], basket: 9 };
    expect(press(fill(createFunnels(p), 2, 4)).open).toBe(true);
    expect(press(fill(createFunnels(p), 4, 2))).toMatchObject({ open: false, reason: 'board' });
    expect(press(fill(createFunnels(p), 3, 3))).toMatchObject({ open: false, reason: 'board' });
    expect(press(fill(createFunnels(p), 2, 3))).toMatchObject({ open: false, reason: 'total', missing: 1 });
  });

  it('a wrong answer empties the box into the basket and counts', () => {
    const p = { mode: 'split', target: 5, basket: 8 };
    const f = fill(createFunnels(p), 4, 3);
    press(f);
    expect(f).toMatchObject({ left: 0, right: 0, basket: 8, mistakes: 1, open: false });
  });

  it('the box takes ten balls at most, and nothing stops at the right amount', () => {
    const f = createFunnels({ mode: 'split', target: 4, basket: 14 });
    let n = 0;
    while (dropIn(f, n % 2 ? 'left' : 'right')) n += 1;
    expect(n).toBe(ROOM);
  });

  it('giving back before help is no mistake', () => {
    const f = fill(createFunnels({ mode: 'split', target: 5, basket: 8 }), 2, 1);
    expect(emptyOut(f)).toBe(3);
    expect(f).toMatchObject({ left: 0, right: 0, basket: 8, mistakes: 0 });
  });

  it('the rescue is always right, also on level 3; Piko is off by one at most', () => {
    each((p) => {
      const f = createFunnels(p);
      const r = rescueDrops(f);
      expect(press(fill(createFunnels(p), r.left, r.right)).open).toBe(true);
      for (const random of [() => 0.1, () => 0.9, () => 0.6]) {
        const g = pikoDrops(createFunnels(p), random);
        expect(Math.abs(g.left + g.right - p.target)).toBeLessThanOrEqual(1);
        expect(g.left + g.right).toBeLessThanOrEqual(p.basket);
      }
    });
    expect(rightSplit(createFunnels({ mode: 'split', target: 6, given: [4, 2], basket: 9 }))).toEqual({
      left: 4,
      right: 2,
    });
  });
});

describe('two funnels: where things are', () => {
  it('the ten places of the box do not touch and lie inside it', () => {
    const s = boxSpots();
    for (const p of s) {
      expect(p.x - BOX_BALL).toBeGreaterThan(AT.box.x);
      expect(p.x + BOX_BALL).toBeLessThan(AT.box.x + AT.box.width);
      expect(p.y + BOX_BALL).toBeLessThan(AT.box.y + AT.box.height);
    }
    for (let i = 0; i < s.length; i++)
      for (let k = i + 1; k < s.length; k++)
        expect(Math.hypot(s[i].x - s[k].x, s[i].y - s[k].y)).toBeGreaterThan(2 * BOX_BALL + 4);
  });

  it('the left balls fill from the top left, the right ones from the bottom right', () => {
    expect(boxPlace('left', 0)).toEqual(boxSpots()[0]);
    expect(boxPlace('right', 0)).toEqual(boxSpots()[9]);
  });

  it('a funnel takes a ball let go at its mouth or right under it; between the funnels and on the board nothing', () => {
    expect(catchSide(AT.funnels.left.x, AT.funnels.left.y)).toBe('left');
    expect(catchSide(AT.funnels.left.x - 40, AT.funnels.left.y - 30)).toBe('left');
    expect(catchSide(AT.funnels.right.x, AT.funnels.right.y + 200)).toBe('right');
    expect(catchSide((AT.funnels.left.x + AT.funnels.right.x) / 2, AT.funnels.left.y)).toBeNull();
    expect(catchSide((AT.funnels.left.x + AT.funnels.right.x) / 2, AT.display.y + 20)).toBeNull();
    for (const s of boardSpots()) expect(catchSide(s.x, s.y)).toBeNull();
  });

  it('no funnel lies on the way from a ball to the other funnel', () => {
    expect(
      crossedWays(
        boardSpots(),
        [AT.funnels.left, AT.funnels.right],
        (x, y) => ({ left: 0, right: 1 })[catchSide(x, y)] ?? -1,
      ),
    ).toEqual([]);
  });

  it('the balls on the board do not touch, and the board hangs clear of the way back, the help button and the signs', () => {
    const s = boardSpots();
    for (let i = 0; i < s.length; i++)
      for (let k = i + 1; k < s.length; k++)
        expect(Math.hypot(s[i].x - s[k].x, s[i].y - s[k].y)).toBeGreaterThan(2 * BALL + 8);
    const b = boardOf();
    expect(b.x - b.width / 2).toBeGreaterThanOrEqual(300);
    for (const p of s) expect(p.y - BALL).toBeGreaterThan(10);
    expect(AT.signs.left.y - 44).toBeGreaterThan(b.top + 30);
  });
});

describe('two funnels: friends of five', () => {
  it('the whole is always five; the split on the board from level 2; only the digit on level 3 (not when eased)', () => {
    for (const difficulty of [1, 2, 3])
      for (let seed = 0; seed < 200; seed++)
        for (const eased of [false, true]) {
          const p = funnelFive.generate({ difficulty, rng: createRng(seed), eased });
          expect(p.mode).toBe('split');
          expect(p.target).toBe(5);
          expect(p.basket).toBeGreaterThan(5);
          expect(p.basket).toBeLessThanOrEqual(boardSpots().length);
          if (difficulty >= 2) expect(p.given[0] + p.given[1]).toBe(5);
          else expect(p.given).toBeNull();
          expect(p.digitOnly).toBe(difficulty === 3 && !eased);
        }
    expect(funnelFive.skills).toEqual(['five-friends']);
    expect(funnelFive.obstacles).toEqual(['funnels']);
  });
});
