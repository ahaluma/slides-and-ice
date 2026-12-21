import { describe, it, expect } from 'vitest';
import { beginRound, endRound, roundSize, maxSize, hadTrouble, playing } from '../src/core/stamina.js';
import { createLearner, migrateLearner, recordTask } from '../src/core/learner.js';
import { HELP } from '../src/core/help.js';
import template from '../src/data/missions/piko-lost.json';
import skills from '../src/data/skills.json';

const T0 = new Date(2026, 0, 10, 9).getTime();
/** Plays one round: each task is { trouble, role, seconds }. Returns how the size changed. */
const play = (learner, tasks, age = 6) => {
  beginRound(learner, template, age, T0 + learner.missionsCompleted * 3600e3);
  const start = learner.stamina.round.since;
  tasks.forEach((t, i) => {
    const trouble = t.trouble ?? false;
    recordTask(
      learner,
      skills,
      {
        skill: 'sort',
        solved: true,
        mistakes: trouble ? 2 : 0,
        maxHelp: HELP.NONE,
        role: t.role ?? 'village',
        seconds: t.seconds ?? 30,
      },
      new Date(start + (i + 1) * 60e3),
    );
  });
  learner.missionsCompleted += 1;
  return endRound(learner, template, age);
};

describe('round size, measured in play', () => {
  it('trouble all the way through is hard: two such rounds shrink it, and none may grow it', () => {
    const l = createLearner(skills);
    l.stamina.size = 4;
    // As much trouble in the first half as in the second: not tired, but hard.
    const even = [{ trouble: true }, {}, { trouble: true }, {}];
    expect(play(l, even)).toBe('stay');
    expect(l.stamina.log).toEqual(['hard']);
    // A good round after a hard one does not grow it.
    expect(play(l, [{}, {}, {}, {}])).toBe('stay');
    expect(play(l, even)).toBe('shrink');
    expect(l.stamina.size).toBe(3);
    // One task in trouble of four is no hard round.
    const m = createLearner(skills);
    m.stamina.size = 4;
    play(m, [{ trouble: true }, {}, {}, {}]);
    expect(m.stamina.log).toEqual(['ok']);
  });

  it('every child starts with two tasks; the age only sets the upper limit', () => {
    for (const age of [4, 5, 6]) expect(roundSize(template, createLearner(skills), age)).toBe(2);
    expect([4, 5, 6].map((age) => maxSize(template, age))).toEqual([5, 6, 7]);
    expect(maxSize(template, undefined)).toBe(7);
  });

  it('grows by one after a round without trouble, up to the age limit', () => {
    const l = createLearner(skills);
    expect(play(l, [{}, {}], 4)).toBe('grow');
    expect(l.stamina.size).toBe(3);
    for (let i = 0; i < 5; i++) play(l, Array(l.stamina.size).fill({}), 4);
    expect(l.stamina.size).toBe(5); // four-year-olds: at most 5
    const six = createLearner(skills);
    for (let i = 0; i < 9; i++) play(six, Array(six.stamina.size).fill({}));
    expect(six.stamina.size).toBe(7);
  });

  it('grows from the size the round really had: the first rounds of one village do not count up', () => {
    const l = createLearner(skills);
    for (let i = 0; i < 3; i++) {
      beginRound(l, template, 6, T0 + i * 3600e3);
      playing(l, 1); // a first round: one village, whatever the size says
      recordTask(
        l,
        skills,
        { skill: 'sort', solved: true, mistakes: 0, maxHelp: 0, seconds: 30 },
        new Date(T0 + i * 3600e3 + 60e3),
      );
      endRound(l, template, 6);
    }
    expect(l.stamina.size).toBe(2);
  });

  it('stays when there was trouble, but not more at the end than at the start', () => {
    const l = createLearner(skills);
    l.stamina.size = 3;
    expect(play(l, [{ trouble: true }, {}, {}])).toBe('stay');
    expect(l.stamina.size).toBe(3);
  });

  it('one tired round is not enough: it shrinks when two of the last three rounds were tired', () => {
    const l = createLearner(skills);
    l.stamina.size = 3;
    expect(play(l, [{}, {}, { trouble: true }])).toBe('stay');
    expect(l.stamina.size).toBe(3);
    expect(play(l, [{ trouble: true }, {}, {}])).toBe('stay'); // ok, not tired
    expect(play(l, [{}, {}, { trouble: true }])).toBe('shrink');
    expect(l.stamina.size).toBe(2);
    expect(l.stamina.log).toEqual([]);
  });

  it('a tired round three rounds back is forgotten', () => {
    const l = createLearner(skills);
    l.stamina.size = 3;
    play(l, [{}, {}, { trouble: true }]);
    play(l, [{ trouble: true }, {}, {}]);
    play(l, [{ trouble: true }, {}, {}]);
    expect(play(l, [{}, {}, { trouble: true }])).toBe('stay');
    expect(l.stamina.size).toBe(3);
  });

  it('a good round grows only when none of the last rounds was tired', () => {
    const l = createLearner(skills);
    l.stamina.size = 3;
    play(l, [{}, {}, { trouble: true }]);
    expect(play(l, [{}, {}, {}])).toBe('stay');
    expect(l.stamina.size).toBe(3);
  });

  it('a round that took more than twice as long per task in its second half is tired', () => {
    const l = createLearner(skills);
    l.stamina.size = 4;
    play(l, [{ seconds: 20 }, { seconds: 30 }, { seconds: 40 }, { seconds: 70 }]);
    expect(play(l, [{ seconds: 20 }, { seconds: 30 }, { seconds: 40 }, { seconds: 70 }])).toBe('shrink');
    l.stamina.size = 4;
    expect(play(l, [{ seconds: 20 }, { seconds: 30 }, { seconds: 40 }, { seconds: 50 }])).toBe('grow');
  });

  it('time is measured against the usual time on that kind of obstacle, not in plain seconds', () => {
    const l = createLearner(skills);
    const task = (obstacle, seconds, at) =>
      recordTask(l, skills, { skill: 'sort', solved: true, mistakes: 0, maxHelp: 0, seconds, obstacle }, new Date(at));
    // Earlier days: the ball bridge takes this child about 90 seconds, the locker wall about 20.
    for (let i = 0; i < 4; i++) {
      task('balls', 90, T0 - 86400e3 + i * 60e3);
      task('lockers', 20, T0 - 86400e3 + i * 60e3 + 30e3);
    }
    const round = (first, last, n) => {
      l.stamina = { size: 2, round: null, log: [] };
      beginRound(l, template, 6, T0 + n * 3600e3);
      task(first[0], first[1], T0 + n * 3600e3 + 60e3);
      task(last[0], last[1], T0 + n * 3600e3 + 120e3);
      const change = endRound(l, template, 6);
      return [change, l.stamina.log];
    };
    // A short obstacle first and a long one last: more than four times the seconds, yet as usual.
    expect(round(['lockers', 20], ['balls', 95], 1)[0]).toBe('grow');
    // The long one took more than twice as long as it usually does: tired.
    expect(round(['lockers', 20], ['balls', 200], 2)[1]).toEqual(['tired']);
    // A kind without a usual time yet is left out, whatever it took.
    expect(round(['lockers', 20], ['sorter', 300], 3)[0]).toBe('grow');
    expect(round(['sorter', 5], ['lockers', 22], 4)[1]).not.toContain('tired');
  });

  it('the first tasks on a new kind of obstacle are neither trouble nor time', () => {
    expect(hadTrouble({ role: 'village', solved: false, maxHelp: HELP.AVOID, learning: true })).toBe(false);
    const l = createLearner(skills);
    l.stamina.size = 2;
    beginRound(l, template, 6, T0);
    recordTask(
      l,
      skills,
      { skill: 'sort', solved: true, mistakes: 0, maxHelp: 0, seconds: 20, obstacle: 'sorter' },
      new Date(T0 + 60e3),
    );
    recordTask(
      l,
      skills,
      { skill: 'sort', solved: true, mistakes: 3, maxHelp: HELP.TRY, seconds: 200, obstacle: 'sorter' },
      new Date(T0 + 120e3),
    );
    expect(endRound(l, template, 6)).toBe('grow');
  });

  it('a failed short route is no trouble: the detour is there for it', () => {
    expect(hadTrouble({ role: 'stretch', solved: false, maxHelp: HELP.AVOID })).toBe(false);
    expect(hadTrouble({ role: 'easy', solved: true, maxHelp: HELP.TRY, mistakes: 0 })).toBe(true);
    expect(hadTrouble({ role: 'easy', solved: true, maxHelp: HELP.HINT, mistakes: 1 })).toBe(false);
    const l = createLearner(skills);
    l.stamina.size = 2;
    expect(play(l, [{}, { role: 'stretch', trouble: true }])).toBe('grow');
  });

  it('leaving a round after a task is a tired sign; twice shrinks, never below 2', () => {
    const l = createLearner(skills);
    l.stamina.size = 3;
    beginRound(l, template, 6, T0);
    beginRound(l, template, 6, T0 + 1); // left before any task: says nothing
    expect(l.stamina).toMatchObject({ size: 3, log: [] });
    recordTask(l, skills, { skill: 'sort', solved: true, mistakes: 0, maxHelp: 0 }, new Date(T0 + 60e3));
    beginRound(l, template, 6, T0 + 120e3); // left after a task: once is a parent calling
    expect(l.stamina.size).toBe(3);
    recordTask(l, skills, { skill: 'sort', solved: true, mistakes: 0, maxHelp: 0 }, new Date(T0 + 180e3));
    beginRound(l, template, 6, T0 + 240e3); // twice: tired
    expect(l.stamina.size).toBe(2);
    l.stamina.size = 2;
    for (const t of [300e3, 420e3]) {
      recordTask(l, skills, { skill: 'sort', solved: true, mistakes: 0, maxHelp: 0 }, new Date(T0 + t));
      beginRound(l, template, 6, T0 + t + 60e3);
    }
    expect(l.stamina.size).toBe(2);
  });

  it('the magic machine is not a task of its own here', () => {
    const l = createLearner(skills);
    l.stamina.size = 2;
    beginRound(l, template, 6, T0);
    recordTask(l, skills, { skill: 'shapes', solved: true, mistakes: 0, maxHelp: 0, seconds: 30 }, new Date(T0 + 60e3));
    recordTask(
      l,
      skills,
      { skill: 'shapes', solved: true, mistakes: 0, maxHelp: 0, seconds: 30 },
      new Date(T0 + 120e3),
    );
    recordTask(
      l,
      skills,
      { skill: 'transform', solved: true, mistakes: 2, maxHelp: 0, seconds: 30 },
      new Date(T0 + 120e3),
    );
    expect(endRound(l, template, 6)).toBe('grow');
  });

  it('a learner from before keeps about the size it had reached', () => {
    const old = createLearner(skills);
    delete old.stamina;
    old.missionsCompleted = 8;
    expect(migrateLearner(old, skills).stamina.size).toBe(4);
  });
});
