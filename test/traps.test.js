import { describe, it, expect } from 'vitest';
import {
  recordTraps,
  activeTrap,
  wakeTraps,
  trapsForParents,
  isHasty,
  hastyNow,
  hastyWeek,
  fasterNow,
  answerReport,
  SLIP,
  TRAP_CHECK_DAYS,
  TRAP_CLOSED,
  TRAP_SEEN,
  FAST_MS,
} from '../src/core/traps.js';
import { completeAmount, matchAmount } from '../src/tasks/amounts/logic.js';
import { compareJars } from '../src/tasks/compare-jars/logic.js';
import { createRng } from '../src/core/random.js';
import { createLearner, recordTask, migrateLearner, LEARNER_VERSION } from '../src/core/learner.js';
import { Round } from '../src/core/round.js';
import { generateMission } from '../src/core/generator.js';
import { createCatalog } from '../src/core/catalog.js';
import { hadTrouble } from '../src/core/stamina.js';
import { content } from '../src/content.js';
import obstacles from '../src/data/obstacles.json';
import playthings from '../src/data/playthings.json';
import { patternRow } from '../src/tasks/pattern-row/logic.js';

const { skills, template, regions } = content;
const D = 20000;
const seeds = (n, fn) => {
  for (let s = 0; s < n; s++) fn(createRng(s), s);
};

describe('a trap per skill (core/traps.js)', () => {
  const st = () => ({ traps: {} });
  it('one slip is only watched; a second task makes it active', () => {
    const s = st();
    recordTraps(s, { traps: [{ id: 'total' }], open: ['total'], clean: false, day: D });
    expect(s.traps.total.state).toBe('watch');
    expect(activeTrap(s, D)).toBeNull();
    recordTraps(s, { traps: [{ id: 'total' }], open: ['total'], clean: false, day: D + 1 });
    expect(s.traps.total.state).toBe('active');
    expect(activeTrap(s, D + 1)).toEqual({ id: 'total', seen: 2 });
  });

  it('counts a trap once per task, not per wrong answer', () => {
    const s = st();
    recordTraps(s, { traps: [{ id: 'total' }, { id: 'total' }], open: ['total'], clean: false, day: D });
    expect(s.traps.total).toMatchObject({ seen: 1, state: 'watch' });
  });

  it('ignores the tasks that learn an automat, and fast wrong answers', () => {
    const s = st();
    recordTraps(s, { traps: [{ id: 'total' }], open: ['total'], clean: false, learning: true, day: D });
    recordTraps(s, { traps: [{ id: 'total', fast: true }], open: ['total'], clean: false, day: D });
    recordTraps(s, { traps: [{ id: 'total', fast: true }], open: ['total'], clean: false, day: D + 1 });
    expect(s.traps.total).toBeUndefined();
  });

  it('never makes off by one a trap of its own', () => {
    const s = st();
    for (let i = 0; i < 5; i++) recordTraps(s, { traps: [{ id: SLIP }], open: [], clean: false, day: D + i });
    expect(s.traps[SLIP].state).toBe('watch');
    expect(activeTrap(s, D + 5)).toBeNull();
    expect(trapsForParents(s, D + 5)).toEqual([]);
  });

  it('is gone after two clean tasks with it open, and checked once more after some days', () => {
    const s = st();
    recordTraps(s, { traps: [{ id: 'fell-out' }], open: ['fell-out'], clean: false, day: D });
    recordTraps(s, { traps: [{ id: 'fell-out' }], open: ['fell-out'], clean: false, day: D + 1 });
    // A clean task where the trap could not happen does not count.
    recordTraps(s, { traps: [], open: [], clean: true, day: D + 2 });
    expect(s.traps['fell-out'].state).toBe('active');
    recordTraps(s, { traps: [], open: ['fell-out'], clean: true, day: D + 2 });
    recordTraps(s, { traps: [], open: ['fell-out'], clean: true, day: D + 3 });
    expect(s.traps['fell-out']).toMatchObject({ state: 'gone', due: D + 3 + TRAP_CHECK_DAYS });
    expect(activeTrap(s, D + 4)).toBeNull();
    expect(activeTrap(s, D + 3 + TRAP_CHECK_DAYS)).toEqual({ id: 'fell-out', seen: 0 });
    wakeTraps(s, D + 3 + TRAP_CHECK_DAYS);
    expect(s.traps['fell-out'].state).toBe('check');
    recordTraps(s, { traps: [], open: ['fell-out'], clean: true, day: D + 9 });
    expect(s.traps['fell-out']).toMatchObject({ state: 'gone', due: null });
    expect(activeTrap(s, D + 30)).toBeNull();
  });

  it('ends after its check without calling wakeTraps: the check comes with the task itself', () => {
    const s = st();
    recordTraps(s, { traps: [{ id: 'fell-out' }], open: ['fell-out'], clean: false, day: D });
    recordTraps(s, { traps: [{ id: 'fell-out' }], open: ['fell-out'], clean: false, day: D + 1 });
    recordTraps(s, { traps: [], open: ['fell-out'], clean: true, day: D + 2 });
    recordTraps(s, { traps: [], open: ['fell-out'], clean: true, day: D + 3 });
    const due = D + 3 + TRAP_CHECK_DAYS;
    expect(activeTrap(s, due)).toEqual({ id: 'fell-out', seen: 0 });
    recordTraps(s, { traps: [], open: ['fell-out'], clean: true, day: due });
    expect(s.traps['fell-out']).toMatchObject({ state: 'gone', due: null });
    expect(activeTrap(s, due + 30)).toBeNull();
  });

  it('waits again when the level no longer makes it possible', () => {
    const s = st();
    recordTraps(s, { traps: [{ id: 'fell-out' }], open: ['fell-out'], clean: false, day: D });
    recordTraps(s, { traps: [{ id: 'fell-out' }], open: ['fell-out'], clean: false, day: D + 1 });
    for (let i = 0; i < TRAP_CLOSED - 1; i++) recordTraps(s, { traps: [], open: [], clean: true, day: D + 2 });
    expect(s.traps['fell-out'].state).toBe('active');
    recordTraps(s, { traps: [], open: [], clean: true, day: D + 2 });
    expect(s.traps['fell-out']).toMatchObject({ state: 'watch', seen: TRAP_SEEN - 1 });
    expect(activeTrap(s, D + 2)).toBeNull();
    expect(trapsForParents(s, D + 2)).toEqual([]);
    // One more show where it is possible makes it active again.
    recordTraps(s, { traps: [{ id: 'fell-out' }], open: ['fell-out'], clean: false, day: D + 3 });
    expect(s.traps['fell-out'].state).toBe('active');
  });

  it('ends a check that the level no longer makes possible', () => {
    const s = { traps: { start: { seen: 2, days: [D], state: 'gone', clean: 2, due: D + 5 } } };
    for (let i = 0; i < TRAP_CLOSED; i++) recordTraps(s, { traps: [], open: [], clean: true, day: D + 6 });
    expect(s.traps.start).toMatchObject({ state: 'gone', due: null });
    expect(activeTrap(s, D + 30)).toBeNull();
  });

  it('a trap that needs a control is active only when the task without it went right', () => {
    const s = st();
    // A guessing child: wrong with the trick and without it.
    recordTraps(s, { traps: [{ id: 'longer-row' }], open: ['longer-row'], clean: false, day: D });
    recordTraps(s, { traps: [], control: ['longer-row'], clean: false, day: D });
    recordTraps(s, { traps: [{ id: 'longer-row' }], open: ['longer-row'], clean: false, day: D + 1 });
    expect(s.traps['longer-row'].state).toBe('watch');
    expect(activeTrap(s, D + 1)).toBeNull();
    // Right without the trick: now the wide row is what misleads.
    recordTraps(s, { traps: [], control: ['longer-row'], clean: true, day: D + 2 });
    expect(s.traps['longer-row'].state).toBe('active');
    // A control right first, then two trick tasks wrong: active.
    const t = st();
    recordTraps(t, { traps: [], control: ['longer-row'], clean: true, day: D });
    recordTraps(t, { traps: [{ id: 'longer-row' }], open: ['longer-row'], clean: false, day: D });
    expect(t.traps['longer-row'].state).toBe('watch');
    recordTraps(t, { traps: [{ id: 'longer-row' }], open: ['longer-row'], clean: false, day: D + 1 });
    expect(t.traps['longer-row'].state).toBe('active');
  });

  it('comes back when it shows again after it was gone', () => {
    const s = { traps: { start: { seen: 2, days: [D], state: 'gone', clean: 2, due: D + 5 } } };
    recordTraps(s, { traps: [{ id: 'start' }], open: ['start'], clean: false, day: D + 1 });
    expect(s.traps.start.state).toBe('active');
  });

  it('shows the parents active traps, and gone ones for two weeks', () => {
    const s = {
      traps: {
        total: { seen: 2, days: [], state: 'active', clean: 0, due: null },
        start: { seen: 2, days: [], state: 'gone', clean: 2, due: D + TRAP_CHECK_DAYS },
      },
    };
    expect(trapsForParents(s, D + 1)).toEqual([
      { id: 'total', state: 'active' },
      { id: 'start', state: 'gone' },
    ]);
    expect(trapsForParents(s, D + 20)).toEqual([{ id: 'total', state: 'active' }]);
  });
});

describe('the task types name the wrong answer', () => {
  it('complete-amount: the whole amount again is `total`, one off is a slip', () => {
    const p = { target: 6, already: 4, basket: 8 };
    expect(completeAmount.trapOf(p, { inside: 10 })).toBe('total');
    expect(completeAmount.trapOf(p, { inside: 7 })).toBe(SLIP);
    expect(completeAmount.trapOf(p, { inside: 9 })).toBeNull();
    expect(completeAmount.trapsOpen(p)).toEqual(['total']);
    expect(completeAmount.trapsOpen({ ...p, basket: 5 })).toEqual([]);
    expect(matchAmount.trapOf({ target: 5, already: 0 }, { inside: 4 })).toBe(SLIP);
    expect(matchAmount.trapsOpen({ target: 5, already: 0, basket: 7 })).toEqual([]);
  });

  it('complete-amount for the trap: 2 or more inside, and enough balls to throw in the total', () => {
    for (const difficulty of [1, 2, 3, 4])
      seeds(200, (rng) => {
        const p = completeAmount.generate({ difficulty, rng, trap: 'total' });
        expect(p.already).toBeGreaterThanOrEqual(2);
        expect(p.already).toBeLessThan(p.target);
        expect(p.basket).toBeGreaterThanOrEqual(p.target);
        expect(completeAmount.trapsOpen(p)).toContain('total');
      });
  });

  it('never names a one-off answer as a trap, on any level', () => {
    for (const difficulty of [1, 2, 3, 4])
      seeds(300, (rng) => {
        const p = completeAmount.generate({ difficulty, rng });
        for (const inside of [p.target - 1, p.target + 1]) expect(completeAmount.trapOf(p, { inside })).toBe(SLIP);
      });
  });

  it('complete-amount: with one ball inside, the whole amount again is one too many, not `total`', () => {
    const p = { target: 3, already: 1, basket: 4 };
    expect(completeAmount.trapOf(p, { inside: 4 })).toBe(SLIP);
    expect(completeAmount.trapsOpen(p)).toEqual([]);
  });

  it('compare-jars: a row task without the trick is the control for `longer-row`', () => {
    seeds(200, (rng) => {
      const p = compareJars.generate({ difficulty: 2, rng });
      expect(compareJars.trapsControl(p)).toEqual(p.trick ? [] : ['longer-row']);
      expect(compareJars.trapsOpen(p)).toEqual(p.trick ? ['longer-row'] : []);
    });
    seeds(50, (rng) => expect(compareJars.trapsControl(compareJars.generate({ difficulty: 3, rng }))).toEqual([]));
  });

  it('compare-jars: with the fewer laid wide, pouring by the length is `longer-row`', () => {
    seeds(50, (rng) => {
      const p = compareJars.generate({ difficulty: 2, rng, trap: 'longer-row' });
      expect(p.trick).toBe(true);
      expect(compareJars.trapsOpen(p)).toEqual(['longer-row']);
      const fewer = p.bowls.findIndex((b) => b.n === Math.min(...p.bowls.map((x) => x.n)));
      expect(compareJars.trapOf(p, { bowl: fewer, jar: 1 })).toBe('longer-row');
      expect(compareJars.trapOf(p, { bowl: 1 - fewer, jar: 0 })).toBe('longer-row');
    });
    const plain = compareJars.generate({ difficulty: 1, rng: createRng(1) });
    expect(compareJars.trapsOpen(plain)).toEqual([]);
    expect(compareJars.trapOf(plain, { bowl: 0, jar: 1 })).toBeNull();
  });
});

describe('the round keeps how the child answered', () => {
  const setup = () => {
    let now = 0;
    const task = {
      id: 't1',
      type: 'complete-amount',
      skill: 'complete',
      difficulty: 2,
      role: 'village',
      params: { target: 6, already: 2, basket: 7 },
      open: ['total'],
    };
    const mission = {
      start: 'a',
      goal: 'b',
      nodes: [
        { id: 'a', type: 'start' },
        { id: 'b', type: 'village', obstacles: [{ id: 'o1', kind: 'door', taskId: 't1' }] },
      ],
      edges: [{ id: 'e1', from: 'a', to: 'b', type: 'path', requires: [] }],
      tasks: { t1: task },
    };
    const results = [];
    const round = new Round(mission, {
      onResult: (r) => results.push(r),
      now: () => now,
      taskType: (id) => content.catalog.taskType(id),
    });
    round.phase = 'obstacle';
    round.active = {
      obstacle: mission.nodes[1].obstacles[0],
      task,
      edge: null,
      from: 'a',
      to: 'b',
      mistakes: 0,
      maxHelp: 0,
      since: 0,
      readyAt: null,
      ms: null,
      traps: [],
      fastWrong: 0,
      early: 0,
    };
    return { round, results, tick: (ms) => (now += ms) };
  };

  it('names the trap, times the answer and counts fast wrong answers', () => {
    const { round, results, tick } = setup();
    round.tapEarly();
    round.ready();
    tick(4000);
    round.mistake({ inside: 3 });
    round.ready();
    tick(FAST_MS - 100);
    round.mistake({ inside: 8 });
    round.ready();
    tick(2500);
    const r = round.solve();
    expect(r.traps).toEqual([{ id: 'total', fast: true }]);
    expect(r.ms).toBe(4000);
    expect(r.fastWrong).toBe(1);
    expect(r.early).toBe(1);
    expect(r.open).toEqual(['total']);
    expect(results).toHaveLength(1);
  });

  it('counts only taps while the question plays, not during later animations', () => {
    const { round, tick } = setup();
    round.tapEarly();
    round.tapEarly();
    round.ready();
    tick(3000);
    round.mistake({ inside: 3 });
    // The rest after the mistake, and Piko's help: taps here are not hasty.
    round.tapEarly();
    round.tapEarly();
    round.tapEarly();
    round.ready();
    tick(3000);
    expect(round.solve().early).toBe(2);
  });

  it('takes the answers of the question gate with their own clock', () => {
    const { round } = setup();
    // The first question missed fast, with a trap named by the sheet; the second pass answered right.
    round.answeredOn({ mistakes: 1, ms: FAST_MS - 200, traps: [{ id: 'total', fast: true }] });
    round.answeredOn({ mistakes: 0, ms: 3000, traps: [] });
    round.mistake();
    const r = round.solve();
    expect(r.ms).toBe(FAST_MS - 200);
    expect(r.fastWrong).toBe(1);
    expect(r.traps).toEqual([{ id: 'total', fast: true }]);
    expect(r.mistakes).toBe(1);
  });

  it('names nothing without an answer', () => {
    const { round } = setup();
    round.mistake();
    expect(round.solve().traps).toBeUndefined();
  });
});

describe('the learner model and the traps', () => {
  it('keeps the traps in the history and in the skill', () => {
    const l = createLearner(skills);
    l.kinds = { hatch: 5 };
    const r = {
      skill: 'take-away',
      taskType: 'take-away',
      difficulty: 1,
      solved: true,
      mistakes: 1,
      maxHelp: 0,
      obstacle: 'hatch',
      traps: [{ id: 'fell-out' }],
      open: ['fell-out'],
      ms: 3000,
    };
    recordTask(l, skills, r, new Date(2026, 0, 10));
    recordTask(l, skills, r, new Date(2026, 0, 11));
    expect(l.history.at(-1)).toMatchObject({ traps: [{ id: 'fell-out' }], open: ['fell-out'], ms: 3000 });
    expect(l.skills['take-away'].traps['fell-out'].state).toBe('active');
  });

  it('passes the control task from the round to the skill', () => {
    const l = createLearner(skills);
    l.kinds = { jars: 5 };
    const wrong = {
      skill: 'compare-sets',
      taskType: 'compare-jars',
      difficulty: 2,
      solved: true,
      mistakes: 1,
      maxHelp: 0,
      obstacle: 'jars',
      traps: [{ id: 'longer-row' }],
      open: ['longer-row'],
    };
    recordTask(l, skills, wrong, new Date(2026, 0, 10));
    recordTask(l, skills, wrong, new Date(2026, 0, 11));
    expect(l.skills['compare-sets'].traps['longer-row'].state).toBe('watch');
    recordTask(
      l,
      skills,
      {
        skill: 'compare-sets',
        taskType: 'compare-jars',
        difficulty: 2,
        solved: true,
        mistakes: 0,
        maxHelp: 0,
        obstacle: 'jars',
        control: ['longer-row'],
      },
      new Date(2026, 0, 12),
    );
    expect(l.skills['compare-sets'].traps['longer-row'].state).toBe('active');
  });

  it('brings old learners up to date', () => {
    const l = createLearner(skills);
    delete l.skills.count.traps;
    l.version = 4;
    migrateLearner(l, skills);
    expect(l.skills.count.traps).toEqual({});
    expect(l.version).toBe(LEARNER_VERSION);
  });
});

describe('one trap task per round (generator.js)', () => {
  const catalog = createCatalog({ obstacles, playthings, taskTypes: [matchAmount, completeAmount, patternRow] });
  const learner = (hasty = false) => {
    const l = createLearner(skills);
    l.missionsCompleted = 12;
    l.stamina.size = 3;
    for (const [id, s] of Object.entries(skills))
      Object.assign(l.skills[id], { level: s.maxLevel ?? 3, done: true, attempts: 10, cleanTasks: 10 });
    Object.assign(l.skills.complete, { level: 2, done: false, attempts: 4 });
    l.skills.complete.traps = { total: { seen: 2, days: [D], state: 'active', clean: 0, due: null } };
    if (hasty)
      l.history = Array.from({ length: 4 }, () => ({
        skill: 'count',
        taskType: 'match-amount',
        fastWrong: 2,
        solved: true,
      }));
    return l;
  };
  const trapTasks = (m) => Object.values(m.tasks).filter((t) => t.trap);

  it('makes exactly one task for the active trap', () => {
    for (let seed = 0; seed < 40; seed++) {
      const m = generateMission({ template, regions, learner: learner(), catalog, skills, seed, age: 6, day: D });
      const tt = trapTasks(m);
      expect(tt.length).toBeLessThanOrEqual(1);
      if (tt.length) {
        expect(tt[0]).toMatchObject({ skill: 'complete', trap: 'total', role: 'village' });
        expect(tt[0].open).toContain('total');
      }
    }
    const withOne = Array.from(
      { length: 40 },
      (_, seed) =>
        trapTasks(generateMission({ template, regions, learner: learner(), catalog, skills, seed, age: 6, day: D }))
          .length,
    ).filter((n) => n === 1).length;
    expect(withOne).toBeGreaterThan(30);
  });

  it('makes none after hasty play', () => {
    for (let seed = 0; seed < 20; seed++)
      expect(
        trapTasks(
          generateMission({ template, regions, learner: learner(true), catalog, skills, seed, age: 6, day: D }),
        ),
      ).toHaveLength(0);
  });
});

describe('hasty or careful', () => {
  it('a task with taps during the question or fast wrong answers is hasty, and counts as trouble', () => {
    expect(isHasty({ early: 3 })).toBe(true);
    expect(isHasty({ fastWrong: 2 })).toBe(true);
    expect(isHasty({ early: 1, fastWrong: 1 })).toBe(false);
    expect(hadTrouble({ solved: true, maxHelp: 0, mistakes: 0, early: 4 })).toBe(true);
    expect(hadTrouble({ solved: true, maxHelp: 0, mistakes: 0, ms: 20000 })).toBe(false);
  });

  it('three hasty tasks of the last four make a hasty round; slow play never does', () => {
    const fast = { skill: 'count', fastWrong: 2 };
    const slow = { skill: 'count', ms: 30000 };
    expect(hastyNow([fast, fast, slow, fast])).toBe(true);
    expect(hastyNow([fast, slow, slow, fast])).toBe(false);
    expect(hastyNow([slow, slow, slow, slow])).toBe(false);
  });

  it('a hasty week needs enough tasks', () => {
    const fast = { skill: 'count', fastWrong: 2, day: D };
    const calm = { skill: 'count', day: D };
    expect(hastyWeek([fast, fast, calm, calm, calm, calm], D)).toBe(true);
    expect(hastyWeek([fast, fast], D)).toBe(false);
  });

  it('faster now: compared only with the child itself', () => {
    const t = (ms) => ({ taskType: 'flash-amount', skill: 'subitize', ms, mistakes: 0, maxHelp: 0 });
    const slowThenFast = [...Array.from({ length: 10 }, () => t(6000)), ...Array.from({ length: 5 }, () => t(2500))];
    expect(fasterNow(slowThenFast, 'flash-amount')).toBe(true);
    expect(
      fasterNow(
        Array.from({ length: 15 }, () => t(6000)),
        'flash-amount',
      ),
    ).toBe(false);
    const l = createLearner(skills);
    l.history = slowThenFast;
    expect(answerReport(l, Object.keys(skills), D).faster).toEqual(['subitize']);
  });
});
