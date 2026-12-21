import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { shapes } from '../src/tasks/shapes/logic.js';
import { orderSize } from '../src/tasks/order-size/logic.js';
import { position } from '../src/tasks/position/logic.js';
import { compareLength, REST } from '../src/tasks/length/logic.js';
import { chance, chanceOf, bestMachines, isMistake, drawBall } from '../src/tasks/chance/logic.js';

// That every bridge can be finished is checked for all obstacles in test/witness.test.js.
const SEEDS = 200;

describe('shape bridge', () => {
  it('a wrong stone is possible, and level 2 has one stone that looks right but does not fit', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      for (const d of [1, 2, 3]) {
        const p = shapes.generate({ difficulty: d, rng: createRng(seed), age: 6 });
        expect(p.stones.some((s) => !shapes.check(p, 0, s.id))).toBe(true);
        expect(p.stones.length - p.holes.length).toBe(d === 1 ? 0 : 1);
      }
    }
  });

  it('turned stones only on level 3; the colour says nothing about the form', () => {
    for (let seed = 0; seed < 50; seed++)
      expect(shapes.generate({ difficulty: 2, rng: createRng(seed) }).stones.every((s) => s.angle === 0)).toBe(true);
    const turned = Array.from({ length: 50 }, (_, seed) =>
      shapes.generate({ difficulty: 3, rng: createRng(seed) }),
    ).some((p) => p.stones.some((s) => s.angle !== 0));
    expect(turned).toBe(true);
    // Within one bridge, two stones of the same form need not share a colour, and colours are not tied to forms across bridges.
    const pairs = new Set();
    for (let seed = 0; seed < 50; seed++)
      for (const s of shapes.generate({ difficulty: 1, rng: createRng(seed) }).stones)
        pairs.add(`${s.shape}:${s.color}`);
    expect(pairs.size).toBeGreaterThan(6);
  });
});

describe('stairs bridge', () => {
  it('each step is one unit higher than the one below; a wrong block is possible', () => {
    const most = { 1: 5, 2: 7, 3: 10 };
    for (let seed = 0; seed < SEEDS; seed++) {
      for (const d of [1, 2, 3]) {
        const p = orderSize.generate({ difficulty: d, rng: createRng(seed) });
        p.lengths.forEach((len, i) => i && expect(len).toBe(p.lengths[i - 1] + 1));
        expect(Math.max(...p.lengths)).toBeLessThanOrEqual(most[d]);
        expect(p.gaps.length).toBeGreaterThanOrEqual(1);
        expect(p.gaps.length).toBeLessThan(p.lengths.length); // some steps still stand
        expect(p.blocks.length - p.gaps.length).toBe(d === 1 ? 0 : 1);
        expect(p.blocks.some((b) => !orderSize.check(p, p.gaps[0], b.id))).toBe(p.gaps.length > 1 || d > 1);
        expect(p.dots).toBe(d < 3); // a length comes with its number on the lower levels
      }
    }
  });
});

describe('building-plan bridge', () => {
  it('the plan uses several kinds; a wrong tile is possible; never mirrored', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      for (const d of [1, 2, 3]) {
        const p = position.generate({ difficulty: d, rng: createRng(seed) });
        expect(p.plan.length).toBe(p.rows * p.cols);
        expect(new Set(p.plan).size).toBeGreaterThanOrEqual(2);
        expect(p.tiles.some((t) => !position.check(p, 0, t.id))).toBe(true);
        expect(p.mirrored).toBeUndefined();
      }
    }
    expect(position.generate({ difficulty: 3, rng: createRng(1) }).rows).toBe(2);
  });
});

describe('ball bridge', () => {
  it('level 1: one machine surely gives the colour, the other never can', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      const p = chance.generate({ difficulty: 1, rng: createRng(seed) });
      const c = p.gaps[0];
      expect(p.machines.map((m) => chanceOf(m, c)).sort()).toEqual([0, 1]);
    }
  });

  it('there is always a better machine for the first gap, and enough balls of every wanted colour', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      for (const d of [2, 3]) {
        const p = chance.generate({ difficulty: d, rng: createRng(seed) });
        const ps = p.machines.map((m) => chanceOf(m, p.gaps[0]));
        expect(Math.max(...ps)).toBeGreaterThan(Math.min(...ps));
        for (const c of new Set(p.gaps)) {
          const have = p.machines.reduce((a, m) => a + (m[c] ?? 0), 0);
          expect(have).toBeGreaterThanOrEqual(p.gaps.filter((g) => g === c).length);
        }
        if (d === 3) expect(p.machines.length).toBe(3);
      }
    }
  });

  it('the choice is measured, not the luck; three wrong balls in a row, and the better machine surely gives the colour', () => {
    const machines = [
      { 0: 1, 1: 3 },
      { 0: 3, 1: 1 },
    ];
    expect(bestMachines(machines, 0)).toEqual([1]);
    expect(isMistake(machines, 0, 0)).toBe(true);
    expect(isMistake(machines, 1, 0)).toBe(false);
    const m = [{ 0: 1, 1: 9 }];
    expect(drawBall(m, 0, { random: () => 0.99, c: 0, force: true })).toBe(0);
    expect(m[0][0]).toBe(0);
    expect(drawBall([{ 1: 2 }], 0, { random: () => 0.1, c: 0, force: true })).toBe(1); // nothing to force
    expect(drawBall([{}], 0, { random: () => 0.5 })).toBeNull();
  });
});

describe('board bridge', () => {
  it('exactly one board fits; 2, 3 and 4 boards; every board looks different; flush only on level 1', () => {
    const count = { 1: 2, 2: 3, 3: 4 };
    for (let seed = 0; seed < SEEDS; seed++) {
      for (const d of [1, 2, 3]) {
        const p = compareLength.generate({ difficulty: d, rng: createRng(seed) });
        expect(p.boards).toHaveLength(count[d]);
        const fit = p.boards.filter((b) => compareLength.check(p, 0, b.id));
        expect(fit, `seed ${seed} level ${d}`).toHaveLength(1);
        expect(fit[0].len).toBeGreaterThanOrEqual(p.gap + 2 * REST);
        for (const b of p.boards)
          if (b !== fit[0]) expect(b.len < p.gap || (p.rock && b.len > p.gap + 2 * p.rock)).toBeTruthy();
        // On level 3 a stone stops a board that is too long, and there is one: the longest is not the answer.
        expect(Boolean(p.rock)).toBe(d === 3);
        if (d === 3) expect(Math.max(...p.boards.map((b) => b.len))).toBeGreaterThan(fit[0].len);
        else expect(Math.max(...p.boards.map((b) => b.len))).toBe(fit[0].len);
        const lens = p.boards.map((b) => b.len).sort((a, b) => a - b);
        lens.forEach((l, i) => i && expect(l - lens[i - 1]).toBeGreaterThanOrEqual(2));
        expect(lens[0]).toBeGreaterThanOrEqual(5);
        expect(p.aligned).toBe(d === 1);
        for (const o of p.offsets) {
          if (d === 1) expect(o).toBe(0);
          expect(o).toBeGreaterThanOrEqual(0);
          expect(o).toBeLessThan(1);
        }
      }
    }
  });

  it('the closest board that is too short gets closer with the level', () => {
    const closest = (d) => {
      let sum = 0;
      for (let seed = 0; seed < SEEDS; seed++) {
        const p = compareLength.generate({ difficulty: d, rng: createRng(seed) });
        sum += Math.max(...p.boards.filter((b) => b.len < p.gap).map((b) => b.len / p.gap));
      }
      return sum / SEEDS;
    };
    expect(closest(1)).toBeLessThan(0.6);
    expect(closest(2)).toBeGreaterThan(0.7);
    expect(closest(3)).toBeGreaterThan(0.83);
  });
});
