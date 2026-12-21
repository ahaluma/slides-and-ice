import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import { createPlan } from '../src/obstacles/plan/logic.js';
import { place, rescuePick, whole, nextSlot } from '../src/obstacles/slots.js';
import { AT, TILE, fieldLayout, planLayout, boardLayout } from '../src/obstacles/plan/layout.js';
import { STAGE } from '../src/obstacles/stage.js';
import { planTextures, tileKey, FIELD_KEY } from '../src/view/planart.js';

const type = content.catalog.taskType('position');
const tasks = function* () {
  for (let level = 1; level <= content.skills.position.maxLevel; level++)
    for (let seed = 0; seed < 80; seed++)
      yield { level, seed, params: type.generate({ difficulty: level, rng: createRng(seed) }) };
};

describe('the building-plan bridge', () => {
  it('every generated bridge can be built after the plan, field by field from the back row', () => {
    for (const { level, seed, params: p } of tasks()) {
      const b = createPlan(p, type.check);
      expect(nextSlot(b)).toBe(0);
      while (!whole(b)) {
        const pick = rescuePick(b);
        expect(pick.id, `level ${level} seed ${seed}`).not.toBe(null);
        expect(p.tiles[pick.id].kind).toBe(p.plan[pick.slot]);
        expect(place(b, pick.slot, pick.id).fits).toBe(true);
      }
      expect(b.mistakes).toBe(0);
    }
  });

  it('a tile of another kind does not fit, and that is a mistake', () => {
    for (const { params: p } of tasks()) {
      const b = createPlan(p, type.check);
      const wrong = p.tiles.find((t) => t.kind !== p.plan[0]);
      expect(place(b, 0, wrong.id)).toEqual({ fits: false, whole: false });
      expect(b.mistakes).toBe(1);
    }
  });

  it('the fields lie over the river and do not overlap; the plan shows the same grid, not mirrored', () => {
    for (const [rows, cols] of [
      [1, 3],
      [1, 4],
      [2, 3],
    ]) {
      const f = fieldLayout(rows, cols);
      expect(f.spots).toHaveLength(rows * cols);
      expect(f.spots[0].x - TILE / 2).toBeGreaterThanOrEqual(AT.left);
      expect(f.spots.at(-1).x + TILE / 2).toBeLessThanOrEqual(AT.right);
      expect(f.pitch).toBeGreaterThanOrEqual(TILE);
      expect(f.spots.at(-1).y + TILE / 2).toBeLessThanOrEqual(STAGE.ground + 4);
      const lid = planLayout(rows, cols);
      // Left on the plan is left on the bridge, the back row is the top row of the plan.
      for (let i = 1; i < rows * cols; i++) {
        expect(Math.sign(lid.spots[i].x - lid.spots[i - 1].x)).toBe(Math.sign(f.spots[i].x - f.spots[i - 1].x));
        expect(Math.sign(lid.spots[i].y - lid.spots[i - 1].y)).toBe(Math.sign(f.spots[i].y - f.spots[i - 1].y));
      }
      // The plan stands on the near bank, left of the bridge.
      expect(AT.lid.x + lid.width / 2).toBeLessThan(AT.left + 70);
      expect(AT.lid.x - lid.width / 2).toBeGreaterThan(0);
    }
  });

  it('the tiles wait above the bridge, apart, and are never green like the meadow', () => {
    for (const { params: p } of tasks()) {
      const board = boardLayout(p.tiles.length);
      const fields = fieldLayout(p.rows, p.cols);
      expect(board.shelf).toBeLessThan(Math.min(...fields.spots.map((s) => s.y)) - TILE / 2 - 60);
      expect(board.spots[0].x - TILE / 2).toBeGreaterThan(0);
      expect(board.spots.at(-1).x + TILE / 2).toBeLessThan(STAGE.width);
      const pictures = planTextures(p);
      expect(pictures[FIELD_KEY]).toContain('<svg');
      for (const k of p.kinds) {
        expect(pictures[tileKey(k)]).toContain('<svg');
        const [r, g, b] = [(k.color >> 16) & 255, (k.color >> 8) & 255, k.color & 255];
        expect(g > r && g > b, `colour ${k.color.toString(16)}`).toBe(false);
      }
    }
  });
});
