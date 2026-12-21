import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import { pierAt, partsLayout, shelfLayout, THICK } from '../src/obstacles/pier/layout.js';
import { STAGE } from '../src/obstacles/stage.js';
import { pierTextures, plankKey, signKey } from '../src/view/pierart.js';

const type = content.catalog.taskType('plank-pair');
const tasks = function* () {
  for (let level = 1; level <= 4; level++)
    for (let seed = 0; seed < 200; seed++)
      yield { level, params: type.generate({ difficulty: level, rng: createRng(seed) }) };
};

describe('the pier bridge: two planks that meet on a pier', () => {
  it('the two parts make the whole, and for each part exactly the planks of its length fit', () => {
    for (const { params: p } of tasks()) {
      expect(p.parts[0] + p.parts[1]).toBe(p.total);
      expect(Math.min(...p.parts)).toBeGreaterThanOrEqual(1);
      for (const [i, part] of p.parts.entries())
        for (const b of p.planks) expect(type.check(p, i, b.id)).toBe(b.len === part);
      // There is a plank for each part, also when both parts are as long.
      const need = p.parts[0] === p.parts[1] ? 2 : 1;
      for (const part of p.parts) expect(p.planks.filter((b) => b.len === part).length).toBeGreaterThanOrEqual(need);
      expect(p.planks.some((b) => !p.parts.includes(b.len))).toBe(true); // a mistake is possible
      expect(type.check(p, 2, 0)).toBe(false);
    }
  });

  it('the levels grow: more planks, fewer marks, then the digit', () => {
    for (const { level, params: p } of tasks()) {
      expect(p.planks.length).toBe(level === 1 ? 3 : 4);
      expect(p.marks).toBe({ 1: 'both', 2: 'left', 3: 'none', 4: 'none' }[level]);
      expect(p.sign).toBe(level > 1);
      expect(p.digits).toBe(level >= 3);
      if (level === 4) expect(p.total).toBe(10); // friends of ten
      // Wrong planks are close: never longer than the whole.
      for (const b of p.planks) expect(b.len).toBeLessThanOrEqual(p.total + 1);
    }
  });

  it('the river fits between the child and the slide; the pier stands between the banks', () => {
    for (const { params: p } of tasks()) {
      const at = pierAt(p);
      expect(at.right - at.left).toBe(p.total * at.unit);
      expect(at.left).toBeGreaterThan(at.child.x + 80);
      expect(at.right).toBeLessThan(at.slide.x - 20);
      expect(at.pier).toBeGreaterThan(at.left);
      expect(at.pier).toBeLessThan(at.right);
      const lay = partsLayout(p, at);
      expect(lay.spots[0].x - lay.widths[0] / 2).toBeCloseTo(at.left);
      expect(lay.spots[1].x + lay.widths[1] / 2).toBeCloseTo(at.right);
      expect(lay.spots[0].x + lay.widths[0] / 2).toBeCloseTo(at.pier);
    }
  });

  it('the planks on the board are as long as on the bridge, apart from each other, and above the bridge', () => {
    for (const { params: p } of tasks()) {
      const at = pierAt(p);
      const shelf = shelfLayout(p, at);
      expect(shelf.rows.length).toBeLessThanOrEqual(3);
      for (const b of p.planks) {
        const s = shelf.spots[b.id];
        const w = b.len * at.unit;
        expect(s.x - w / 2).toBeGreaterThan(200);
        expect(s.x + w / 2).toBeLessThan(at.slide.x);
        expect(s.y + THICK / 2).toBeLessThan(at.deck - 150);
        expect(s.y - THICK / 2 - 36).toBeGreaterThan(80); // room for the digit's tag
        for (const o of p.planks) {
          if (o.id === b.id || shelf.spots[o.id].y !== s.y) continue;
          expect(Math.abs(shelf.spots[o.id].x - s.x)).toBeGreaterThanOrEqual((w + o.len * at.unit) / 2 + 40);
        }
      }
      expect(at.deck).toBeLessThan(STAGE.ground);
    }
  });

  it('there is a picture for every plank, and the sign from level 2', () => {
    for (const { params: p } of tasks()) {
      const at = pierAt(p);
      const pictures = pierTextures(p);
      for (const b of p.planks) expect(pictures[plankKey(b.len, at.unit, p.digits)]).toContain('<svg');
      expect(Boolean(pictures[signKey(p.total, p.digits)])).toBe(p.sign);
      if (p.digits)
        for (const b of p.planks) expect(pictures[plankKey(b.len, at.unit, true)]).toContain(`>${b.len}</text>`);
    }
  });
});
