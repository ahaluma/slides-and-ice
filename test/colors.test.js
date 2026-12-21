import { describe, it, expect } from 'vitest';
import { PLATE, EDGE, BACKGROUNDS } from '../src/view/place.js';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import {
  COLORS,
  SETS,
  MIN_CONTRAST,
  VISIONS,
  contrast,
  colorName,
  colorValue,
  inOneSet,
  ink,
} from '../src/core/colors.js';

/** Every colour a task shows: the values under these keys, and what a colour machine makes. */
const KEYS = new Set(['color', 'colors', 'cards', 'spares', 'right']);
function colorsIn(node, out = new Set(), key = null) {
  if (Array.isArray(node)) node.forEach((x) => colorsIn(x, out, key));
  else if (node && typeof node === 'object') {
    if (node.feature === 'color' && 'to' in node) out.add(node.to);
    for (const [k, v] of Object.entries(node)) colorsIn(v, out, KEYS.has(k) ? k : key === 'colors' ? key : null);
  } else if (key && node != null) out.add(node);
  return out;
}
const named = (c) => (typeof c === 'number' ? (colorName(c) ?? `#${c.toString(16)}`) : c);

// The things of the seesaw and the slope bridge are fruit in their own colours (an apple, a berry): they differ by what
// they are, the colour asks nothing.
const PICTURES = new Set(['balance', 'slope-one', 'slope-diff']);

/** All tasks of the types that show colours, for all levels, with and without the magic machine. */
function* coloured() {
  for (const type of content.catalog.taskTypes()) {
    if (PICTURES.has(type.id)) continue;
    for (const difficulty of [1, 2, 3])
      for (let seed = 0; seed < 60; seed++) {
        const params = type.generate({ difficulty, rng: createRng(seed), age: 6 });
        yield { type, difficulty, seed, params };
        if (type.withMachine)
          for (const level of [1, 2, 3])
            yield {
              type,
              difficulty,
              seed,
              level,
              params: type.withMachine(structuredClone(params), { level, rng: createRng(seed) }),
            };
      }
  }
}

describe('colours: the rule of the greatest contrast (docs/ux-guide.md, "Colours")', () => {
  it('every two colours of an allowed set stay far apart, for normal eyes and for colour-blind eyes', () => {
    for (const [name, set] of Object.entries(SETS))
      for (let i = 0; i < set.length; i++)
        for (let j = i + 1; j < set.length; j++)
          for (const v of VISIONS) {
            const min = v === 'normal' ? MIN_CONTRAST.normal : MIN_CONTRAST.colorBlind;
            expect(contrast(set[i], set[j], v), `${name}: ${set[i]} / ${set[j]}, ${v}`).toBeGreaterThanOrEqual(min);
          }
  });

  it('every set names only colours of the palette, and there is no green (it hides on the meadow)', () => {
    for (const set of Object.values(SETS)) for (const c of set) expect(Object.keys(COLORS)).toContain(c);
    for (const c of Object.keys(COLORS)) {
      const v = colorValue(c);
      const [r, g, b] = [(v >> 16) & 255, (v >> 8) & 255, v & 255];
      expect(g > r && g > b, c).toBe(false);
    }
  });

  it('the measure sees what colour-blind eyes mix up', () => {
    // Red and green are far apart for normal eyes, close without the green cone (deutan).
    expect(contrast('#c62828', '#2e9e44')).toBeGreaterThan(40);
    expect(contrast('#c62828', '#2e9e44', 'deutan')).toBeLessThan(MIN_CONTRAST.colorBlind);
    // Blue and violet, as the loom had them, are close without the blue cone (tritan).
    expect(contrast('#2f8fe6', '#8b5cf6', 'tritan')).toBeLessThan(MIN_CONTRAST.colorBlind);
    expect(contrast('red', 'red', 'protan')).toBe(0);
  });

  it('every task shows only colours of the palette, and all of them from one allowed set', () => {
    let seen = 0;
    for (const { type, difficulty, seed, level, params } of coloured()) {
      const shown = [...colorsIn(params)].map(named);
      if (!shown.length) continue;
      seen += 1;
      const where = `${type.id}, level ${difficulty}${level ? `, machine ${level}` : ''}, seed ${seed}: ${shown.join(', ')}`;
      for (const c of shown) expect(Object.keys(COLORS), where).toContain(c);
      expect(inOneSet(shown), where).toBe(true);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('a mark on a piece stands out from it: dark on light colours, white on dark ones', () => {
    expect(ink('yellow')).not.toBe('#ffffff');
    expect(ink('blue')).toBe('#ffffff');
  });

  it('an empty place stands out from every background: its dark edge on every background and on its plate; the plate differs from meadow and water too', () => {
    const css = (v) => '#' + v.toString(16).padStart(6, '0');
    for (const [name, bg] of Object.entries(BACKGROUNDS))
      for (const v of VISIONS) {
        expect(contrast(css(EDGE), css(bg), v), `edge on ${name}, ${v}`).toBeGreaterThanOrEqual(
          MIN_CONTRAST.colorBlind,
        );
        if (!name.startsWith('sky'))
          expect(contrast(css(PLATE), css(bg), v), `plate on ${name}, ${v}`).toBeGreaterThanOrEqual(20);
      }
    for (const v of VISIONS)
      expect(contrast(css(EDGE), css(PLATE), v), `edge on plate, ${v}`).toBeGreaterThanOrEqual(MIN_CONTRAST.normal);
  });

  it('no close-up draws an empty place see-through white: places use view/place.js', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    for (const f of readdirSync('src/scenes')) {
      const src = readFileSync(`src/scenes/${f}`, 'utf8');
      // A see-through white fill over the background is what made the pier's places look green.
      for (const m of src.matchAll(/fillStyle\(0xffffff, 0?\.(\d+)\)[^\n]*\n[^\n]*fillRoundedRect/g))
        expect.fail(`${f}: see-through white place (${m[0].split('\n')[0].trim()})`);
    }
  });
});
