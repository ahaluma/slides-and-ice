import { describe, it, expect } from 'vitest';
import { createCatalog, checkCatalog } from '../src/core/catalog.js';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';

describe('the catalog of building blocks', () => {
  const { catalog, skills, regions } = content;

  it('is complete: every task trains known skills, every obstacle has a task and a known reward', () => {
    expect(checkCatalog(catalog, skills)).toEqual([]);
  });

  it('no obstacle names an age: the age sets only the size of a round', () => {
    const aged = createCatalog({
      obstacles: { ...catalog.obstacles, funnels: { ...catalog.obstacles.funnels, fromAge: 5 } },
      taskTypes: catalog.taskTypes(),
      playthings: catalog.playthings,
    });
    expect(checkCatalog(aged, skills)).toContain('obstacle funnels: no fromAge; the age sets only the size of a round');
  });

  it('the game has the automatic door, the flash window, the two-funnel automat, the sorting automat, the balance automat, the locker wall, the change automat, the egg automat, the jar automat, the question gate, the knocking and plug automats, the parcel train, the lift, the plank bridge, the seesaw bridge, the slope bridge, the stone bridge, the building-plan bridge, the ball bridge, the stairs bridge, the board bridge, the pier bridge and the butterfly bridge', () => {
    expect(Object.keys(catalog.obstacles).sort()).toEqual([
      'balls',
      'board',
      'change',
      'door',
      'eggs',
      'flash',
      'funnels',
      'gate',
      'jars',
      'knock',
      'lift',
      'lockers',
      'pier',
      'plan',
      'planks',
      'plugs',
      'scale',
      'seesaw',
      'slope',
      'sorter',
      'stairs',
      'stones',
      'train',
      'wings',
    ]);
    for (const kind of ['gate', 'knock'])
      expect(catalog.obstacles[kind]).toMatchObject({ at: 'node', checks: 'button', reward: 'slide' });
    for (const kind of ['plugs', 'train', 'lift', 'eggs', 'jars'])
      expect(catalog.obstacles[kind]).toMatchObject({ at: 'node', checks: 'piece', reward: 'slide' });
    expect(catalog.obstacles.change).toMatchObject({ at: 'node', checks: 'button', reward: 'slide' });
    expect(catalog.obstacles.lockers).toMatchObject({ at: 'node', checks: 'piece', reward: 'slide', sound: true });
    expect(catalog.obstacles.scale).toMatchObject({ at: 'node', checks: 'piece', reward: 'slide' });
    expect(catalog.obstacles.sorter).toMatchObject({ at: 'node', checks: 'piece', reward: 'slide' });
    expect(catalog.obstacles.funnels).toMatchObject({ at: 'node', checks: 'button', reward: 'slide' });
    expect(catalog.obstacles.flash).toMatchObject({ at: 'node', checks: 'piece', reward: 'slide' });
    expect(catalog.obstacles.door).toMatchObject({ at: 'node', checks: 'button', reward: 'slide' });
    expect(catalog.obstacles.planks).toMatchObject({ at: 'bridge', checks: 'piece', reward: 'slide' });
    expect(catalog.obstacles.seesaw).toMatchObject({ at: 'bridge', checks: 'live', reward: 'slide' });
    expect(catalog.obstacles.stones).toMatchObject({ at: 'bridge', checks: 'piece', reward: 'slide' });
    expect(catalog.obstacles.plan).toMatchObject({ at: 'bridge', checks: 'piece', reward: 'slide' });
    expect(catalog.obstacles.balls).toMatchObject({ at: 'bridge', checks: 'piece', reward: 'slide' });
    expect(catalog.obstacles.stairs).toMatchObject({ at: 'bridge', checks: 'piece', reward: 'slide' });
    expect(catalog.obstacles.board).toMatchObject({ at: 'bridge', checks: 'piece', reward: 'slide' });
    expect(catalog.obstacles.pier).toMatchObject({ at: 'bridge', checks: 'piece', reward: 'slide' });
  });

  it('amounts are asked in the nodes, comparing amounts also there; rows, comparing and more-or-less on the bridges', () => {
    const at = (where) =>
      Object.keys(skills)
        .filter((s) => catalog.taskTypesFor(s, where).length)
        .sort();
    // The stations' own skills come at the question gate, in a node.
    const own = [
      'capacity',
      'clock',
      'difference',
      'estimate',
      'first-then',
      'money',
      'pattern-copy',
      'pattern-transfer',
      'solids',
      'weight',
    ];
    expect(at('node')).toEqual(
      [
        ...own,
        'compare-sets',
        'complete',
        'conserve',
        'count',
        'count-back',
        'double',
        'five-frame',
        'five-friends',
        'match-sets',
        'numeral-set',
        'numerals',
        'one-more',
        'one-to-one',
        'ordinal',
        'pattern-error',
        'share',
        'sort',
        'split',
        'subitize',
        'take-away',
        'ten-friends',
      ].sort(),
    );
    expect(at('bridge')).toEqual([
      'chance',
      'compare-sets',
      'difference',
      'length',
      'number-sequence',
      'one-more',
      'order-size',
      'pattern',
      'position',
      'shapes',
      'split',
      'symmetry',
    ]);
  });

  it('a task whose obstacle is not built yet is known but never chosen', () => {
    const later = { id: 'later', skills: ['shapes'], obstacles: ['tower'], generate: () => ({}) };
    const small = createCatalog({ obstacles: catalog.obstacles, taskTypes: [later] });
    expect(small.taskType('later').obstacles).toEqual(['tower']);
    expect(small.taskTypesFor('shapes')).toEqual([]);
    expect(small.obstaclesFor(later)).toEqual([]);
    expect(() => catalog.taskType('nothing')).toThrow();
  });

  it('every task type makes a task on each of its levels, the same for the same seed', () => {
    for (const type of catalog.taskTypes())
      for (let level = 1; level <= skills[type.skills[0]].maxLevel; level++) {
        const make = () => type.generate({ difficulty: level, rng: createRng(4), region: regions.forest, age: 5 });
        expect(make(), `${type.id} ${level}`).toEqual(make());
        expect(JSON.parse(JSON.stringify(make()))).toEqual(make());
      }
  });

  it('finds mistakes in a catalog', () => {
    const broken = createCatalog({
      obstacles: { door: { at: 'node', checks: 'button', reward: 'swing' }, moat: { at: 'sea', checks: 'never' } },
      playthings: {},
      taskTypes: [
        { id: 'a', skills: ['flying'], obstacles: ['door'], generate() {} },
        { id: 'a', skills: [], obstacles: [] },
      ],
    });
    const problems = checkCatalog(broken, skills).join('\n');
    for (const part of [
      'registered twice',
      'unknown skill flying',
      'trains no skill',
      'names no obstacle',
      'cannot generate',
      'at must be',
      'unknown checks',
      'unknown reward swing',
      'moat has no task',
    ])
      expect(problems).toContain(part);
  });
});
