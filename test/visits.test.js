import { describe, it, expect } from 'vitest';
import { STAGE_MAP, stageTasks } from '../src/core/stages.js';
import { createLearner } from '../src/core/learner.js';
import { createRng } from '../src/core/random.js';
import { makeSheet, sheetKey, withViews } from '../src/sheets/session.js';
import { TYPES } from '../src/sheets/types/index.js';
import { freshTask, taskKey } from '../src/stages/src/practice/plan.js';
import * as buttons from '../src/stages/src/buttons/plan.js';
import * as bus from '../src/stages/src/bus/plan.js';
import * as machine from '../src/stages/src/machine/plan.js';
import * as toyroom from '../src/stages/src/toyroom/plan.js';
import * as beads from '../src/stages/src/beads/plan.js';
import * as workbench from '../src/stages/src/workbench/plan.js';
import * as blocks from '../src/stages/src/blocks/plan.js';
import skills from '../src/data/skills.json';

// A visit to the question gate (docs/stages.md) never asks the same question twice: checked here with up to five
// questions in one visit, more than the question gate ever asks.
const VISIT = 5;
const PLANS = { buttons, bus, machine, toyroom, beads, workbench, blocks };
const SEEDS = 150;
const item = (difficulty, extra = {}) => ({
  skill: 'x',
  difficulty,
  level: difficulty,
  eased: false,
  review: false,
  trap: null,
  ...extra,
});
// Visits at a level: the child's level, and first aid (two eased first).
const visits = (level) => [
  Array.from({ length: VISIT }, () => item(level)),
  Array.from({ length: VISIT }, (_, i) => item(level, { eased: i < 2 })),
];

// What the child sees of a cookie question (the cookies left on the tray aside).
const cookieKey = (t) => {
  if (t.step === 'match') return `${t.step}:${t.red}`;
  if (t.part !== undefined) return `${t.step}:${t.part}`;
  if (t.step === 'count' || t.step === 'left' || t.step === 'share') return `${t.step}:${t.cookies}`;
  if (t.step === 'add' || t.step === 'take') return `${t.step}:${t.red}`;
  return `${t.step}:${t.red}|${t.blue}|${t.more ?? ''}`;
};

describe('a visit to the question gate: no question twice', () => {
  it('the cookie tray never asks a question twice in a visit, at any level', () => {
    for (const [skill, entry] of Object.entries(STAGE_MAP).filter(([, e]) => e.stage === 'cookies')) {
      for (let level = 1; level <= entry.levels.length; level++) {
        for (const visit of visits(level)) {
          for (let seed = 0; seed < SEEDS; seed++) {
            const rng = createRng(seed);
            const tasks = stageTasks(skill, visit, () => rng.next());
            expect(tasks).toHaveLength(5);
            const keys = tasks.map(cookieKey);
            expect(new Set(keys).size, `${skill} ${level}: ${keys}`).toBe(5);
            for (const t of tasks) {
              if (t.red !== undefined && t.blue !== undefined)
                expect(t.red + t.blue, skill).toBeLessThanOrEqual(t.cookies);
              if (t.step === 'compare') expect(t.red).not.toBe(t.blue);
              if (t.step === 'add') expect(t.red).toBeLessThan(t.cookies);
              if (t.step === 'take') expect(t.red).toBeGreaterThanOrEqual(2);
              if (t.step.startsWith('hidden')) expect(t.part).toBeGreaterThanOrEqual(1);
              expect(t.cookies).toBeLessThanOrEqual(10);
            }
          }
        }
      }
    }
  });

  it('the other stages never ask a question twice in a visit, at any level', () => {
    for (const [skill, entry] of Object.entries(STAGE_MAP).filter(([, e]) => e.stage !== 'cookies')) {
      const plan = PLANS[entry.stage];
      for (let level = 1; level <= entry.levels.length; level++) {
        for (const visit of visits(level)) {
          for (let seed = 0; seed < SEEDS; seed++) {
            const rng = createRng(seed);
            const random = () => rng.next();
            // As the stage's frame does it (practice/kit.js, kit.fresh): one `seen` per visit.
            const seen = new Set();
            const keys = stageTasks(skill, visit, random).map((t) => {
              const made = freshTask(seen, t.step, { [t.step]: { fits: 0, misses: 0, level: t.at } }, (s) =>
                plan[`${t.step}Task`](s, random),
              );
              return taskKey(t.step, made);
            });
            expect(new Set(keys).size, `${skill} ${level}`).toBe(5);
          }
        }
      }
    }
  });

  it('the sheets never ask a sheet twice in a visit, at any level', () => {
    const l = createLearner(skills);
    for (const type of Object.values(TYPES)) {
      for (let level = 1; level <= type.maxLevel; level++) {
        for (const visit of visits(level)) {
          for (let seed = 0; seed < 40; seed++) {
            const rng = createRng(seed);
            const planned = visit.map((i) => ({ ...i, skill: type.skill }));
            const seen = new Set();
            const keys = withViews(planned, l, rng).map((i) => sheetKey(i, makeSheet(i, rng, { seen })));
            expect(new Set(keys).size, `${type.skill} ${level}`).toBe(5);
          }
        }
      }
    }
  });
});
