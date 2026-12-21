import { describe, it, expect } from 'vitest';
import { iceTextures, ICE, FLAVOR_NAMES, FLAVORS, TUBS } from '../src/view/iceart.js';
import { iceChoices, dotsOf, MIN_SCOOPS, MAX_SCOOPS } from '../src/core/icechoice.js';
import { createRng } from '../src/core/random.js';

describe('the choice at the ice-cream shop', () => {
  it('two or three cards, 1 to 10, never two the same, digits and dots', () => {
    const counts = new Set();
    const looks = new Set();
    const amounts = new Set();
    for (let seed = 1; seed < 400; seed++) {
      const cards = iceChoices(createRng(seed));
      counts.add(cards.length);
      expect(new Set(cards.map((c) => c.n)).size).toBe(cards.length);
      for (const c of cards) {
        expect(c.n).toBeGreaterThanOrEqual(MIN_SCOOPS);
        expect(c.n).toBeLessThanOrEqual(MAX_SCOOPS);
        looks.add(c.look);
        amounts.add(c.n);
      }
    }
    expect([...counts].sort()).toEqual([2, 3]);
    expect([...looks].sort()).toEqual(['digit', 'dots']);
    expect(amounts.size).toBe(10);
  });

  it('dots come in rows of up to five, as many as the card is worth', () => {
    for (let n = 1; n <= 10; n++) {
      const dots = dotsOf(n);
      expect(dots).toHaveLength(n);
      const rows = new Set(dots.map((d) => d.y));
      expect(rows.size).toBe(n > 5 ? 2 : 1);
      for (const d of dots) expect(d.x > 0 && d.x < 1 && d.y > 0 && d.y < 1).toBe(true);
    }
  });
});

describe('the ice-cream shop', () => {
  it('has a picture for every part, and a scoop for every flavour', () => {
    const pictures = iceTextures();
    for (const key of [ICE.room, ICE.shop, ICE.bear, ICE.bird, ICE.cone, ICE.bench, ICE.map])
      expect(pictures[key], key).toMatch(/^<svg /);
    for (const f of FLAVOR_NAMES) expect(pictures[ICE.scoop(f)], f).toMatch(/^<svg /);
  });

  it('every flavour has a tub on the counter, so the bear can scoop it', () => {
    expect(TUBS.map((t) => t.flavor).sort()).toEqual([...FLAVOR_NAMES].sort());
  });

  it('no flavour is green: everything stands on the meadow', () => {
    const green = (hex) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      return g > r + 30 && g > b + 30;
    };
    for (const [name, colors] of Object.entries(FLAVORS))
      for (const c of colors) expect(green(c), `${name} ${c}`).toBe(false);
  });
});
