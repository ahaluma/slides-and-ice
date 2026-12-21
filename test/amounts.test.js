import { describe, it, expect } from 'vitest';
import { arrange, extent, GAP, LAYOUTS } from '../src/core/amounts.js';
import { createRng } from '../src/core/random.js';

const apart = (spots) => {
  let min = Infinity;
  for (let i = 0; i < spots.length; i++)
    for (let k = i + 1; k < spots.length; k++)
      min = Math.min(min, Math.hypot(spots[i].x - spots[k].x, spots[i].y - spots[k].y));
  return min;
};

describe('amount pictures', () => {
  it('every layout shows exactly the amount, and no two balls touch', () => {
    for (const layout of LAYOUTS)
      for (let n = 1; n <= 20; n++)
        for (let seed = 0; seed < 20; seed++) {
          const spots = arrange(n, layout, createRng(seed));
          expect(spots, `${layout} ${n}`).toHaveLength(n);
          if (n > 1) expect(apart(spots), `${layout} ${n} seed ${seed}`).toBeGreaterThan(1);
        }
    expect(arrange(0, 'row')).toEqual([]);
  });

  it('a row is one line', () => {
    for (let n = 1; n <= 5; n++) expect(new Set(arrange(n, 'row').map((s) => s.y)).size).toBe(1);
  });

  it('a die looks like a die: five has its middle, six is two columns of three', () => {
    const five = arrange(5, 'dice');
    expect(five).toContainEqual({ x: 0, y: 0 });
    expect(five.filter((s) => s.x !== 0 && s.y !== 0)).toHaveLength(4);
    const six = arrange(6, 'dice');
    expect(new Set(six.map((s) => s.x)).size).toBe(2);
    expect(new Set(six.map((s) => s.y)).size).toBe(3);
  });

  it('rows of five: a full row before the next one starts', () => {
    for (let n = 1; n <= 20; n++) {
      const rows = new Map();
      for (const s of arrange(n, 'fives')) rows.set(s.y, (rows.get(s.y) ?? 0) + 1);
      const sizes = [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([, c]) => c);
      expect(
        sizes.slice(0, -1).every((c) => c === 5),
        `${n}`,
      ).toBe(true);
      expect(sizes.at(-1)).toBe(n % 5 || 5);
    }
  });

  it('what a layout cannot show falls back to rows of five', () => {
    expect(arrange(7, 'dice')).toEqual(arrange(7, 'fives'));
    expect(arrange(8, 'row')).toEqual(arrange(8, 'fives'));
  });

  it('scattered is different every time but the same for the same seed, and stays compact', () => {
    expect(arrange(6, 'scattered', createRng(1))).toEqual(arrange(6, 'scattered', createRng(1)));
    expect(arrange(6, 'scattered', createRng(1))).not.toEqual(arrange(6, 'scattered', createRng(2)));
    for (let seed = 0; seed < 50; seed++) {
      const e = extent(arrange(10, 'scattered', createRng(seed)));
      expect(e.x).toBeLessThanOrEqual(GAP * 3);
      expect(e.y).toBeLessThanOrEqual(GAP * 3);
    }
  });

  it('every picture is centred', () => {
    for (const layout of LAYOUTS)
      for (let n = 1; n <= 10; n++) {
        const spots = arrange(n, layout, createRng(n));
        const xs = spots.map((s) => s.x);
        const ys = spots.map((s) => s.y);
        expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(0);
        expect(Math.min(...ys) + Math.max(...ys)).toBeCloseTo(0);
      }
  });
});
