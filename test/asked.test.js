import { describe, it, expect } from 'vitest';
import { ASKED_KEEP, noteAsked, askedKeys, freshness, taskKey } from '../src/core/asked.js';
import { solvableTask } from '../src/core/witness.js';
import { generateMission, latelyPlayed, LATELY } from '../src/core/generator.js';
import { createLearner, migrateLearner, recordTask } from '../src/core/learner.js';
import { makeSheet, sheetKey } from '../src/sheets/session.js';
import { createRng } from '../src/core/random.js';
import { content } from '../src/content.js';
import { createCatalog } from '../src/core/catalog.js';
import { matchAmount } from '../src/tasks/amounts/logic.js';
import { patternRow } from '../src/tasks/pattern-row/logic.js';
import obstacles from '../src/data/obstacles.json';
import playthings from '../src/data/playthings.json';
import template from '../src/data/missions/piko-lost.json';
import skills from '../src/data/skills.json';
import meadow from '../src/data/regions/meadow.json';
import forest from '../src/data/regions/forest.json';

const region = meadow;

describe('questions asked lately', () => {
  it('keeps the last ASKED_KEEP keys of a group, a key asked again moves to the end', () => {
    const l = createLearner(skills);
    for (let i = 0; i < ASKED_KEEP + 2; i++) noteAsked(l, 'door', `k${i}`);
    expect(askedKeys(l, 'door')).toHaveLength(ASKED_KEEP);
    expect(askedKeys(l, 'door')[0]).toBe('k2');
    noteAsked(l, 'door', 'k3');
    expect(askedKeys(l, 'door').at(-1)).toBe('k3');
    expect(askedKeys(l, 'door').filter((k) => k === 'k3')).toHaveLength(1);
  });

  it('a key not asked is freshest, then the one asked longest ago', () => {
    const recent = ['a', 'b', 'c'];
    expect(freshness(recent, 'x')).toBe(Infinity);
    expect(freshness(recent, 'a')).toBeGreaterThan(freshness(recent, 'b'));
    expect(freshness(recent, 'b')).toBeGreaterThan(freshness(recent, 'c'));
  });

  it('a stored learner with a broken list starts the list anew', () => {
    const l = migrateLearner({ ...createLearner(skills), asked: { door: 'x', train: ['a', 3] } }, skills);
    expect(l.asked).toEqual({ train: ['a'] });
    expect(migrateLearner({ ...createLearner(skills), asked: null }, skills).asked).toEqual({});
  });

  it('a level with few questions is dealt like a deck: all of them before one comes back', () => {
    // The ball door at level 1 knows three amounts.
    const rng = createRng(5);
    const l = createLearner(skills);
    const keys = [];
    for (let i = 0; i < 30; i++) {
      const recent = askedKeys(l, matchAmount.id);
      const made = solvableTask('door', matchAmount, { difficulty: 1, rng, region, obstacle: 'door' }, { recent });
      noteAsked(l, matchAmount.id, made.key);
      keys.push(made.key);
    }
    const variants = new Set(keys).size;
    expect(variants).toBe(3);
    for (let i = variants; i <= keys.length; i++) expect(new Set(keys.slice(i - variants, i)).size).toBe(variants);
  });

  it('without questions asked lately a task is made as before', () => {
    const a = solvableTask('door', matchAmount, { difficulty: 2, rng: createRng(9), region, obstacle: 'door' });
    const b = solvableTask(
      'door',
      matchAmount,
      { difficulty: 2, rng: createRng(9), region, obstacle: 'door' },
      { recent: [] },
    );
    expect(b).toEqual(a);
    expect(a.key).toBe(taskKey(matchAmount, a.params));
  });
});

describe('rounds one after the other', () => {
  const catalog = createCatalog({ obstacles, playthings, taskTypes: [matchAmount, patternRow] });
  const regions = { meadow, forest };

  it('a task type at the same level never asks the question of its last time again', () => {
    const l = createLearner(skills);
    l.missionsCompleted = 5;
    l.stamina.size = 4;
    const last = new Map();
    let compared = 0;
    for (let r = 0; r < 25; r++) {
      const m = generateMission({ template, regions, learner: l, catalog, skills, seed: 100 + r, age: 6 });
      for (const t of Object.values(m.tasks)) {
        const was = last.get(`${t.type}|${t.difficulty}`);
        if (was) {
          compared++;
          expect(t.key).not.toBe(was);
        }
        last.set(`${t.type}|${t.difficulty}`, t.key);
        // Solved, but not clean: the levels stay, so the same levels come again.
        recordTask(l, skills, {
          skill: t.skill,
          taskType: t.type,
          difficulty: t.difficulty,
          solved: true,
          mistakes: 1,
          obstacle: t.obstacle,
          key: t.key,
        });
      }
    }
    expect(compared).toBeGreaterThan(20);
  });

  it('counts the automats and task types of the last tasks on the way', () => {
    const history = [
      ...Array.from({ length: 5 }, () => ({ obstacle: 'door', taskType: 'match-amount', skill: 'count' })),
      { obstacle: 'station', taskType: 'station.x', skill: 'count' },
      { obstacle: 'door', taskType: 'transform', skill: 'transform' },
      ...Array.from({ length: LATELY }, () => ({ obstacle: 'train', taskType: 'ordinal-wagon', skill: 'ordinal' })),
    ];
    const { kinds, types } = latelyPlayed(history);
    expect(kinds.get('train')).toBe(LATELY);
    expect(kinds.has('door')).toBe(false);
    expect(types.get('ordinal-wagon')).toBe(LATELY);
    expect(latelyPlayed(history.slice(0, 7)).kinds.get('door')).toBe(5);
  });

  it('an automat the last rounds showed often gives way to one as good, the skills stay about the same', () => {
    // A child with the whole catalog, every skill at level 2: 60 rounds without and with a history
    // full of the automat that came most often.
    const run = (history) => {
      const kinds = new Map();
      const skillsAsked = new Map();
      for (let seed = 0; seed < 60; seed++) {
        const l = createLearner(skills);
        l.missionsCompleted = 5;
        l.stamina.size = 5;
        for (const id of Object.keys(skills)) l.skills[id].level = 2;
        l.history = history;
        const m = generateMission({ template, regions, learner: l, catalog: content.catalog, skills, seed, age: 6 });
        for (const t of Object.values(m.tasks)) {
          kinds.set(t.obstacle, (kinds.get(t.obstacle) ?? 0) + 1);
          skillsAsked.set(t.skill, (skillsAsked.get(t.skill) ?? 0) + 1);
        }
      }
      return { kinds, skillsAsked };
    };
    const plain = run([]);
    // The automats that come in some rounds and not in others: there is a choice to make.
    const chosen = [...plain.kinds].filter(([, n]) => n >= 5 && n <= 50).map(([k]) => k);
    expect(chosen.length).toBeGreaterThan(2);
    let fewer = 0;
    for (const kind of chosen) {
      const after = run(Array.from({ length: LATELY }, () => ({ obstacle: kind, taskType: 'x', skill: 'x' })));
      expect(after.kinds.get(kind) ?? 0).toBeLessThanOrEqual(plain.kinds.get(kind));
      if ((after.kinds.get(kind) ?? 0) < plain.kinds.get(kind)) fewer++;
      // The skills stay about the same: only the variety within the round may move a few.
      const total = [...plain.skillsAsked.values()].reduce((x, y) => x + y, 0);
      const moved = [...new Set([...plain.skillsAsked.keys(), ...after.skillsAsked.keys()])].reduce(
        (sum, sk) => sum + Math.abs((after.skillsAsked.get(sk) ?? 0) - (plain.skillsAsked.get(sk) ?? 0)),
        0,
      );
      expect(moved).toBeLessThan(total * 0.05);
    }
    // Many automats are the only one of their skill and stay; where a skill has several, the others come.
    expect(fewer).toBeGreaterThanOrEqual(3);
  });
});

describe('sheets of the question gate and the stations', () => {
  it('the next visits do not ask the sheet of the last visit again', () => {
    const l = createLearner(skills);
    const item = { skill: 'sort', difficulty: 1, scene: 'sort.toys' };
    const rng = createRng(3);
    let before = null;
    for (let i = 0; i < 12; i++) {
      // A new visit each time: its own `seen`, the learner's questions asked lately.
      const made = makeSheet(item, rng, { seen: new Set(), learner: l });
      const key = sheetKey(item, made);
      expect(key).not.toBe(before);
      before = key;
    }
    expect(askedKeys(l, 'sheet:sort').length).toBeGreaterThan(1);
  });
});
