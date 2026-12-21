import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import {
  createStones,
  nextHole,
  whole,
  place,
  helperPlaces,
  fitting,
  pikoPicks,
  rescuePick,
} from '../src/obstacles/stones/logic.js';
import { AT, GROW, plateLayout, boardLayout } from '../src/obstacles/stones/layout.js';
import { STAGE } from '../src/obstacles/stage.js';
import { stonesTextures, stoneKey, holeKey, sideOf } from '../src/view/stonesart.js';

const type = content.catalog.taskType('shapes');
const tasks = function* () {
  for (let level = 1; level <= content.skills.shapes.maxLevel; level++)
    for (let seed = 0; seed < 80; seed++)
      yield { level, seed, params: type.generate({ difficulty: level, rng: createRng(seed), age: 6 }) };
};

describe('the stone bridge: putting stones in', () => {
  const params = {
    holes: [
      { shape: 'circle', size: 'big' },
      { shape: 'square', size: 'small' },
    ],
    stones: [
      { id: 0, shape: 'square', size: 'small' },
      { id: 1, shape: 'square', size: 'big' },
      { id: 2, shape: 'circle', size: 'big' },
    ],
  };
  const check = type.check;

  it('the holes come in order from the near bank; a stone that fits stays and is used up', () => {
    const b = createStones(params, check);
    expect(nextHole(b)).toBe(0);
    expect(place(b, 0, 2)).toEqual({ fits: true, whole: false });
    expect(b.free).toEqual([0, 1]);
    expect(place(b, 1, 0)).toEqual({ fits: true, whole: true });
    expect(whole(b)).toBe(true);
    expect(b.mistakes).toBe(0);
  });

  it('a stone of the right form in the wrong size does not fit, and that is a mistake', () => {
    const b = createStones(params, check);
    expect(place(b, 1, 1)).toEqual({ fits: false, whole: false });
    expect(b.mistakes).toBe(1);
    expect(b.open).toEqual([0, 1]);
    expect(b.free).toEqual([0, 1, 2]);
  });

  it('a stone put where no open hole is, or a stone already used, does nothing and is no mistake', () => {
    const b = createStones(params, check);
    expect(place(b, 5, 0)).toBe(null);
    place(b, 0, 2);
    expect(place(b, 0, 0)).toBe(null);
    expect(place(b, 1, 2)).toBe(null);
    expect(b.mistakes).toBe(0);
  });

  it("a helper's wrong stone is not the child's mistake; the rescue always fits", () => {
    const b = createStones(params, check);
    expect(helperPlaces(b, 1, 1)).toEqual({ fits: false, whole: false });
    expect(b.mistakes).toBe(0);
    expect(rescuePick(b)).toEqual({ slot: 0, id: 2 });
    expect(fitting(b, 1)).toBe(0);
  });

  it('Piko is right about every second time and otherwise picks another free stone', () => {
    const b = createStones(params, check);
    expect(pikoPicks(b, () => 0.1)).toEqual({ slot: 0, id: 2 });
    const wrong = pikoPicks(b, () => 0.9);
    expect(wrong.slot).toBe(0);
    expect(wrong.id).not.toBe(2);
    expect(b.free).toContain(wrong.id);
  });

  it('every generated bridge can be finished with its stones, and Piko and the rescue only take free stones', () => {
    for (const { level, seed, params: p } of tasks()) {
      const b = createStones(p, check);
      while (!whole(b)) {
        const pick = rescuePick(b);
        expect(pick.id, `level ${level} seed ${seed}`).not.toBe(null);
        expect(place(b, pick.slot, pick.id).fits).toBe(true);
      }
      expect(b.mistakes).toBe(0);
    }
  });
});

describe('the stone bridge: where things are', () => {
  it('the plates fit over the river side by side, their holes on the bridge', () => {
    for (const n of [3, 4]) {
      const lay = plateLayout(n);
      expect(lay.spots[0].x - lay.plate.width / 2).toBeGreaterThanOrEqual(AT.left);
      expect(lay.spots.at(-1).x + lay.plate.width / 2).toBeLessThanOrEqual(AT.right);
      expect(lay.spots[0].y + lay.plate.height / 2).toBeLessThanOrEqual(STAGE.ground + 4);
    }
  });

  it('the stones wait above the bridge, big and apart, and the biggest hole fits in its plate', () => {
    for (const { params: p } of tasks()) {
      const lay = plateLayout(p.holes.length);
      const board = boardLayout(p.stones.length);
      expect(board.shelf).toBeLessThan(lay.spots[0].y - lay.plate.height / 2 - 60);
      expect(board.spots[0].x - 70).toBeGreaterThan(0);
      expect(board.spots.at(-1).x + 70).toBeLessThan(STAGE.width);
      const biggest = Math.max(...p.holes.map((h) => sideOf(p.sizes, h.size))) - 24;
      expect(biggest).toBeLessThanOrEqual(lay.plate.width);
      // A small stone is still big for a child's finger.
      expect(p.sizes.small * GROW * 2).toBeGreaterThanOrEqual(56);
    }
  });

  it('there is a picture for every stone and every hole, and no stone is green like the meadow', () => {
    for (const { params: p } of tasks()) {
      const pictures = stonesTextures(p);
      for (const s of p.stones) expect(pictures[stoneKey(s)]).toContain('<svg');
      for (const h of p.holes) expect(pictures[holeKey(h)]).toContain('<svg');
      for (const s of p.stones) {
        const [r, g, b] = [(s.color >> 16) & 255, (s.color >> 8) & 255, s.color & 255];
        expect(g > r && g > b, `colour ${s.color.toString(16)}`).toBe(false);
      }
    }
  });
});
