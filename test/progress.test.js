import { describe, it, expect } from 'vitest';
import { skillProgress, aloneShare, routeChoices } from '../src/core/progress.js';
import { createLearner, recordTask } from '../src/core/learner.js';
import skills from '../src/data/skills.json';

describe('learning progress per skill', () => {
  it('lists the tasks of one skill, oldest first, with level and outcome', () => {
    const h = [
      { skill: 'count', difficulty: 1, solved: true, maxHelp: 0, mistakes: 0, at: 1 },
      { skill: 'pattern', difficulty: 1, solved: true, maxHelp: 0, mistakes: 0, at: 2 },
      { skill: 'count', difficulty: 2, solved: true, maxHelp: 1, mistakes: 1, at: 3 },
      { skill: 'count', difficulty: 2, solved: true, maxHelp: 3, mistakes: 2, at: 4 },
      { skill: 'count', difficulty: 2, solved: false, maxHelp: 4, mistakes: 3, at: 5 },
    ];
    const p = skillProgress(h, 'count');
    expect(p.map((x) => x.outcome)).toEqual(['alone', 'hint', 'help', 'left']);
    expect(p.map((x) => x.level)).toEqual([1, 2, 2, 2]);
    expect(skillProgress(h, 'count', 2).map((x) => x.at)).toEqual([4, 5]);
    expect(aloneShare(p)).toBe(0.25);
    expect(aloneShare([])).toBeNull();
  });

  it('the learner keeps enough history for the chart', () => {
    const l = createLearner(skills);
    for (let i = 0; i < 250; i++)
      recordTask(l, skills, {
        skill: 'count',
        taskType: 'match-amount',
        difficulty: 1,
        solved: true,
        mistakes: 0,
        maxHelp: 0,
      });
    expect(skillProgress(l.history, 'count', 1000).length).toBe(250);
  });
});

describe('the way taken at a choice', () => {
  it('counts the short ways and the detours of the last choices', () => {
    const l = createLearner(skills);
    const at = new Date(2026, 0, 10);
    for (const route of ['short', 'detour', 'detour', null, 'short', 'detour'])
      recordTask(l, skills, { skill: 'count', solved: true, ...(route ? { route } : {}) }, at);
    expect(routeChoices(l.history)).toEqual({ short: 2, detour: 3 });
    expect(routeChoices(l.history, 2)).toEqual({ short: 1, detour: 1 });
    expect(routeChoices([])).toEqual({ short: 0, detour: 0 });
  });
});
