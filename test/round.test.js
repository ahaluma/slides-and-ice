import { describe, it, expect } from 'vitest';
import { Round, PHASES, PLAYGROUND_GAMES } from '../src/core/round.js';
import { generateMission } from '../src/core/generator.js';
import { createLearner, dayNumber } from '../src/core/learner.js';
import { HELP } from '../src/core/help.js';
import { content } from '../src/content.js';

const { template, regions, catalog, skills } = content;
const DAY = dayNumber(new Date(2026, 0, 10));
const learnerAt = (missions) => {
  const l = createLearner(skills);
  l.missionsCompleted = missions;
  l.skills.count.level = 2;
  // After the first rounds: a way of four tasks, long enough for a stretch with its detour.
  l.stamina = { size: missions < 2 ? 2 : 4, round: null, log: [] };
  return l;
};
const mission = (missions, seed, want = () => true) => {
  for (let s = seed; s < seed + 500; s++) {
    const m = generateMission({
      template,
      regions,
      learner: learnerAt(missions),
      catalog,
      skills,
      seed: s,
      age: 6,
      day: DAY,
    });
    if (want(m)) return m;
  }
  throw new Error('no such mission');
};
/** A first round: two villages on the way, both closed, no bridge and no detour. */
const small = () => mission(0, 1);
/** The first village: on the only way in, next to the start. */
const firstVillage = (m) =>
  m.nodes.find(
    (n) =>
      n.id ===
      m.edges.find((e) => e.from === m.start || e.to === m.start)[
        m.edges.find((e) => e.from === m.start).from === m.start ? 'to' : 'from'
      ],
  );
/** A round whose stretch is a bridge, with the detour round it. */
const withBridge = () =>
  mission(2, 1, (m) =>
    m.choices.some((ch) => m.edges.some((e) => e.type === 'bridge' && e.obstacle.taskId === ch.short.taskId)),
  );
/** Plays the obstacle the round is at: solve it and take the slide. */
const solveHere = (round) => {
  expect(round.phase).toBe('obstacle');
  const result = round.solve();
  expect(round.rewarded()).toBe(true);
  return result;
};
const go = (round, target) => {
  const route = round.walkTo(target);
  expect(route, `walk to ${target}`).not.toBeNull();
  round.arrive();
  return route;
};
/** Walks to a place, solving every obstacle that stands before it. */
const reach = (round, id) => {
  for (let k = 0; k < 12 && round.at !== id; k++) {
    if (round.walkTo(id)) round.arrive();
    if (round.phase === 'obstacle') solveHere(round);
  }
  expect(round.at).toBe(id);
};
/** Walks on towards the goal, solving every obstacle on the way; stops while the last one's slide plays. */
const solveToHome = (round) => {
  for (let i = 0; i < 20; i++) {
    go(round, round.mission.goal);
    if (round.phase !== 'obstacle') continue;
    round.solve();
    if (round.isLast()) return;
    round.rewarded();
  }
};

describe('a round has one state', () => {
  it('starts fresh: at the start, in the intro, nothing solved', () => {
    const m = small();
    const round = new Round(m);
    expect(round).toMatchObject({ phase: 'intro', at: m.start, route: null, active: null, results: [] });
    expect(round.solved.size).toBe(0);
    expect(PHASES).toContain(round.phase);
    // A second round on the same mission shares nothing with the first.
    round.begin();
    go(round, m.goal);
    solveHere(round);
    expect(new Round(m).solved.size).toBe(0);
    expect(new Round(m).phase).toBe('intro');
  });

  it('the playground is a dead end: the child walks there and back any time, and nothing is counted', () => {
    for (const m of [small(), withBridge()]) {
      const round = new Round(m);
      round.begin();
      const playground = m.nodes.find((n) => n.type === 'playground').id;
      const way = m.edges.find((e) => e.from === playground || e.to === playground);
      const fork = way.from === playground ? way.to : way.from;
      expect(round.play()).toBe(false); // not there yet
      // The playground hangs off the fork after the second last task: everything before it is solved first.
      reach(round, fork);
      const solved = round.results.length;
      expect(Object.keys(m.tasks).length - solved).toBeGreaterThanOrEqual(1);
      const route = go(round, playground);
      expect(route.then).toBeNull();
      expect(round.phase).toBe('map');
      expect(round.atPlayground()).toBe(true);
      expect(round.play()).toBe(true);
      expect(round.phase).toBe('games');
      expect(round.walkTo(m.goal)).toBeNull(); // no walking while the games are open
      expect(round.played()).toBe(true);
      expect(round.played()).toBe(false);
      expect(round.wayHome()).toBeNull(); // the way home still needs the last task
      // On to the last village: the way leads back past the fork.
      const on = go(round, m.goal);
      expect(on.path.slice(0, 2)).toEqual([playground, fork]);
      expect(round.phase).toBe('obstacle');
      expect(round.results).toHaveLength(solved); // the games count for nothing
    }
  });

  it('plays the smallest round from the greeting to the end', () => {
    const m = small();
    const village = firstVillage(m);
    const round = new Round(m);
    const seen = [round.phase];
    const step = (fn) => {
      const out = fn();
      seen.push(round.phase);
      return out;
    };
    step(() => round.begin());
    const route = step(() => round.walkTo(m.goal));
    expect(route.path).toEqual([m.start, village.id]); // it stops in front of the closed door
    expect([
      'door',
      'flash',
      'funnels',
      'sorter',
      'scale',
      'lockers',
      'change',
      'gate',
      'knock',
      'plugs',
      'train',
      'lift',
      'eggs',
      'jars',
    ]).toContain(route.then.obstacle.kind);
    step(() => round.arrive());
    expect(round.at).toBe(village.id);
    expect(round.active.task).toBe(m.tasks[village.obstacles[0].taskId]);
    step(() => round.solve());
    step(() => round.rewarded());
    // Every village is closed: the last village comes next.
    for (let k = 0; k < 1; k++) {
      step(() => round.walkTo(m.goal));
      step(() => round.arrive());
      step(() => round.solve());
      step(() => round.rewarded());
    }
    const home = step(() => round.runHome());
    expect(home.at(-1)).toBe(m.goal);
    step(() => round.arriveHome());
    const play = ['walking', 'obstacle', 'reward', 'map'];
    expect(seen).toEqual(['intro', 'map', ...play, ...play, 'home', 'end']);
    expect(round.at).toBe(m.goal);
    expect(round.results).toHaveLength(2);
  });

  it('a step that does not fit the phase changes nothing', () => {
    const m = small();
    const round = new Round(m);
    const frozen = () =>
      JSON.stringify({ phase: round.phase, at: round.at, solved: [...round.solved], results: round.results });
    const nothingHappens = (calls) => {
      const before = frozen();
      for (const call of calls) expect(call()).toBeFalsy();
      expect(frozen()).toBe(before);
    };
    const all = {
      begin: () => round.begin(),
      walkTo: () => round.walkTo(m.goal),
      arrive: () => round.arrive(),
      mistake: () => round.mistake(),
      helped: () => round.helped(HELP.HINT),
      solve: () => round.solve(),
      leave: () => round.leave(),
      rewarded: () => round.rewarded(),
      runHome: () => round.runHome(),
      arriveHome: () => round.arriveHome(),
    };
    const except = (...names) =>
      Object.entries(all)
        .filter(([k]) => !names.includes(k))
        .map(([, fn]) => fn);

    nothingHappens(except('begin')); // intro: no tapping yet
    round.begin();
    nothingHappens(except('walkTo')); // map: the way home is not free yet
    round.walkTo(m.goal);
    nothingHappens(except('arrive')); // walking: a second tap does not start a second walk
    round.arrive();
    nothingHappens(except('mistake', 'helped', 'solve', 'leave'));
    round.solve();
    nothingHappens(except('rewarded')); // sliding: a second "solved" does not count twice
    round.rewarded();
    solveToHome(round);
    round.rewarded();
    round.runHome();
    nothingHappens(except('arriveHome'));
    round.arriveHome();
    nothingHappens(Object.values(all)); // the end is the end
    expect(round.results).toHaveLength(2);
  });
});

describe('walking', () => {
  it('tapping a village with a closed door leads to the door', () => {
    const m = small();
    const village = firstVillage(m);
    const round = new Round(m);
    round.begin();
    const route = round.walkTo(village.id);
    expect(route.path.at(-1)).toBe(village.id);
    expect(route.then).toMatchObject({ obstacle: village.obstacles[0], to: village.id });
  });

  it('tapping the own place does nothing; walking back is always possible', () => {
    const m = small();
    const village = firstVillage(m);
    const round = new Round(m);
    round.begin();
    expect(round.walkTo(m.start)).toBeNull();
    expect(round.phase).toBe('map');
    go(round, village.id);
    // Only looked and left again: nothing was tried, so nothing is recorded.
    expect(round.leave()).toBeNull();
    expect(round.results).toEqual([]);
    expect(go(round, m.start)).toEqual({ path: [village.id, m.start], then: null });
    expect(round).toMatchObject({ phase: 'map', at: m.start });
  });

  it('a bridge opens from the near bank and the child lands on the far bank', () => {
    const m = withBridge();
    const bridge = m.edges.find((e) => e.type === 'bridge');
    const round = new Round(m);
    round.begin();
    reach(round, bridge.from);
    const route = go(round, bridge.to);
    expect(route.path.at(-1)).toBe(bridge.from);
    expect(route.then).toMatchObject({ obstacle: bridge.obstacle, edge: bridge.id, to: bridge.to });
    expect(round.active.edge).toBe(bridge.id);
    solveHere(round);
    expect(round.at).toBe(bridge.to);
  });

  it('a bridge opens from the far bank too: tapped from there, it leads back over', () => {
    const m = withBridge();
    const bridge = m.edges.find((e) => e.type === 'bridge' && e.obstacle.taskId === m.choices[0].short.taskId);
    const round = new Round(m);
    round.begin();
    // Round over the detour to the far bank; the bridge stays closed.
    for (const id of m.choices[0].detour.nodes) reach(round, id);
    expect(round.at).toBe(bridge.to);
    expect(round.solved.has(bridge.obstacle.taskId)).toBe(false);
    const route = round.walkToBridge(bridge.id);
    expect(route).toEqual({ path: [bridge.to], then: { obstacle: bridge.obstacle, edge: bridge.id, to: bridge.from } });
    round.arrive();
    solveHere(round);
    expect(round.at).toBe(bridge.from);
    // Open now: a tap on it simply crosses.
    expect(round.walkToBridge(bridge.id)).toEqual({ path: [bridge.from, bridge.to], then: null });
  });

  it('a tapped bridge is reached from the nearer bank', () => {
    const m = withBridge();
    const bridge = m.edges.find((e) => e.type === 'bridge');
    const round = new Round(m);
    round.begin();
    reach(round, bridge.from);
    const route = round.walkToBridge(bridge.id);
    expect(route.path.at(-1)).toBe(bridge.from);
    expect(route.then.to).toBe(bridge.to);
    expect(round.walkToBridge('nothing')).toBeNull();
  });

  it('a closed village can be left the way the child came, and no other way', () => {
    // A round where the child walks into a village it may go round.
    const m = mission(
      5,
      1,
      (x) => x.choices.length && x.nodes.some((n) => n.id === x.choices[0].detour.nodes[1] && n.obstacles.length),
    );
    const ch = m.choices[0];
    const round = new Round(m);
    round.begin();
    const [crossing, side] = ch.detour.nodes;
    // Through the first village, if it has a task.
    for (let i = 0; i < 5 && round.at !== crossing; i++) {
      round.walkTo(crossing);
      round.arrive();
      if (round.phase === 'obstacle') solveHere(round);
    }
    expect(round.at).toBe(crossing);
    go(round, side);
    expect(round.phase).toBe('obstacle');
    expect(round.at).toBe(side);
    expect(round.canAvoid()).toBe(true);
    round.leave();
    // On past the village: its obstacle comes again.
    const on = round.walkTo(ch.detour.nodes[2]);
    expect(on.path).toEqual([side]);
    expect(on.then.to).toBe(side);
    round.arrive();
    round.leave();
    // Back out the way it came in.
    expect(round.walkTo(crossing)).toEqual({ path: [side, crossing], then: null });
  });

  it('what is open stays open, in both directions', () => {
    const m = small();
    const round = new Round(m);
    round.begin();
    solveToHome(round);
    round.rewarded();
    go(round, m.start);
    expect(round.at).toBe(m.start);
    const again = round.walkTo(m.goal);
    expect(again.then).toBeNull();
    expect(again.path.slice(0, 2)).toEqual([m.start, firstVillage(m).id]);
    expect(again.path.at(-1)).toBe(m.goal);
  });
});

describe('the way home', () => {
  it('is free only when nothing is left between the child and the goal', () => {
    const m = small();
    const round = new Round(m);
    round.begin();
    expect(round.wayHome()).toBeNull();
    expect(round.runHome()).toBeNull();
    go(round, m.goal);
    expect(round.wayHome()).toBeNull(); // in front of the closed door
    solveHere(round);
    expect(round.wayHome()).toBeNull(); // the island and the last village are still closed
    solveToHome(round);
    round.rewarded();
    expect(round.wayHome()).not.toBeNull();
  });

  it('knows when the solved obstacle was the last one: its slide lands at the ice-cream cart', () => {
    const m = small();
    const round = new Round(m);
    round.begin();
    expect(round.isLast()).toBe(false);
    go(round, m.goal);
    expect(round.isLast()).toBe(false); // not solved yet
    round.solve();
    expect(round.isLast()).toBe(false); // the first of three
    round.rewarded();
    solveToHome(round);
    expect(round.isLast()).toBe(true);
    round.rewarded();
    expect(round.isLast()).toBe(false); // only while the slide plays
  });

  it('only the last obstacle on the way leads to the ice-cream cart', () => {
    for (let seed = 0; seed < 60; seed++) {
      const m = generateMission({
        template,
        regions,
        learner: learnerAt(seed % 12),
        catalog,
        skills,
        seed,
        age: 4 + (seed % 3),
        day: DAY,
      });
      const round = new Round(m);
      round.begin();
      let lasts = 0;
      let solved = 0;
      for (let steps = 0; !round.runHome(); steps++) {
        expect(steps).toBeLessThan(40);
        round.walkTo(m.goal);
        round.arrive();
        if (round.phase !== 'obstacle') continue;
        round.solve();
        solved += 1;
        if (round.isLast()) lasts += 1;
        round.rewarded();
      }
      expect(lasts, `seed ${seed}`).toBe(1);
      expect(solved).toBeGreaterThanOrEqual(1);
    }
  });

  it('every generated round can be played to the end, over the short ways and over the detours', () => {
    for (let seed = 0; seed < 120; seed++) {
      for (const detours of [false, true]) {
        const m = generateMission({
          template,
          regions,
          learner: learnerAt(seed % 12),
          catalog,
          skills,
          seed,
          age: 4 + (seed % 3),
          day: DAY,
        });
        const round = new Round(m);
        round.begin();
        for (let steps = 0; !round.runHome(); steps++) {
          expect(steps, `seed ${seed}: the round goes on`).toBeLessThan(40);
          round.walkTo(m.goal);
          round.arrive();
          if (round.phase !== 'obstacle') continue;
          const choice = detours && m.choices.find((c) => c.short.taskId === round.active.task.id);
          if (!choice) {
            solveHere(round);
            continue;
          }
          // Not this one: after a wrong answer leave it and go round, solving what stands on the detour.
          round.mistake();
          round.leave();
          for (const id of choice.detour.nodes) {
            if (round.walkTo(id)) round.arrive();
            if (round.phase === 'obstacle') solveHere(round);
          }
          expect(round.at).toBe(choice.join);
        }
        expect(round.arriveHome()).toBe(true);
        expect(round.phase, `seed ${seed}`).toBe('end');
        // Round the short task costs more tasks than over it. Both detours go round the same short task.
        const solved = round.results.filter((r) => r.solved).length;
        if (detours && m.choices.length) expect(solved).toBeGreaterThan(m.minTasks);
        else expect(solved).toBe(m.minTasks);
        expect(round.results.filter((r) => !r.solved)).toHaveLength(detours && m.choices.length ? 1 : 0);
      }
    }
  });
});

describe('what the learner model gets', () => {
  it('one result per task, with the mistakes and the highest help', () => {
    const m = small();
    const task = Object.values(m.tasks)[0];
    const round = new Round(m);
    round.begin();
    go(round, m.goal);
    round.mistake();
    round.helped(HELP.TRY);
    round.helped(HELP.HINT);
    round.mistake();
    expect(round.solve()).toEqual({
      skill: task.skill,
      taskType: task.type,
      difficulty: task.difficulty,
      role: task.role,
      eased: task.eased,
      review: false,
      solved: true,
      mistakes: 2,
      maxHelp: HELP.TRY,
      seconds: 0,
      obstacle: task.obstacle,
      guess: task.guess ?? 0,
      key: task.key,
    });
    expect(round.results).toHaveLength(1);
  });

  it('leaving an obstacle counts as taking another way, and it can be tried again', () => {
    const m = small();
    const round = new Round(m);
    round.begin();
    go(round, m.goal);
    round.mistake();
    expect(round.leave()).toMatchObject({ solved: false, mistakes: 1, maxHelp: HELP.AVOID });
    expect(round).toMatchObject({ phase: 'map', active: null });
    go(round, m.goal);
    expect(round.active).toMatchObject({ mistakes: 0, maxHelp: HELP.NONE });
    solveHere(round);
    expect(round.results.map((r) => r.solved)).toEqual([false, true]);
  });
});

describe('each task is passed on right away', () => {
  it('onResult gets each result as soon as the task is finished', () => {
    const m = small();
    const got = [];
    const round = new Round(m, { onResult: (r) => got.push(r) });
    round.begin();
    go(round, m.goal);
    round.mistake();
    const left = round.leave();
    expect(got).toEqual([left]);
    go(round, m.goal);
    const solved = round.solve();
    expect(got).toEqual([left, solved]);
  });

  it('the first task tried at a choice tells the way the child chose, and only that one', () => {
    const m = withBridge();
    const choice = m.choices[0];
    // The short way first: tried, left, then the detour.
    const round = new Round(m);
    round.begin();
    reach(round, choice.crossing);
    const bridge = m.edges.find((e) => e.obstacle?.taskId === choice.short.taskId);
    round.walkToBridge(bridge.id);
    round.arrive();
    round.mistake();
    expect(round.leave().route).toBe('short');
    for (const id of choice.detour.nodes) {
      if (round.walkTo(id)) round.arrive();
      if (round.phase === 'obstacle') expect(solveHere(round).route).toBeUndefined();
    }
    // The detour first.
    const other = new Round(m);
    other.begin();
    reach(other, choice.crossing);
    for (const id of choice.detour.nodes) {
      if (other.walkTo(id)) other.arrive();
      if (other.phase === 'obstacle') break;
    }
    expect(choice.detour.taskIds).toContain(other.active.task.id);
    expect(solveHere(other).route).toBe('detour');
  });
});

describe('another way', () => {
  it('a round with one village has no way around it', () => {
    const round = new Round(small());
    round.begin();
    expect(round.canAvoid()).toBe(false); // not at an obstacle
    go(round, round.mission.goal);
    expect(round.phase).toBe('obstacle');
    expect(round.canAvoid()).toBe(false);
  });

  it('at a choice, each of the two ways can be left for the other', () => {
    const m = withBridge();
    const round = new Round(m);
    round.begin();
    let seen = 0;
    for (let i = 0; i < 20 && round.phase !== 'end'; i++) {
      if (round.phase === 'map') {
        if (round.runHome()) break;
        const next = round.graph.findPath(round.at, m.goal, { solved: round.solved })[1];
        go(round, next);
      }
      if (round.phase === 'obstacle') {
        const choice = m.choices.find(
          (c) => c.short.taskId === round.active.task.id || c.detour.taskIds.includes(round.active.task.id),
        );
        expect(round.canAvoid()).toBe(Boolean(choice));
        if (choice) seen += 1;
        solveHere(round);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('where the way goes on (the friend shows it after a pause)', () => {
  it('names the next place, both ways at a fork, and never a way back or the playground', () => {
    let forks = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const m = mission(seed % 2 ? 2 : 0, seed * 7);
      const type = (id) => m.nodes.find((n) => n.id === id).type;
      const round = new Round(m);
      expect(round.waysOn()).toEqual([]); // the greeting still plays
      round.begin();
      for (let i = 0; i < 30 && !round.wayHome(); i++) {
        if (round.phase === 'obstacle') {
          solveHere(round);
          continue;
        }
        const here = round.at;
        const ways = round.waysOn();
        expect(ways[0]).toBe(round.graph.findPath(here, m.goal, { solved: round.solved })[1]);
        expect(ways.map(type)).not.toContain('playground');
        for (const id of ways.slice(1)) {
          expect(m.nodes.find((n) => n.id === id).x).toBeGreaterThan(m.nodes.find((n) => n.id === here).x);
          expect(round.graph.findPath(id, m.goal, { solved: round.solved })).not.toContain(here);
        }
        if (ways.length > 1) forks += 1;
        go(round, ways.at(-1)); // the other way at a fork leads home too
      }
      expect(round.wayHome()).not.toBeNull();
    }
    expect(forks).toBeGreaterThan(0);
  });

  it('is the village itself while its task is open', () => {
    const m = small();
    const round = new Round(m);
    round.begin();
    const village = firstVillage(m).id;
    go(round, village);
    round.leave();
    expect(round.at).toBe(village);
    expect(round.waysOn()).toEqual([village]);
  });
});

describe('the playground', () => {
  /** A round whose child stands at the playground, everything solved on the way. */
  const atTheTent = () => {
    const m = small();
    const round = new Round(m);
    round.begin();
    const tent = m.nodes.find((n) => n.type === 'playground').id;
    for (let guard = 0; round.at !== tent && guard < 20; guard++) {
      go(round, tent);
      if (round.phase === 'obstacle') solveHere(round);
    }
    expect(round.at).toBe(tent);
    return round;
  };

  it('lets the child play two games in a round, over all visits, then stays shut', () => {
    expect(PLAYGROUND_GAMES).toBe(2);
    const round = atTheTent();
    expect(round.play()).toBe(true);
    expect(round.gameBegun()).toBe(true);
    expect(round.gamesLeft()).toBe(1);
    round.played();
    expect(round.play()).toBe(true); // out and in again: one game is left, not two
    expect(round.gameBegun()).toBe(true);
    expect(round.gameBegun()).toBe(false);
    expect(round.gamesLeft()).toBe(0);
    round.played();
    expect(round.play()).toBe(false);
    expect(round.phase).toBe('map');
  });

  it('counts a game only once it began: looking in costs nothing', () => {
    const round = atTheTent();
    for (let k = 0; k < 5; k++) {
      expect(round.play()).toBe(true);
      round.played();
    }
    expect(round.gamesLeft()).toBe(2);
    expect(round.gameBegun()).toBe(false); // not at the games
  });
});
