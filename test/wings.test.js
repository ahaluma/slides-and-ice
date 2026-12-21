import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { symmetry, mirrorOf } from '../src/tasks/symmetry/logic.js';
import { createWings } from '../src/obstacles/wings/logic.js';
import { place } from '../src/obstacles/slots.js';
import { AT, TILE, wingLayout, boardLayout } from '../src/obstacles/wings/layout.js';
import { wingsTextures, tileKey } from '../src/view/wingsart.js';
import { colorSet, colorValue } from '../src/core/colors.js';

const each = (fn) => {
  for (const difficulty of [1, 2, 3])
    for (let seed = 0; seed < 200; seed++) fn(symmetry.generate({ difficulty, rng: createRng(seed) }), difficulty);
};
const fits = (p, k) => p.tiles.filter((t) => symmetry.check(p, k, t.id));

describe('butterfly bridge: the task', () => {
  it('has the rows, wedges and extra tiles of each level', () => {
    each((p, d) => {
      expect(p.rows).toBe(d === 3 ? 2 : 1);
      expect(p.side).toBe(2);
      expect(p.left).toHaveLength(p.rows * p.side);
      const wedges = p.left.filter((k) => p.kinds[k].shape === 'wedge').length;
      expect(wedges).toBe({ 1: 0, 2: 1, 3: 2 }[d]);
      expect(p.tiles).toHaveLength(p.left.length + (d === 1 ? 0 : 1));
    });
  });

  it('uses only the colours of the basic set', () => {
    const basic = colorSet('basic').map(colorValue);
    each((p) => p.kinds.forEach((k) => expect(basic).toContain(k.color)));
  });

  it('every field of the right wing has a tile that fits: the mirror image of its left tile', () => {
    each((p) => {
      p.left.forEach((kind, k) => {
        expect(fits(p, k).length).toBeGreaterThanOrEqual(1);
        for (const t of fits(p, k)) expect(p.kinds[t.kind]).toEqual(mirrorOf(p.kinds[kind]));
      });
    });
  });

  it('laying the left wing in the same order (a copy) is never the mirror image', () => {
    each((p) => {
      for (let r = 0; r < p.rows; r++) {
        const row = p.left.slice(r * p.side, (r + 1) * p.side);
        // the copy puts the outer tile of the left wing next to the body on the right
        const copy = [...row].reverse();
        expect(
          copy.every(
            (kind, c) =>
              p.tiles.some((t) => t.kind === kind && symmetry.check(p, r * p.side + c, t.id)) &&
              p.kinds[kind].shape !== 'wedge',
          ),
        ).toBe(false);
      }
    });
  });

  it('a wedge leans the other way on the right; the extra tile is the wedge not turned', () => {
    each((p, d) => {
      p.left.forEach((kind, k) => {
        const left = p.kinds[kind];
        if (left.shape !== 'wedge') return;
        const same = p.tiles.find((t) => t.kind === kind);
        if (same) expect(symmetry.check(p, k, same.id)).toBe(false);
      });
      if (d === 2)
        expect(
          p.tiles.some(
            (t) => p.kinds[t.kind].shape === 'wedge' && t.kind === p.left.find((k) => p.kinds[k].shape === 'wedge'),
          ),
        ).toBe(true);
    });
  });

  it('the solution opens the bridge with no mistake', () => {
    each((p) => {
      const b = createWings(p, symmetry.check);
      const used = new Set();
      p.left.forEach((_, k) => {
        const t = fits(p, k).find((x) => !used.has(x.id));
        used.add(t.id);
        expect(place(b, k, t.id).fits).toBe(true);
      });
      expect(b.open).toHaveLength(0);
      expect(b.mistakes).toBe(0);
    });
  });
});

describe('butterfly bridge: the layout and the pictures', () => {
  it('the wings lie on the bridge, mirrored across the body, tiles never touching', () => {
    for (const rows of [1, 2]) {
      const w = wingLayout(rows, 2);
      w.left.forEach((s, k) => {
        expect(AT.body - s.x).toBe(w.right[k].x - AT.body);
        expect(s.y).toBe(w.right[k].y);
        expect(s.x - TILE / 2).toBeGreaterThanOrEqual(AT.left);
        expect(w.right[k].x + TILE / 2).toBeLessThanOrEqual(AT.right);
      });
      expect(w.pitch).toBeGreaterThan(TILE);
    }
    expect(boardLayout(5).spots).toHaveLength(5);
  });

  it('every kind of a task has its picture, and the two leans differ', () => {
    each((p) => {
      const pics = wingsTextures(p);
      for (const k of p.kinds) expect(pics[tileKey(k)]).toContain('<svg');
    });
    const red = colorValue('red');
    expect(
      wingsTextures({
        rows: 1,
        kinds: [
          { color: red, shape: 'wedge', lean: 'left' },
          { color: red, shape: 'wedge', lean: 'right' },
        ],
      }),
    ).toSatisfy((pics) => Object.keys(pics).length === 4);
  });
});
