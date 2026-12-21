import { describe, it, expect } from 'vitest';
import {
  createLearner,
  recordTask,
  migrateLearner,
  dueReviews,
  dayNumber,
  isEased,
  MASTERY,
  REVIEW_DAYS,
  EASE_AFTER,
  DROP_AFTER,
  LUCK,
  NEW_KIND,
  GUESS,
  beatsGuessing,
} from '../src/core/learner.js';
import { HELP } from '../src/core/help.js';

const skills = { count: { maxLevel: 3 }, pattern: { maxLevel: 3 } };
const at = (day) => new Date(2026, 0, day, 10);
const DAY1 = dayNumber(at(1));

const clean = (l, day, extra = {}) =>
  recordTask(l, skills, { skill: 'count', solved: true, mistakes: 0, maxHelp: 0, ...extra }, at(day));
const rescued = (l, day, extra = {}) =>
  recordTask(l, skills, { skill: 'count', solved: true, maxHelp: HELP.SOLVE, ...extra }, at(day));
const avoided = (l, day, extra = {}) =>
  recordTask(l, skills, { skill: 'count', solved: false, maxHelp: HELP.AVOID, ...extra }, at(day));
/** A child at `level` with nothing else recorded. */
const childAt = (level) => {
  const l = createLearner(skills);
  l.skills.count.level = level;
  return l;
};

describe('moving up: three of the last four clean, on at least two days', () => {
  it('the numbers are the ones decided', () => {
    expect(MASTERY).toEqual({ window: 4, clean: 3, days: 2 });
    expect(REVIEW_DAYS).toEqual([2, 5, 10]);
    expect([EASE_AFTER, DROP_AFTER]).toEqual([2, 4]);
  });

  it('three clean tasks on one day are not enough; the third day-two task moves up', () => {
    const l = createLearner(skills);
    for (let i = 0; i < 4; i++) clean(l, 1);
    expect(l.skills.count.level).toBe(1);
    clean(l, 2);
    expect(l.skills.count.level).toBe(2);
  });

  it('one slip among four is forgiven, two are not', () => {
    const a = createLearner(skills);
    clean(a, 1);
    clean(a, 1, { mistakes: 1 });
    clean(a, 2);
    clean(a, 2);
    expect(a.skills.count.level).toBe(2);

    const b = createLearner(skills);
    clean(b, 1);
    clean(b, 1, { mistakes: 1 });
    clean(b, 2, { maxHelp: HELP.TRY });
    clean(b, 2);
    expect(b.skills.count.level).toBe(1);
  });

  it("a task with Piko's try or with a wrong first try is not clean", () => {
    const l = createLearner(skills);
    for (const day of [1, 2, 3]) {
      clean(l, day, { maxHelp: HELP.TRY });
      clean(l, day, { mistakes: 1 });
    }
    expect(l.skills.count.level).toBe(1);
  });

  it("a pause that brought Piko's hand is thinking time: the task stays clean", () => {
    const l = createLearner(skills);
    clean(l, 1, { maxHelp: HELP.HINT });
    clean(l, 1, { maxHelp: HELP.HINT });
    clean(l, 2, { maxHelp: HELP.HINT });
    expect(l.skills.count.level).toBe(2);
    expect(l.skills.count.cleanTasks).toBe(3);
  });

  it('the count starts again on the new level', () => {
    const l = createLearner(skills);
    clean(l, 1);
    clean(l, 1);
    clean(l, 2);
    expect(l.skills.count.level).toBe(2);
    clean(l, 2, { difficulty: 2 });
    clean(l, 2, { difficulty: 2 });
    expect(l.skills.count.level).toBe(2);
    clean(l, 3, { difficulty: 2 });
    expect(l.skills.count.level).toBe(3);
  });

  it('a clean task above the level counts, a task with smaller numbers does not', () => {
    const l = createLearner(skills);
    clean(l, 1, { difficulty: 2 });
    clean(l, 1);
    clean(l, 2, { eased: true });
    expect(l.skills.count.level).toBe(1);
    clean(l, 2);
    expect(l.skills.count.level).toBe(2);
  });

  it('a clean task with smaller numbers does not push a clean task out of the last four', () => {
    const l = createLearner(skills);
    clean(l, 1);
    clean(l, 1);
    clean(l, 1, { mistakes: 1 });
    clean(l, 2, { eased: true });
    expect(l.skills.count.recent).toHaveLength(3);
    clean(l, 2);
    expect(l.skills.count.level).toBe(2); // clean, clean, not, clean: three of the last four
  });

  it('never goes above the top level', () => {
    const l = childAt(3);
    expect(l.skills.count.done).toBe(false);
    for (let day = 1; day <= 12; day++) clean(l, day, { difficulty: 3 });
    expect(l.skills.count.level).toBe(3);
    expect(l.skills.count.done).toBe(true); // the top level is learned too
  });

  it('counts clean tasks for opening the next branch, but not with smaller numbers', () => {
    const l = createLearner(skills);
    clean(l, 1);
    clean(l, 1, { eased: true });
    clean(l, 1, { mistakes: 1 });
    expect(l.skills.count.cleanTasks).toBe(1);
    const old = {
      skills: { count: { level: 1 } },
      history: [
        { skill: 'count', solved: true, mistakes: 0, maxHelp: 0 },
        { skill: 'count', solved: true, mistakes: 0, maxHelp: 0, eased: true },
      ],
    };
    expect(migrateLearner(old, skills).skills.count.cleanTasks).toBe(1);
  });
});

describe('coming back: after 2, 5 and 10 days', () => {
  const learnedOnDay2 = () => {
    const l = createLearner(skills);
    clean(l, 1);
    clean(l, 1);
    clean(l, 2);
    return l;
  };

  it('a learned level is due two days later, not before', () => {
    const l = learnedOnDay2();
    expect(l.skills.count.review).toEqual({ level: 1, step: 0, due: DAY1 + 1 + 2 });
    expect(dueReviews(l, DAY1 + 2)).toEqual([]);
    expect(dueReviews(l, DAY1 + 3)).toEqual([{ skill: 'count', level: 1 }]);
  });

  it('each clean return moves to the next gap, and after the third it is done', () => {
    const l = learnedOnDay2();
    clean(l, 4, { difficulty: 1 });
    expect(l.skills.count.review).toMatchObject({ step: 1, due: DAY1 + 3 + 5 });
    clean(l, 9, { difficulty: 1 });
    expect(l.skills.count.review).toMatchObject({ step: 2, due: DAY1 + 8 + 10 });
    clean(l, 19, { difficulty: 1 });
    expect(l.skills.count.review).toBeNull();
    expect(l.skills.count.level).toBe(2);
  });

  it('a return that comes too early does not count', () => {
    const l = learnedOnDay2();
    clean(l, 3, { difficulty: 1 });
    expect(l.skills.count.review).toMatchObject({ step: 0, due: DAY1 + 3 });
  });

  it('when it no longer works it is practised more often again: back to the first gap, due the next day', () => {
    const l = learnedOnDay2();
    clean(l, 4, { difficulty: 1 });
    clean(l, 9, { difficulty: 1, maxHelp: HELP.TRY });
    expect(l.skills.count.review).toMatchObject({ level: 1, step: 0, due: DAY1 + 8 + 1 });
    expect(l.skills.count.level).toBe(2); // a level is not lost by one bad return
  });

  it('a slip at the return changes nothing: it is asked again', () => {
    const l = learnedOnDay2();
    clean(l, 4, { difficulty: 1, mistakes: 1 });
    expect(l.skills.count.review).toMatchObject({ step: 0, due: DAY1 + 3 });
  });

  it('the top level comes back too', () => {
    const l = childAt(3);
    clean(l, 1, { difficulty: 3 });
    clean(l, 1, { difficulty: 3 });
    clean(l, 2, { difficulty: 3 });
    expect(l.skills.count.level).toBe(3);
    expect(l.skills.count.review).toMatchObject({ level: 3, step: 0 });
  });
});

describe('struggling: smaller numbers after two failed tasks, a level down only after four', () => {
  it('the emergency solution and the detour both count as failed', () => {
    const l = childAt(2);
    rescued(l, 1, { difficulty: 2 });
    expect(isEased(l, 'count')).toBe(false);
    avoided(l, 1, { difficulty: 2 });
    expect(isEased(l, 'count')).toBe(true);
    expect(l.skills.count.level).toBe(2);
  });

  it('the level goes down after the fourth failed task, and the count starts fresh', () => {
    const l = childAt(2);
    for (let i = 0; i < 3; i++) avoided(l, 1, { difficulty: 2, eased: i >= 2 });
    expect(l.skills.count.level).toBe(2);
    avoided(l, 2, { difficulty: 2, eased: true });
    expect(l.skills.count).toMatchObject({ level: 1, fails: 0, eased: false, recent: [] });
  });

  it('one clean task ends it: the numbers are normal again', () => {
    const l = childAt(2);
    avoided(l, 1, { difficulty: 2 });
    avoided(l, 1, { difficulty: 2 });
    clean(l, 2, { difficulty: 2, eased: true });
    expect(l.skills.count).toMatchObject({ level: 2, fails: 0, eased: false });
  });

  it('help from Piko is not failing: no level lost, but three such tasks in a row bring smaller numbers', () => {
    const l = childAt(2);
    for (let i = 0; i < 2; i++) clean(l, 1, { difficulty: 2, maxHelp: HELP.TRY, mistakes: 2 });
    expect(l.skills.count).toMatchObject({ level: 2, fails: 0, eased: false });
    for (let i = 0; i < 4; i++) clean(l, 1, { difficulty: 2, maxHelp: HELP.TRY, mistakes: 2 });
    expect(l.skills.count).toMatchObject({ level: 2, fails: 0, eased: true });
  });

  it('a clean task ends the struggles, and one mistake with a hint is no struggle', () => {
    const l = childAt(2);
    for (let i = 0; i < 2; i++) clean(l, 1, { difficulty: 2, maxHelp: HELP.TRY });
    clean(l, 1, { difficulty: 2 });
    expect(l.skills.count.struggles).toBe(0);
    for (let i = 0; i < 6; i++) clean(l, 1, { difficulty: 2, maxHelp: HELP.HINT, mistakes: 1 });
    expect(l.skills.count).toMatchObject({ struggles: 0, eased: false });
  });

  it('a task above the level costs nothing', () => {
    const l = childAt(2);
    for (let i = 0; i < 6; i++) avoided(l, 1, { difficulty: 3 });
    expect(l.skills.count).toMatchObject({ level: 2, fails: 0, eased: false });
  });

  it('on the lowest level the numbers stay small and nothing goes below 1', () => {
    const l = createLearner(skills);
    for (let i = 0; i < 9; i++) avoided(l, 1);
    expect(l.skills.count.level).toBe(1);
    expect(isEased(l, 'count')).toBe(true);
  });

  it('going down forgets the return of the level the child is on again', () => {
    const l = createLearner(skills);
    clean(l, 1);
    clean(l, 1);
    clean(l, 2);
    for (let i = 0; i < 4; i++) avoided(l, 3, { difficulty: 2 });
    expect(l.skills.count.level).toBe(1);
    expect(l.skills.count.review).toBeNull();
  });
});

describe('the record', () => {
  it('keeps every outcome with its day: solved, solved with help, avoided', () => {
    const l = createLearner(skills);
    clean(l, 1);
    clean(l, 1, { maxHelp: 2 });
    avoided(l, 2);
    expect(l.history.map((h) => [h.solved, h.maxHelp, h.day - DAY1])).toEqual([
      [true, 0, 0],
      [true, 2, 0],
      [false, 4, 1],
    ]);
    expect(l.skills.count).toMatchObject({ attempts: 3, successes: 2 });
  });

  it('keeps whether a task brought a level back, and remembers the round it did', () => {
    const l = createLearner(skills);
    l.missionsCompleted = 5;
    clean(l, 1);
    clean(l, 1, { review: true });
    expect(l.history.map((h) => h.review)).toEqual([false, true]);
    expect(l.reviewRound).toBe(5);
  });

  it('counts whole local days, also across a month', () => {
    expect(dayNumber(new Date(2026, 1, 1, 0, 5)) - dayNumber(new Date(2026, 0, 31, 23, 55))).toBe(1);
    expect(dayNumber(new Date(2026, 0, 5, 8)) - dayNumber(new Date(2026, 0, 5, 20))).toBe(0);
  });

  it('brings a stored learner of the old game up to date', () => {
    const old = {
      version: 1,
      missionsCompleted: 4,
      skills: { count: { level: 2, streak: 1, attempts: 7, successes: 5 } },
      history: [{ skill: 'count', solved: true }],
    };
    const l = migrateLearner(old, skills);
    expect(l.skills.count).toMatchObject({
      level: 2,
      attempts: 7,
      successes: 5,
      recent: [],
      fails: 0,
      eased: false,
      review: null,
    });
    expect(l.skills.pattern.level).toBe(1);
    expect(l.missionsCompleted).toBe(4);
    clean(l, 1, { difficulty: 2 });
    expect(l.history).toHaveLength(2);
  });

  it('a damaged stored learner starts anew where it cannot be read, and the game goes on', () => {
    for (const bad of [
      null,
      'x',
      [],
      {},
      { skills: null },
      { skills: [], history: 'x' },
      { skills: { count: 3 }, history: [null, 7], stamina: 2, kinds: [], missionsCompleted: 'many' },
      { skills: { count: { level: 2, recent: 'x', traps: null, review: 5 } } },
    ]) {
      const l = migrateLearner(bad, skills);
      expect(l.skills.pattern.level).toBe(1);
      expect(l.missionsCompleted).toBe(0);
      expect(l.stamina.size).toBe(2);
      clean(l, 1);
      expect(l.history).toHaveLength(1);
    }
    expect(migrateLearner({ skills: { count: { level: 2, recent: 'x' } } }, skills).skills.count.level).toBe(2);
  });
});

describe('not by luck: tasks with few choices', () => {
  it('with two choices it takes four clean tasks of four', () => {
    const l = createLearner(skills);
    clean(l, 1, { guess: 1 / 2 });
    clean(l, 1, { guess: 1 / 2 });
    clean(l, 2, { guess: 1 / 2 });
    expect(l.skills.count.level).toBe(1); // 1 in 8 by guessing: not enough
    clean(l, 2, { guess: 1 / 2 });
    expect(l.skills.count.level).toBe(2); // 1 in 16
  });

  it('with three choices three clean tasks are enough, and a task that cannot be guessed settles it', () => {
    const a = createLearner(skills);
    for (const day of [1, 1, 2]) clean(a, day, { guess: 1 / 3 });
    expect(a.skills.count.level).toBe(2);
    const b = createLearner(skills);
    clean(b, 1, { guess: 1 / 2 });
    clean(b, 1, { guess: 1 / 2 });
    clean(b, 2);
    expect(b.skills.count.level).toBe(2);
    expect(LUCK).toBe(1 / 16);
  });

  it('four lucky tasks in a row after many guessed ones are not enough', () => {
    const l = createLearner(skills);
    // Eight tasks with two choices, as guessing gives them: every second one clean.
    for (let i = 0; i < 8; i++) clean(l, 1 + i, { guess: 1 / 2, mistakes: i % 2 });
    for (let i = 0; i < 4; i++) clean(l, 9 + i, { guess: 1 / 2 });
    expect(l.skills.count.level).toBe(1); // 8 clean of 12, where guessing gives 6: not clear
    expect(l.skills.count.tries).toHaveLength(GUESS.look);
    for (let i = 0; i < 3; i++) clean(l, 13 + i, { guess: 1 / 2 });
    expect(l.skills.count.level).toBe(1); // 9 of the last 12
    clean(l, 16, { guess: 1 / 2 }); // 10 of the last 12: that is clear
    expect(l.skills.count.level).toBe(2);
    expect(l.skills.count.tries).toEqual([]);
  });

  it('a child who guesses moves up far more slowly than by the last four tasks alone', () => {
    let seed = 5;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const tasksUntilLevel2 = () => {
      const l = createLearner(skills);
      let n = 0;
      while (l.skills.count.level === 1 && n < 2000)
        clean(l, 1 + Math.floor(n++ / 3), { guess: 1 / 2, mistakes: random() < 0.5 ? 0 : 1 });
      return n;
    };
    const runs = Array.from({ length: 200 }, tasksUntilLevel2);
    expect(runs.reduce((a, b) => a + b) / runs.length).toBeGreaterThan(100); // it was about 29
  });

  it('a learner from before keeps its guessable tasks', () => {
    const old = {
      skills: {
        count: {
          level: 1,
          recent: [
            { clean: true, day: 1, guess: 0.5 },
            { clean: false, day: 1, guess: 0 },
          ],
        },
      },
    };
    expect(migrateLearner(old, skills).skills.count.tries).toEqual([{ clean: true, guess: 0.5 }]);
    expect(beatsGuessing([{ clean: true, guess: 0.5 }])).toBe(false);
  });
});

describe('a new automat is learned first', () => {
  it('the first tasks on a kind that went wrong count for nothing', () => {
    const l = childAt(2);
    for (let i = 0; i < NEW_KIND; i++) avoided(l, 1, { obstacle: 'jars' });
    expect(l.skills.count).toMatchObject({ level: 2, fails: 0, eased: false, recent: [] });
    expect(l.history.every((r) => r.learning)).toBe(true);
    avoided(l, 1, { obstacle: 'jars' });
    avoided(l, 1, { obstacle: 'jars' });
    expect(l.skills.count).toMatchObject({ fails: 2, eased: true });
  });

  it('a clean first task counts as always', () => {
    const l = createLearner(skills);
    clean(l, 1, { obstacle: 'door' });
    expect(l.skills.count.recent).toHaveLength(1);
    expect(l.kinds).toEqual({ door: 1 });
  });

  it('each kind is new on its own, and a result that counts besides is no play of its own', () => {
    const l = childAt(2);
    avoided(l, 1, { obstacle: 'door' });
    avoided(l, 1, { obstacle: 'door', count: false });
    avoided(l, 1, { obstacle: 'door' });
    expect(l.kinds).toEqual({ door: 2 });
    avoided(l, 1, { obstacle: 'knock' });
    expect(l.skills.count.fails).toBe(0);
  });
});
