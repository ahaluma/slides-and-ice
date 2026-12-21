import { describe, it, expect } from 'vitest';
import { simulate, measure, report, ROWS, CHILDREN } from '../scripts/sim/simulate.js';
import { content } from '../src/content.js';

describe('the simulation', () => {
  const runs = (kind) => [1, 2].map((seed) => simulate({ kind, rounds: 24, seed, content }));

  it('plays rounds with the game itself and reports every row for every kind of child', () => {
    const byKind = Object.fromEntries(Object.keys(CHILDREN).map((k) => [k, measure(runs(k), content.skills)]));
    const table = report(byKind);
    expect(table.split('\n')).toHaveLength(ROWS.length + 2);
    for (const [, label] of ROWS) expect(table).toContain(label);
  });

  it('is the same for the same seed', () => {
    const a = simulate({ kind: 'average', rounds: 10, seed: 3, content });
    const b = simulate({ kind: 'average', rounds: 10, seed: 3, content });
    expect(a.rounds.map((r) => r.results.map((x) => x.key))).toEqual(b.rounds.map((r) => r.results.map((x) => x.key)));
  });

  it('a strong child gets further than a weak one, and never meets the same question twice in a row', () => {
    const strong = measure(runs('strong'), content.skills);
    const weak = measure(runs('weak'), content.skills);
    expect(Number(strong.averageLevel)).toBeGreaterThan(Number(weak.averageLevel));
    expect(Number(strong.skillsOpen)).toBeGreaterThanOrEqual(Number(weak.skillsOpen));
    // Only a level with one question can come again (funnel-five at level 1: always five).
    expect(parseInt(strong.again)).toBeLessThanOrEqual(2);
  });
});
