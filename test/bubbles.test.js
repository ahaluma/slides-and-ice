import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import {
  BUBBLES_LEVELS,
  KINDS,
  RAINBOW,
  RAINBOW_AFTER,
  TIDY_AFTER,
  MAX_ANGLE,
  Bubbles,
  around,
  cellAt,
  dealBubbles,
  launchOf,
} from '../src/playground/bubbles.js';

const LEVELS = [1, 2, 3];
const SEEDS = Array.from({ length: 25 }, (_, i) => i + 1);
const ANGLES = Array.from({ length: 121 }, (_, i) => -MAX_ANGLE + (2 * MAX_ANGLE * i) / 120);
const game = (level, seed) => {
  const rng = createRng(seed);
  return new Bubbles(dealBubbles(level, rng), rng);
};
/** A game of level 1 with these rows: digits are kinds, a dot is an empty cell. */
const board = (...lines) => {
  const rows = lines.map((l) => [...l].map((c) => (c === '.' ? null : Number(c))));
  return new Bubbles({ level: 1, kinds: [0, 1, 2], rows }, createRng(1));
};

/** Plays to the end; `aim(game)` gives the angle. Returns the shots, or Infinity over `limit`. */
const play = (g, aim, limit = 400) => {
  while (!g.done && g.shots < limit) g.shoot(aim(g));
  return g.done ? g.shots : Infinity;
};
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

describe('the bubbles', () => {
  it('every kind has a colour and a shape of its own', () => {
    expect(new Set(KINDS.map((k) => k.color)).size).toBe(KINDS.length);
    expect(new Set(KINDS.map((k) => k.shape)).size).toBe(KINDS.length);
  });

  it('deals the rows of the level, with every kind of the game', () => {
    for (const level of LEVELS)
      for (const seed of SEEDS) {
        const plan = BUBBLES_LEVELS[level - 1];
        const d = dealBubbles(level, createRng(seed));
        expect(d.rows).toHaveLength(plan.rows);
        expect(d.rows.every((r) => r.length === plan.cols)).toBe(true);
        expect([...new Set(d.rows.flat())].sort()).toEqual([...d.kinds].sort());
        expect(d.kinds).toHaveLength(plan.kinds);
      }
  });

  it('cells that touch are one bubble apart, and touching goes both ways', () => {
    for (const [row, col] of [
      [2, 3],
      [3, 3],
    ])
      for (const n of around(row, col)) {
        const a = cellAt(row, col);
        const b = cellAt(n.row, n.col);
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(1);
        expect(around(n.row, n.col)).toContainEqual({ row, col });
      }
  });

  it('the lowest place a bubble can stop at leaves room for the one the child holds', () => {
    for (const level of LEVELS)
      expect(launchOf(level) - cellAt(BUBBLES_LEVELS[level - 1].keep, 0).y).toBeGreaterThanOrEqual(1);
  });

  it('every shot stays between the walls and ends at a free cell', () => {
    for (const level of LEVELS) {
      const g = game(level, 5);
      for (const a of [...ANGLES, -3, 3]) {
        const { path, cell } = g.trace(a);
        for (const p of path) {
          expect(p.x).toBeGreaterThanOrEqual(0.5);
          expect(p.x).toBeLessThanOrEqual(g.width - 0.5);
        }
        expect(g.kindAt(cell)).toBe(null);
        const end = path.at(-1);
        expect(Math.hypot(end.x - cellAt(cell.row, cell.col).x, end.y - cellAt(cell.row, cell.col).y)).toBeLessThan(1);
      }
    }
  });

  it('three of a kind pop, and what hangs on nothing falls', () => {
    const g = board('....00....', '....1.....');
    g.loaded = 0;
    const straight = ANGLES.find((a) => g.pops(g.trace(a).cell, 0).length);
    const r = g.shoot(straight);
    expect(r.result).toBe('pop');
    expect(r.popped).toHaveLength(2);
    expect(r.dropped).toEqual([{ row: 1, col: 4, kind: 1 }]);
    expect(g.done).toBe(true);
  });

  it('two of a kind only hang together', () => {
    const g = board('.....0....');
    g.loaded = 0;
    expect(g.shoot(0).result).toBe('stay');
    expect(g.hanging()).toHaveLength(2);
  });

  it('a bubble that would hang too low bursts', () => {
    const g = board(...Array(5).fill('0101010101'));
    g.loaded = 2;
    const before = g.hanging().length;
    expect(g.shoot(0).result).toBe('burst');
    expect(g.hanging()).toHaveLength(before);
  });

  it('late in a game a bubble stays only beside one of its kind', () => {
    const g = board('.....0....');
    g.shots = TIDY_AFTER;
    g.loaded = 1;
    expect(g.shoot(0).result).toBe('burst');
    g.loaded = 0;
    expect(g.shoot(0).result).toBe('stay');
  });

  it('the rainbow comes after misses and pops what it touches, or else what is nearest', () => {
    const g = board('0......1..', '0.........');
    g.misses = RAINBOW_AFTER;
    g.feed();
    expect(g.loaded).toBe(RAINBOW);
    // Straight up it meets the top beside no bubble: the 1 is nearer than the 0s.
    const r = g.shoot(0);
    expect(r.result).toBe('pop');
    expect(r.popped.map((b) => b.col)).toEqual([7]);
    g.loaded = RAINBOW;
    expect(g.shoot(-MAX_ANGLE).popped).toHaveLength(2);
    expect(g.done).toBe(true);
  });

  it('the child holds only kinds that hang, and one that can pop something when any can', () => {
    for (const level of LEVELS)
      for (const seed of SEEDS.slice(0, 6)) {
        const g = game(level, seed);
        const rng = createRng(seed + 100);
        while (!g.done && g.shots < 60) {
          const present = g.hanging().map((b) => b.kind);
          expect(present).toContain(g.next);
          if (g.loaded !== RAINBOW) expect(present).toContain(g.loaded);
          const useful = g.useful();
          if (useful.length && g.loaded !== RAINBOW)
            expect(useful.includes(g.loaded) || useful.includes(g.next)).toBe(true);
          g.shoot(rng.pick(ANGLES));
        }
      }
  });

  /** A child who aims: at what pops most, with either bubble; else beside one of the same kind. */
  const aimed = (rng) => (g) => {
    const best = (kind) =>
      ANGLES.map((a) => ({ a, n: g.pops(g.trace(a).cell, kind).length })).sort((p, q) => q.n - p.n)[0];
    let shot = best(g.loaded);
    if (!shot.n && best(g.next).n) {
      g.swap();
      shot = best(g.loaded);
    }
    if (shot.n || g.loaded === RAINBOW) return shot.a;
    return rng.pick(ANGLES.filter((a) => g.group(g.trace(a).cell, g.loaded).length > 1).concat(rng.pick(ANGLES)));
  };

  it.each(LEVELS)('level %i: a child who shoots anywhere ends every game, one who aims needs few shots', (level) => {
    const shots = (player) =>
      SEEDS.slice(0, 12).map((seed) => {
        const rng = createRng(seed + 500);
        return play(game(level, seed), player(rng));
      });
    const wild = shots((rng) => () => rng.pick(ANGLES));
    const good = shots(aimed);
    if (process.env.SHOW) console.log(level, 'wild', mean(wild), Math.max(...wild), 'aimed', mean(good), ...good);
    expect(Math.max(...wild)).toBeLessThan(150);
    expect(mean(good)).toBeLessThan(10 + 8 * level);
  });
});
