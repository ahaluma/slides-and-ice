import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import { AT, LYING, stairLayout, rackLayout } from '../src/obstacles/stairs/layout.js';
import { STAGE } from '../src/obstacles/stage.js';
import { stairsTextures, blockKey } from '../src/view/stairsart.js';

const type = content.catalog.taskType('order-size');
const tasks = function* () {
  for (let level = 1; level <= 3; level++)
    for (let seed = 0; seed < 80; seed++)
      yield { level, seed, params: type.generate({ difficulty: level, rng: createRng(seed) }) };
};

describe('the stairs bridge: where things are', () => {
  it('the stair stands on the near bank, between the child and the river, and its top step reaches the bridge', () => {
    for (const { params: p } of tasks()) {
      const s = stairLayout(p.lengths);
      expect(s.steps[0].x).toBeGreaterThanOrEqual(AT.start - 1);
      expect(s.steps.at(-1).x + s.width).toBeCloseTo(AT.left, 5);
      expect(s.steps.at(-1).top).toBeCloseTo(AT.deck, 5);
      s.steps.forEach((st, i) => i && expect(st.height - s.steps[i - 1].height).toBeCloseTo(s.unit, 5));
      // A step is wide enough to be seen and hit, even with ten steps.
      expect(s.width).toBeGreaterThanOrEqual(30);
      expect(AT.child.x + 40).toBeLessThan(s.steps[0].x + 1);
    }
  });

  it('the blocks lie on the rack above the bridge, each on its own shelf, and fit on it', () => {
    for (const { params: p } of tasks()) {
      const s = stairLayout(p.lengths);
      const rack = rackLayout(p.blocks.length);
      expect(rack.shelf).toBeLessThan(AT.deck - 80);
      for (const b of p.blocks) expect(b.len * s.unit + 14).toBeLessThanOrEqual(rack.width);
      expect(AT.rack.x + rack.width / 2).toBeLessThan(AT.slide.x);
      expect(rack.spots[0].y - LYING / 2).toBeGreaterThan(0);
    }
  });

  it('there is a lying and a standing picture for every block and every step', () => {
    for (const { params: p } of tasks()) {
      const s = stairLayout(p.lengths);
      const pictures = stairsTextures(p, s);
      const look = { unit: s.unit, width: s.width, dots: p.dots };
      for (const len of [...p.lengths, ...p.blocks.map((b) => b.len)])
        for (const up of [true, false]) expect(pictures[blockKey(len, up, look)]).toContain('<svg');
    }
    expect(STAGE.ground - AT.deck).toBeGreaterThan(200);
  });
});
