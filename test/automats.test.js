/**
 * Which automat a node gets: skill, then task type, then an obstacle that fits the child's level, preferring one this round has not shown yet. Played with made-up automats, so the
 * rule is checked before the real new automats exist.
 */
import { describe, it, expect } from 'vitest';
import { generateMission } from '../src/core/generator.js';
import { createLearner, dayNumber } from '../src/core/learner.js';
import { createCatalog, checkCatalog } from '../src/core/catalog.js';
import { content } from '../src/content.js';
import obstacles from '../src/data/obstacles.json';
import playthings from '../src/data/playthings.json';
import template from '../src/data/missions/piko-lost.json';
import skills from '../src/data/skills.json';
import meadow from '../src/data/regions/meadow.json';
import forest from '../src/data/regions/forest.json';

const regions = { meadow, forest };
const DAY = dayNumber(new Date(2026, 0, 10));
const make = (id, skill, kinds, fromLevel) => ({
  id,
  skills: [skill],
  obstacles: kinds,
  fromLevel,
  generate: ({ obstacle }) => ({ obstacle }),
  solves: () => true,
});
const machines = {
  ...obstacles,
  flash: { at: 'node', checks: 'button', reward: 'slide' },
  funnels: { at: 'node', checks: 'button', reward: 'slide' },
};
const nodeKinds = (m) =>
  Object.values(m.tasks)
    .filter((t) => m.nodes.some((n) => n.id === t.at))
    .map((t) => t.obstacle);
const learnerAt = (missions, levels = {}) => {
  const l = createLearner(skills);
  l.missionsCompleted = missions;
  for (const [k, v] of Object.entries(levels)) l.skills[k].level = v;
  return l;
};
const gen = (catalog, learner, seed, age) =>
  generateMission({ template, regions, learner, catalog, skills, seed, age, day: DAY });

describe('choice of automat', () => {
  it('an automat names no age: the age sets only the size of a round', () => {
    const aged = { ...machines, funnels: { ...machines.funnels, fromAge: 5 } };
    const catalog = createCatalog({
      obstacles: aged,
      playthings,
      taskTypes: [make('a', 'count', ['door', 'funnels'])],
    });
    expect(checkCatalog(catalog, skills)).toContain(
      'obstacle funnels: no fromAge; the age sets only the size of a round',
    );
  });

  it('brings a harder automat only from its level on', () => {
    const catalog = createCatalog({
      obstacles: machines,
      playthings,
      taskTypes: [make('a', 'count', ['door', 'flash'], { flash: 3 })],
    });
    for (let seed = 0; seed < 40; seed++) {
      const m = gen(catalog, learnerAt(0, { count: 1 }), seed, 4);
      for (const t of Object.values(m.tasks))
        if (t.obstacle === 'flash') expect(t.difficulty).toBeGreaterThanOrEqual(3);
    }
    const seen = new Set();
    for (let seed = 0; seed < 40; seed++)
      for (const k of nodeKinds(gen(catalog, learnerAt(0, { count: 4 }), seed, 4))) seen.add(k);
    expect(seen.has('flash')).toBe(true);
  });

  it('mixes the automats of a round instead of repeating one', () => {
    const catalog = createCatalog({
      obstacles: machines,
      playthings,
      taskTypes: [make('a', 'count', ['door']), make('b', 'count', ['flash'])],
    });
    for (let seed = 0; seed < 60; seed++) {
      const kinds = nodeKinds(gen(catalog, learnerAt(20, { count: 3 }), seed, 6));
      if (kinds.length < 2) continue;
      const counts = Object.values(kinds.reduce((c, k) => ({ ...c, [k]: (c[k] ?? 0) + 1 }), {}));
      expect(Math.max(...counts) - Math.min(...counts.concat(counts.length < 2 ? [0] : []))).toBeLessThanOrEqual(1);
    }
  });

  it('hands the chosen automat to the task type', () => {
    const catalog = createCatalog({
      obstacles: machines,
      playthings,
      taskTypes: [make('a', 'count', ['door', 'flash'])],
    });
    const m = gen(catalog, learnerAt(0), 1, 4);
    for (const t of Object.values(m.tasks)) expect(t.params.obstacle).toBe(t.obstacle);
  });

  it('rejects a level limit for an automat the task type does not use', () => {
    const catalog = createCatalog({
      obstacles: machines,
      playthings,
      taskTypes: [make('a', 'count', ['door'], { flash: 2 }), make('b', 'count', ['flash', 'funnels'])],
    });
    expect(checkCatalog(catalog, skills)).toContain('task type a: fromLevel names flash, which it is not played on');
  });

  it('in the real game a round mixes the ball automat, the flash window, the two-funnel, the sorting and the balance automat, the locker wall, the question gate, the knocking, the egg and the jar automat and the parcel train', () => {
    // The two funnels come with friends of five (the whole is always 5) before splitting any number is open.
    const fives = learnerAt(20, { sort: 2, 'one-to-one': 2, count: 3, complete: 2 });
    for (let seed = 0; seed < 40; seed++) {
      const m = gen(content.catalog, fives, seed, 4);
      for (const t of Object.values(m.tasks)) if (t.obstacle === 'funnels') expect(t.type).toBe('funnel-five');
    }
    // A child who has played every skill: the rounds bring every automat.
    const all = learnerAt(20);
    for (const st of Object.values(all.skills)) Object.assign(st, { level: 2, attempts: 5 });
    all.stamina.size = 4;
    const seen = new Set();
    for (let seed = 0; seed < 80; seed++) for (const k of nodeKinds(gen(content.catalog, all, seed, 6))) seen.add(k);
    expect([...seen]).toEqual(
      expect.arrayContaining([
        'door',
        'eggs',
        'gate',
        'flash',
        'funnels',
        'jars',
        'knock',
        'lockers',
        'scale',
        'sorter',
        'train',
      ]),
    );
  });
});
