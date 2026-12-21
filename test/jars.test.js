import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { compareJars } from '../src/tasks/compare-jars/logic.js';
import { createJars, pour, rescuePair, rankOf } from '../src/obstacles/jars/logic.js';
import {
  AT,
  BALL,
  BOWL,
  JAR_SIZES,
  jars,
  jarSpot,
  bowlSpots,
  bowlRoom,
  jarAt,
  jarParts,
  JAR_WALL,
  boardOf,
} from '../src/obstacles/jars/layout.js';
import { jarsTextures, machineKey, bowlKey } from '../src/view/jarsart.js';

const each = (fn) => {
  for (const difficulty of [1, 2, 3])
    for (let seed = 0; seed < 300; seed++)
      fn(compareJars.generate({ difficulty, rng: createRng(seed) }), difficulty, seed);
};
const amounts = (p) => p.bowls.map((b) => b.n);

describe('jar automat: the task', () => {
  it('two bowls on levels 1 and 2, three on level 3; every amount different, the jars take them sorted', () => {
    each((p, d) => {
      expect(p.bowls.length).toBe(d === 3 ? 3 : 2);
      expect(new Set(amounts(p)).size).toBe(p.bowls.length);
      expect(p.jars).toEqual(
        amounts(p)
          .slice()
          .sort((a, b) => a - b),
      );
      for (const b of p.bowls) expect(b.balls.length).toBe(b.n);
    });
  });

  it('level 1: 1 to 5, at least 2 apart, as on a die; level 2: 2 to 7, only 1 apart, in a row; level 3: 2 to 9, scattered', () => {
    each((p, d) => {
      const [lo, hi] = { 1: [1, 5], 2: [2, 7], 3: [2, 9] }[d];
      for (const n of amounts(p)) {
        expect(n).toBeGreaterThanOrEqual(lo);
        expect(n).toBeLessThanOrEqual(hi);
      }
      const gaps = p.jars.slice(1).map((n, i) => n - p.jars[i]);
      if (d === 1) gaps.forEach((g) => expect(g).toBeGreaterThanOrEqual(2));
      if (d === 2) gaps.forEach((g) => expect(g).toBe(1));
      expect(p.look).toBe({ 1: 'die', 2: 'row', 3: 'scattered' }[d]);
    });
  });

  it('the bowl with more is not always on the same side', () => {
    const sides = new Set();
    each((p, d) => d === 1 && sides.add(amounts(p).indexOf(Math.max(...amounts(p)))));
    expect([...sides].sort()).toEqual([0, 1]);
  });

  it('level 2: often the fewer balls make the longer row, so the look does not give the answer', () => {
    let longerFewer = 0;
    let all = 0;
    each((p, d) => {
      if (d !== 2) return;
      all += 1;
      const width = (b) => Math.max(...b.balls.map((q) => q.x)) - Math.min(...b.balls.map((q) => q.x));
      const [few, many] = p.bowls.slice().sort((a, b) => a.n - b.n);
      if (width(few) > width(many)) longerFewer += 1;
    });
    expect(longerFewer / all).toBeGreaterThan(0.5);
    expect(longerFewer).toBeLessThan(all);
  });

  it('every ball lies in its bowl, and no two balls lie on each other', () => {
    each((p) => {
      const BOWL_ROOM = bowlRoom(p.bowls.length);
      for (const b of p.bowls) {
        for (const q of b.balls) {
          expect(q.x - BALL.bowl / 2).toBeGreaterThanOrEqual(BOWL_ROOM.left - 1);
          expect(q.x + BALL.bowl / 2).toBeLessThanOrEqual(BOWL_ROOM.right + 1);
          expect(q.y - BALL.bowl / 2).toBeGreaterThanOrEqual(BOWL_ROOM.top - 1);
          expect(q.y + BALL.bowl / 2).toBeLessThanOrEqual(BOWL_ROOM.bottom + 1);
        }
        for (let i = 0; i < b.balls.length; i++)
          for (let k = i + 1; k < b.balls.length; k++)
            expect(Math.hypot(b.balls[i].x - b.balls[k].x, b.balls[i].y - b.balls[k].y)).toBeGreaterThanOrEqual(
              BALL.bowl - 4,
            );
      }
    });
  });

  it('the check goes by the rule: the jar with as many smaller jars as the bowl has smaller bowls', () => {
    each((p) => {
      p.bowls.forEach((b, i) => p.jars.forEach((n, j) => expect(compareJars.check(p, i, j)).toBe(b.n === n)));
      expect(compareJars.check(p, 9, 0)).toBe(false);
      expect(compareJars.check(p, 0, 9)).toBe(false);
    });
  });
});

describe('jar automat: the machine', () => {
  const p = {
    bowls: [
      { n: 5, balls: [] },
      { n: 2, balls: [] },
      { n: 7, balls: [] },
    ],
    jars: [2, 5, 7],
  };

  it('the right bowl stays in its jar; when every jar is full the door opens', () => {
    const g = createJars(p);
    expect(pour(g, 1, 0)).toEqual({ fits: true, open: false });
    expect(pour(g, 0, 1)).toEqual({ fits: true, open: false });
    expect(pour(g, 2, 2)).toEqual({ fits: true, open: true });
    expect(g.mistakes).toBe(0);
  });

  it('a wrong bowl is a mistake and says whether it held more or fewer; it can be poured again', () => {
    const g = createJars(p);
    expect(pour(g, 2, 0)).toEqual({ fits: false, more: true });
    expect(pour(g, 1, 2)).toEqual({ fits: false, more: false });
    expect(g.mistakes).toBe(2);
    expect(g.filled).toEqual([null, null, null]);
    expect(pour(g, 1, 0).fits).toBe(true);
  });

  it('a full jar and an empty bowl take nothing more', () => {
    const g = createJars(p);
    pour(g, 1, 0);
    expect(pour(g, 0, 0)).toBeNull();
    expect(pour(g, 1, 1)).toBeNull();
    expect(g.mistakes).toBe(0);
  });

  it('help: the first empty jar and the bowl it takes', () => {
    const g = createJars(p);
    expect(rescuePair(g)).toEqual({ jar: 0, bowl: 1 });
    pour(g, 1, 0);
    expect(rescuePair(g)).toEqual({ jar: 1, bowl: 0 });
    expect(rankOf(g.amounts, 2)).toBe(2);
  });
});

describe('jar automat: where things stand', () => {
  for (const count of [2, 3])
    it(`${count} jars stand in the machine, side by side, from small to large`, () => {
      const js = jars(count);
      expect(js.map((j) => j.size)).toEqual(count === 3 ? ['small', 'middle', 'large'] : ['small', 'large']);
      for (let i = 1; i < count; i++) {
        expect(js[i].width).toBeGreaterThan(js[i - 1].width);
        expect(js[i].height).toBeGreaterThan(js[i - 1].height);
        expect(js[i].x - js[i].width / 2).toBeGreaterThan(js[i - 1].x + js[i - 1].width / 2 + 16);
      }
      for (const j of js) {
        expect(j.x - j.width / 2 - 8).toBeGreaterThan(AT.machine.x);
        expect(j.x + j.width / 2 + 8).toBeLessThan(AT.machine.x + AT.machine.width);
        expect(j.top - 60).toBeGreaterThan(AT.machine.y);
        expect(jarAt(j.x, j.top, count)).toBe(js.indexOf(j));
      }
      expect(jarAt(AT.board.x, AT.board.top - BOWL.height / 2, count)).toBe(-1);
    });

  it('every jar holds the most balls it can be asked for inside its glass', () => {
    const most = { small: 7, middle: 8, large: 9 };
    for (const count of [2, 3])
      for (const j of jars(count)) {
        const top = jarSpot(j, most[j.size] - 1);
        expect(top.y - BALL.jar / 2).toBeGreaterThanOrEqual(j.top - 2);
        expect(JAR_SIZES[j.size].cols).toBe(j.cols);
      }
  });

  it('the bowls stand apart on a board that hangs over the machine, clear of the way back and the help button', () => {
    for (const count of [2, 3]) {
      const b = boardOf(count);
      expect(b.x - b.width / 2).toBeGreaterThanOrEqual(300);
      for (const s of bowlSpots(count)) expect(s.y).toBeLessThan(AT.machine.y - 60);
    }
  });

  it('the machine is cut into one catching part per jar, from well over the machine down to its floor', () => {
    for (const count of [2, 3]) {
      const js = jars(count);
      const parts = jarParts(count);
      expect(parts[0].left).toBe(AT.machine.x);
      expect(parts.at(-1).right).toBe(AT.machine.x + AT.machine.width);
      parts.forEach((p, i) => {
        if (i) expect(p.left).toBe(parts[i - 1].right);
        const j = js[i];
        expect(p.left).toBeLessThan(j.x - j.width / 2 - JAR_WALL);
        expect(p.right).toBeGreaterThan(j.x + j.width / 2 + JAR_WALL);
        expect(p.top).toBeLessThan(AT.machine.y - 60);
        for (const [x, y] of [
          [p.left + 1, p.top + 1],
          [p.right - 1, p.bottom],
          [j.x, j.top - 150],
          [j.x, j.bottom],
        ])
          expect(jarAt(x, y, count)).toBe(i);
      });
      // A bowl still on the board, or beside the machine, pours into nothing.
      for (const s of bowlSpots(count)) expect(jarAt(s.x, s.y - BOWL.height / 2, count)).toBe(-1);
      expect(jarAt(AT.machine.x - 10, 400, count)).toBe(-1);
      expect(jarAt(AT.machine.x + AT.machine.width + 10, 400, count)).toBe(-1);
    }
  });

  it('has a picture for everything a task needs', () => {
    each((p) => {
      const t = jarsTextures(p);
      for (const key of [
        machineKey(p.jars.length),
        bowlKey(p.bowls.length),
        'jars-ring',
        'jars-lamp-on',
        'jars-lamp-off',
        'jars-jar-small',
        'jars-jar-large',
        'jars-shine-small',
      ])
        expect(t[key]).toMatch(/^<svg/);
    });
  });
});
