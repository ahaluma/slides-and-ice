import { describe, it, expect } from 'vitest';
import { STAGE_MAP, stageFor, stageTasks, stageResult } from '../src/core/stages.js';
import { STEPS } from '../src/stages/src/practice/plan.js';
import { STEPS as BUTTONS } from '../src/stages/src/buttons/plan.js';
import { STEPS as BUS } from '../src/stages/src/bus/plan.js';
import { STEPS as MACHINE } from '../src/stages/src/machine/plan.js';
import { STEPS as TOYROOM } from '../src/stages/src/toyroom/plan.js';
import { STEPS as BEADS } from '../src/stages/src/beads/plan.js';
import { STEPS as WORKBENCH } from '../src/stages/src/workbench/plan.js';
import { STEPS as BLOCKS } from '../src/stages/src/blocks/plan.js';
import skills from '../src/data/skills.json';
import { createRng } from '../src/core/random.js';

const ids = (steps) => new Set(steps.map((s) => s.id));
const STAGE_STEPS = {
  cookies: ids(STEPS),
  buttons: ids(BUTTONS),
  bus: ids(BUS),
  machine: ids(MACHINE),
  toyroom: ids(TOYROOM),
  beads: ids(BEADS),
  workbench: ids(WORKBENCH),
  blocks: ids(BLOCKS),
};
const cookieEntries = () => Object.entries(STAGE_MAP).filter(([, e]) => e.stage === 'cookies');
const item = (difficulty, extra = {}) => ({
  skill: 'x',
  difficulty,
  level: difficulty,
  eased: false,
  review: false,
  trap: null,
  ...extra,
});

describe('stages at the question gate', () => {
  it('every entry names a skill of the game, a level for each of its levels, and steps the stage has', () => {
    for (const [skill, entry] of Object.entries(STAGE_MAP)) {
      expect(skills[skill], skill).toBeTruthy();
      expect(entry.levels, skill).toHaveLength(skills[skill].maxLevel);
      expect(STAGE_STEPS[entry.stage], skill).toBeTruthy();
      for (const level of entry.levels) {
        for (const step of level.steps) expect(STAGE_STEPS[entry.stage].has(step), `${skill}: ${step}`).toBe(true);
        if (entry.stage !== 'cookies') expect([0, 1, 2], skill).toContain(level.at);
      }
    }
  });

  it('the tray holds what each question needs: up to ten cookies, five for the fives, ten for the tens, three to compare', () => {
    const rng = createRng(7);
    for (const [skill, entry] of cookieEntries()) {
      for (let level = 1; level <= entry.levels.length; level++) {
        for (let n = 0; n < 30; n++) {
          for (const t of stageTasks(
            skill,
            Array.from({ length: 6 }, () => item(level)),
            () => rng.next(),
          )) {
            expect(t.cookies, `${skill} ${level}`).toBeGreaterThanOrEqual(2);
            expect(t.cookies, `${skill} ${level}`).toBeLessThanOrEqual(10);
            if (t.step.endsWith('5')) expect(t.cookies).toBeGreaterThanOrEqual(5);
            if (t.step.endsWith('10')) expect(t.cookies).toBe(10);
            if (t.step === 'compare' || t.step === 'same') expect(t.cookies).toBeGreaterThanOrEqual(3);
            if (t.step === 'match') expect(t.cookies).toBe(2 * t.red);
          }
        }
      }
    }
  });

  it('one question per planned item, the steps in turn, first aid one level lower, never below the first', () => {
    const tasks = stageTasks(
      'five-friends',
      [item(2), item(2), item(2, { eased: true }), item(1, { eased: true })],
      () => 0,
    );
    expect(tasks.map((t) => t.step)).toEqual(['fill5', 'hidden5', 'fill5', 'hidden5']);
    expect(tasks.map((t) => t.level)).toEqual([2, 2, 1, 1]);
    expect(stageTasks('complete', [item(4)], () => 0)[0].step).toBe('fill10');
    expect(stageTasks('count', [item(9)], () => 0.99)[0].cookies).toBe(10);
  });

  it('a question with two answers can be guessed one time in two, a number card one time in six or less', () => {
    const [same, compare] = stageTasks('compare-sets', [item(1), item(1)], () => 0);
    expect(same.guess).toBe(0.5);
    expect(compare.guess).toBe(0.5);
    const [count] = stageTasks('count', [item(4)], () => 0.99);
    expect(count.guess).toBe(1 / 10);
  });

  it('an answer counts like a sheet: clean when it fits, not solved when the stage had to show it', () => {
    const [task] = stageTasks('count', [item(2)], () => 0);
    expect(stageResult('count', { fits: true, task, ms: 4200 })).toMatchObject({
      skill: 'count',
      taskType: 'station.cookies.count',
      difficulty: 2,
      solved: true,
      mistakes: 0,
      maxHelp: 0,
      obstacle: 'station',
      seconds: 4,
    });
    expect(stageResult('count', { fits: false, task, ms: 900 })).toMatchObject({ solved: false, mistakes: 1 });
    // The answer time runs from the moment the child could answer, not from the start of the question.
    expect(stageResult('count', { fits: true, hinted: true, task, ms: 9000, answerMs: 1200 })).toMatchObject({
      ms: 1200,
      seconds: 9,
      mistakes: 1,
    });
  });

  it('a stage is used only where it speaks the language; else the gate shows sheets', () => {
    expect(stageFor('count', 'de')).toBe('cookies');
    expect(stageFor('count', 'en')).toBe('cookies');
    // Since the question gate the stages speak Nepali too (src/stages/src/*/lines/ne.js).
    expect(stageFor('count', 'ne')).toBe('cookies');
    expect(stageFor('pattern', 'ne')).toBe('beads');
    expect(stageFor('double', 'de')).toBe(null);
    expect(stageFor('count', 'fr')).toBe(null);
  });

  it('the other stages get each question at their own level, from the game level', () => {
    const tasks = stageTasks('position', [item(1), item(1), item(2), item(2), item(3, { eased: true })], () => 0);
    expect(tasks.map((t) => [t.step, t.at])).toEqual([
      ['where', 0],
      ['side', 0],
      ['side', 1],
      ['where', 1],
      ['front', 1],
    ]);
    expect(stageTasks('count-back', [item(1)], () => 0)[0]).toMatchObject({ step: 'path', at: 2 });
    for (const [skill] of Object.entries(STAGE_MAP).filter(([, e]) => e.stage !== 'cookies')) {
      for (const t of stageTasks(skill, [item(1), item(2), item(3)], () => 0)) {
        expect(t.guess, skill).toBeGreaterThan(0);
        expect(t.guess, skill).toBeLessThanOrEqual(0.5);
      }
    }
  });
});
