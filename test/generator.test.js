import { describe, it, expect } from 'vitest';
import { generateMission, validateMission, minTasks, easedFor, WAY, WAY_MIN, WAY_MAX } from '../src/core/generator.js';
import { maxSize } from '../src/core/stamina.js';
import { createLearner } from '../src/core/learner.js';
import { Graph } from '../src/core/graph.js';
import { createCatalog } from '../src/core/catalog.js';
import { dayNumber, recordTask } from '../src/core/learner.js';
import { content } from '../src/content.js';
import { matchAmount } from '../src/tasks/amounts/logic.js';
import { patternRow } from '../src/tasks/pattern-row/logic.js';
import obstacles from '../src/data/obstacles.json';
import playthings from '../src/data/playthings.json';
import template from '../src/data/missions/piko-lost.json';
import skills from '../src/data/skills.json';
import meadow from '../src/data/regions/meadow.json';
import forest from '../src/data/regions/forest.json';

const regions = { meadow, forest };
// Two skills only, so the rules can be checked exactly: counting at the door, patterns on the planks.
const catalog = createCatalog({ obstacles, playthings, taskTypes: [matchAmount, patternRow] });
const DAY = dayNumber(new Date(2026, 0, 10));
const gen = (learner, seed = 1, age, day = DAY) =>
  generateMission({ template, regions, learner, catalog, skills, seed, age, day });

// The round size is measured in play (stamina.js); here it is set as a child of that experience would have it.
const learnerAt = (missions, levels = {}, size = missions >= 10 ? 5 : missions >= 4 ? 4 : missions >= 2 ? 3 : 2) => {
  const l = createLearner(skills);
  l.missionsCompleted = missions;
  l.stamina.size = size;
  for (const [k, v] of Object.entries(levels)) l.skills[k].level = v;
  return l;
};
/** The size of a round is the number of tasks on the way: what the child has grown into, at most what its age allows; the first rounds are the smallest. */
const expectedSize = (missions, size, age) =>
  missions < template.choiceFrom ? WAY_MIN : Math.max(WAY_MIN, Math.min(size, maxSize(template, age), WAY_MAX));
const many = (fn, n = 200) => {
  for (let seed = 0; seed < n; seed++) fn(seed);
};

describe('mission generator', () => {
  it('closes every village, from the very first round: two villages, no bridge, no detour', () => {
    many((seed) => {
      const m = gen(learnerAt(0), seed);
      const villages = m.nodes.filter((n) => n.type === 'village');
      expect(villages).toHaveLength(2);
      for (const n of villages) expect(n.obstacles.length, n.id).toBe(1);
      expect(m.edges.some((e) => e.type === 'bridge')).toBe(false);
      expect(m.size).toBe(WAY_MIN);
      expect(m.choices).toHaveLength(0);
    }, 30);
    // Whatever the size: a village always holds a task.
    many((seed) => {
      const m = gen(learnerAt(seed % 12, { count: 2, pattern: 2 }, 2 + (seed % 6)), seed, 6);
      for (const n of m.nodes.filter((x) => x.type === 'village'))
        expect(n.obstacles.length, n.id).toBeGreaterThanOrEqual(1);
    }, 120);
  });

  it('has the size measured in play, from two tasks to seven, at most what the age allows', () => {
    for (const size of [2, 3, 4, 5, 6, 7])
      for (const age of [4, 5, 6, undefined])
        many((seed) => {
          const m = gen(learnerAt(5, {}, size), seed, age);
          expect(m.size, `size ${size}, age ${age}`).toBe(expectedSize(5, size, age));
        }, 10);
    expect([4, 5, 6].map((age) => maxSize(template, age))).toEqual([5, 6, 7]);
    expect([WAY_MIN, WAY_MAX]).toEqual([2, 7]);
    // The first rounds are the smallest, whatever the size.
    many((seed) => expect(gen(learnerAt(1, {}, 7), seed, 6).size).toBe(2), 10);
    // From three tasks on the way can split: over the stretch, or round it.
    expect(gen(learnerAt(2)).choices).toHaveLength(1);
  });

  it('makes an eased task easier for every task type', () => {
    expect(easedFor(matchAmount, 3, true)).toEqual({ difficulty: 3, eased: true }); // makes its own smaller numbers
    expect(easedFor(patternRow, 3, true)).toEqual({ difficulty: 2, eased: true }); // played at the level below
    expect(easedFor(patternRow, 1, true)).toEqual({ difficulty: 1, eased: true });
    expect(easedFor(patternRow, 3, false)).toEqual({ difficulty: 3, eased: false });
  });

  it('every child starts with the smallest round, whatever its age', () => {
    for (const age of [4, 5, 6]) many((seed) => expect(gen(createLearner(skills), seed, age).size).toBe(2), 10);
  });

  it('every generated round is valid: fewer places on the short route, nothing overlaps', () => {
    for (const missions of [0, 2, 4, 7, 10, 20])
      many((seed) => {
        const m = gen(learnerAt(missions, { count: (seed % 3) + 1, pattern: ((seed + 1) % 3) + 1 }), seed);
        expect(validateMission(m), `missions ${missions}, seed ${seed}`).toEqual([]);
      });
  }, 30000); // 1200 rounds of eleven tasks each: slow on a busy machine

  it('the short route has fewer places than the detour, and the detour an easier task', () => {
    many((seed) => {
      const m = gen(learnerAt(7, { count: 3, pattern: 3 }), seed);
      for (const ch of m.choices) {
        expect(ch.detour.nodes.length - ch.short.nodes.length).toBeGreaterThanOrEqual(1);
        for (const t of ch.detour.taskIds)
          expect(m.tasks[t].difficulty).toBeLessThan(m.tasks[ch.short.taskId].difficulty);
      }
    });
  });

  it('the short route is a stretch: a little harder than the child, or a new skill', () => {
    many((seed) => {
      const l = learnerAt(7, { count: 2, pattern: 1 });
      l.skills.count.attempts = 3; // count is known, pattern still new
      const m = gen(l, seed);
      for (const ch of m.choices) {
        const t = m.tasks[ch.short.taskId];
        expect(t.role).toBe('stretch');
        if (t.skill === 'count') expect(t.difficulty).toBe(3);
        else expect(l.skills[t.skill].attempts).toBe(0);
        for (const id of ch.detour.taskIds) {
          expect(m.tasks[id].role).toBe('easy');
          expect(m.tasks[id].difficulty).toBeLessThanOrEqual(l.skills[m.tasks[id].skill].level);
        }
      }
      for (const t of Object.values(m.tasks).filter((x) => x.role === 'village'))
        expect(t.difficulty).toBe(l.skills[t.skill].level);
    }, 100);
  });

  it('every round is valid when one skill is at its top level and another is new', () => {
    for (const age of [4, 6])
      many((seed) => {
        const l = learnerAt(10, { count: 5 });
        l.skills.count.attempts = 5;
        const m = gen(l, seed, age);
        expect(m.size).toBe(expectedSize(10, 5, age));
        expect(validateMission(m)).toEqual([]);
      }, 50);
  });

  it('the round size is the least number of tasks to the goal, and the detour costs more tasks', () => {
    for (const missions of [0, 2, 4, 7, 10])
      for (const age of [4, 5, 6])
        many((seed) => {
          const m = gen(learnerAt(missions), seed, age);
          expect(m.minTasks).toBe(minTasks(m));
          expect(m.minTasks).toBe(m.size);
          expect(m.minTasks).toBe(expectedSize(missions, learnerAt(missions).stamina.size, age));
          for (const ch of m.choices) {
            // Every way round the stretch costs more than the way over it. Between the two ends
            // the short way holds one task: the stretch (the ends count on both ways).
            const short = minTasks(m, ch.crossing, ch.join);
            const ends = [ch.crossing, ch.join].filter(
              (id) => m.nodes.find((n) => n.id === id).obstacles?.length,
            ).length;
            expect(short - ends).toBe(1);
            expect(minTasks(m, ch.crossing, ch.join, ch.short.taskId)).toBeGreaterThan(short);
            expect(ch.detour.taskIds.length).toBeGreaterThanOrEqual(2);
          }
        }, 20);
  });

  it('the graph agrees: avoiding the short task leads over the detour with more places', () => {
    many((seed) => {
      const m = gen(learnerAt(4), seed);
      const g = new Graph(m);
      const all = new Set(Object.keys(m.tasks));
      for (const ch of m.choices) {
        const viaShort = g.findPath(ch.crossing, ch.join, { solved: all });
        const viaDetour = g.findPath(ch.crossing, ch.join, { solved: all, avoidTask: ch.short.taskId });
        expect(viaShort).toEqual(ch.short.nodes);
        // Round the top or round the bottom of the ring: either is a detour.
        expect(m.choices.map((c) => c.detour.nodes)).toContainEqual(viaDetour);
        expect(viaShort.length).toBeLessThan(viaDetour.length);
      }
    }, 100);
  });

  it('validateMission catches a broken rule', () => {
    const m = gen(learnerAt(2), 3);
    const ch = m.choices[0];
    ch.detour.nodes = ch.short.nodes.slice(); // pretend the detour is as short
    expect(validateMission(m).some((p) => p.includes('fewer places'))).toBe(true);
    const m2 = gen(learnerAt(2), 3);
    m2.choices[0].detour.taskIds = m2.choices[0].detour.taskIds.slice(0, 1); // detour as cheap as the short route
    expect(validateMission(m2).some((p) => p.includes('more tasks'))).toBe(true);
  });

  it('is deterministic per seed and serialisable', () => {
    const l = learnerAt(7);
    expect(gen(l, 42)).toEqual(gen(l, 42));
    expect(JSON.parse(JSON.stringify(gen(l, 42)))).toEqual(gen(l, 42));
  });

  it('the goal is unreachable until tasks are solved, then reachable', () => {
    many((seed) => {
      const m = gen(learnerAt(seed % 12), seed);
      const g = new Graph(m);
      const path = g.findPath(m.start, m.goal);
      expect(g.walkable(path, new Set()).blockedBy).not.toBeNull();
      const all = new Set(Object.keys(m.tasks));
      expect(g.walkable(g.findPath(m.start, m.goal, { solved: all }), all).blockedBy).toBeNull();
    }, 60);
  });
});

describe('the way', () => {
  const sized = (seed) => gen(learnerAt(seed % 12, { count: 2, pattern: 2 }, 2 + (seed % 6)), seed, 6);

  it('is one way of villages from the signpost to the shop; the first and the last lie on the only way in and out', () => {
    many((seed) => {
      const m = sized(seed);
      const ways = (id) =>
        m.edges.filter((e) => e.from === id || e.to === id).map((e) => (e.from === id ? e.to : e.from));
      expect(ways(m.start)).toHaveLength(1);
      expect(ways(m.goal)).toHaveLength(1);
      const [first] = ways(m.start);
      const [last] = ways(m.goal);
      expect(m.nodes.find((n) => n.id === first).type).toBe('village');
      expect(m.nodes.find((n) => n.id === last).type).toBe('village');
      // As many tasks on the way as the round is big; a detour adds two easy villages, a bridge takes a village's place.
      const bridges = m.edges.filter((e) => e.type === 'bridge').length;
      expect(m.nodes.filter((n) => n.type === 'village')).toHaveLength(m.size - bridges + 2 * m.choices.length);
      expect(Object.keys(m.tasks)).toHaveLength(m.size + 2 * m.choices.length);
    }, 120);
  });

  it('grows long, not wide: only a detour round a stretch and the playground lie off the way', () => {
    const sizes = new Set();
    many((seed) => {
      const m = sized(seed);
      sizes.add(m.size);
      expect(m.choices.length).toBeLessThanOrEqual(1);
      const stretch = Object.values(m.tasks).filter((t) => t.role === 'stretch');
      // A second way only where it is needed: round the one task that stretches the child.
      expect(m.choices).toHaveLength(stretch.length);
      const off = m.nodes.filter((n) => Math.abs(n.y) > 1);
      const detour = m.choices.flatMap((ch) => ch.detour.nodes.slice(1, -1));
      expect(off.map((n) => n.id).sort()).toEqual([...detour, 'playground'].sort());
      for (const n of m.nodes) expect(Math.abs(n.y)).toBeLessThanOrEqual(WAY.detour + 0.2);
      for (const ch of m.choices) {
        expect(ch.detour.taskIds).toHaveLength(2);
        for (const t of ch.detour.taskIds) expect(m.tasks[t].role).toBe('easy');
        // Never round the first or the last task.
        expect(m.edges.some((e) => e.from === m.start && e.to === ch.short.nodes[1])).toBe(false);
        expect(m.tasks[ch.short.taskId].at).not.toBe(m.edges.find((e) => e.to === m.goal).from);
      }
    }, 240);
    expect([...sizes].sort()).toEqual([2, 3, 4, 5, 6, 7]);
  });

  it('has the playground: a dead end off the fork after the second last task and before the last', () => {
    many((seed) => {
      const m = sized(seed);
      const playground = m.nodes.filter((n) => n.type === 'playground');
      expect(playground).toHaveLength(1);
      expect(Math.abs(playground[0].y)).toBe(WAY.playground);
      const ways = m.edges.filter((e) => e.from === playground[0].id || e.to === playground[0].id);
      expect(ways).toHaveLength(1);
      const fork = m.nodes.find((n) => n.type === 'junction');
      expect([ways[0].from, ways[0].to]).toContain(fork.id);
      expect(ways[0].requires).toEqual([]);
      expect(ways[0].type).toBe('path');
      // From the fork the shop is one task away, the last one; to the fork all the others.
      const last = m.edges.find((e) => e.to === m.goal).from;
      expect(m.edges.some((e) => e.from === fork.id && e.to === last)).toBe(true);
      expect(minTasks(m, fork.id, m.goal)).toBe(1);
      expect(minTasks(m, m.start, fork.id)).toBe(m.size - 1);
      // The playground lies on the other side than the detour.
      for (const ch of m.choices)
        expect(Math.sign(m.nodes.find((n) => n.id === ch.detour.nodes[1]).y)).toBe(-Math.sign(playground[0].y));
    }, 120);
  });

  it('every village with a task locks all of its ways, so no way leads past it', () => {
    many((seed) => {
      const m = gen(learnerAt(seed % 12, { count: 2, pattern: 2 }), seed, 6);
      for (const n of m.nodes.filter((x) => x.type === 'village'))
        for (const e of m.edges.filter((x) => x.from === n.id || x.to === n.id))
          for (const o of n.obstacles) expect(e.requires).toContain(o.taskId);
    }, 60);
  });

  it('the largest round holds seven tasks on the way, and a task in every village', () => {
    many((seed) => {
      const m = gen(learnerAt(10, { count: 2, pattern: 2 }, 7), seed, 6);
      expect(m.size).toBe(WAY_MAX);
      for (const n of m.nodes.filter((x) => x.type === 'village')) expect(n.obstacles.length).toBeGreaterThanOrEqual(1);
    }, 30);
  });
});

describe('the size of a round', () => {
  const node = (id) => ({ id });
  const edge = (from, to, requires) => ({ id: `${from}-${to}`, from, to, requires });
  it('counts a task once, however many ways it locks', () => {
    const m = {
      start: 's',
      goal: 'g',
      nodes: ['s', 'a', 'b', 'g'].map(node),
      edges: [edge('s', 'a', ['x', 'y']), edge('a', 'g', ['x']), edge('s', 'b', ['z']), edge('b', 'g', ['w', 'v'])],
    };
    expect(minTasks(m)).toBe(2);
  });
  it('keeps the dearer way to a place when its tasks open the rest', () => {
    // To m: over p costs {p}, over q costs {q, r}. From m to the goal needs q and r.
    // Over p: {p, q, r} = 3. Over q: {q, r} = 2.
    const m = {
      start: 's',
      goal: 'g',
      nodes: ['s', 'p', 'q', 'm', 'g'].map(node),
      edges: [
        edge('s', 'p', ['p']),
        edge('p', 'm', []),
        edge('s', 'q', ['q', 'r']),
        edge('q', 'm', []),
        edge('m', 'g', ['q', 'r']),
      ],
    };
    expect(minTasks(m)).toBe(2);
  });
  it('a goal that cannot be reached costs Infinity', () => {
    expect(minTasks({ start: 's', goal: 'g', nodes: [node('s'), node('g')], edges: [] })).toBe(Infinity);
  });
});

describe('nodes, obstacles and playthings', () => {
  it('a village holds its obstacle, a bridge is one; each has a task it can carry and a slide behind it', () => {
    const kinds = { node: new Set(), bridge: new Set() };
    many((seed) => {
      const m = gen(learnerAt(10, { count: 2, pattern: 2 }), seed);
      const found = [];
      for (const n of m.nodes) {
        // Every village holds a task: every door is closed.
        if (n.type === 'village') expect(n.obstacles.length).toBeGreaterThanOrEqual(1);
        else expect(n.obstacles).toBeUndefined();
        for (const o of n.obstacles ?? []) found.push(['node', o, n.id]);
      }
      for (const e of m.edges) {
        expect(Boolean(e.obstacle)).toBe(e.type === 'bridge');
        if (e.obstacle) found.push(['bridge', e.obstacle, e.id]);
      }
      expect(found.map(([, o]) => o.taskId).sort()).toEqual(Object.keys(m.tasks).sort());
      for (const [at, o, where] of found) {
        const t = m.tasks[o.taskId];
        expect(obstacles[o.kind].at).toBe(at);
        expect(t.obstacle).toBe(o.kind);
        expect(t.at).toBe(where);
        expect(catalog.taskType(t.type).obstacles).toContain(o.kind);
        expect(o.reward).toBe('slide');
        expect(playthings.slide.kinds).toContain(o.slide);
        kinds[at].add(`${o.kind}:${t.type}`);
      }
    });
    // Amounts belong in the villages, rows on the bridges.
    expect([...kinds.node]).toEqual(['door:match-amount']);
    expect([...kinds.bridge]).toEqual(['planks:pattern-row']);
  });

  it('the last obstacle of every village is an automat with a door', () => {
    many((seed) => {
      const m = generateMission({
        template,
        regions,
        learner: learnerAt(seed % 12, { count: 2 }),
        catalog: content.catalog,
        skills,
        seed,
        age: 6,
        day: DAY,
      });
      for (const n of m.nodes.filter((x) => x.type === 'village' && x.obstacles.length))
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
        ]).toContain(n.obstacles.at(-1).kind);
      expect(validateMission(m)).toEqual([]);
    });
  });

  it('there are 18 kinds of slide and the rounds use them all, none twice in a round', () => {
    expect(playthings.slide.kinds).toHaveLength(18);
    const used = new Set();
    many((seed) => {
      const m = gen(learnerAt(10), seed);
      const round = [...m.nodes.flatMap((n) => n.obstacles ?? []), ...m.edges.map((e) => e.obstacle)]
        .filter((o) => o?.slide)
        .map((o) => o.slide);
      expect(new Set(round).size).toBe(round.length);
      round.forEach((kind) => used.add(kind));
    });
    expect([...used].sort()).toEqual([...playthings.slide.kinds].sort());
  });
});

describe('learned things come back, and struggling makes the numbers smaller', () => {
  const learned = () => {
    const l = learnerAt(7, { count: 2 });
    l.skills.count.attempts = 6;
    l.skills.count.review = { level: 1, step: 0, due: DAY };
    return l;
  };

  it('a level that is due again is asked in the first or the last village, on the short way', () => {
    const where = new Set();
    many((seed) => {
      const m = gen(learned(), seed);
      const reviews = Object.values(m.tasks).filter((t) => t.review);
      expect(reviews).toHaveLength(1); // once per round
      const [t] = reviews;
      expect(t).toMatchObject({ skill: 'count', difficulty: 1, role: 'village' });
      // On the only way in or out: next to the start, or next to the goal.
      const ends = m.edges.filter((e) => e.from === m.start || e.to === m.goal).flatMap((e) => [e.from, e.to]);
      expect(ends).toContain(t.at);
      where.add(m.edges.some((e) => e.from === m.start && e.to === t.at) ? 'first' : 'last');
    }, 100);
    expect([...where].sort()).toEqual(['first', 'last']);
  });

  it('a second level that is due waits on an easy detour', () => {
    const l = learned();
    Object.assign(l.skills.subitize, { level: 2, attempts: 6, review: { level: 1, step: 0, due: DAY } });
    many((seed) => {
      const m = generateMission({
        template,
        regions,
        learner: structuredClone(l),
        catalog: content.catalog,
        skills,
        seed,
        day: DAY,
      });
      const roles = Object.values(m.tasks)
        .filter((t) => t.review)
        .map((t) => t.role)
        .sort();
      expect(roles).toEqual(['easy', 'village']);
    }, 50);
  });

  it('nothing comes back before it is due', () => {
    many((seed) => {
      const m = gen(learned(), seed, undefined, DAY - 1);
      expect(Object.values(m.tasks).some((t) => t.review)).toBe(false);
    }, 50);
  });

  it('the first rounds have no detour, and bring it back in the first or the last village', () => {
    const l = learned();
    l.missionsCompleted = 0;
    many((seed) => {
      const m = gen(l, seed);
      expect(m.choices).toHaveLength(0);
      expect(
        Object.values(m.tasks)
          .filter((t) => t.review)
          .map((t) => t.role),
      ).toEqual(['village']);
    }, 50);
  });

  it("after two failed tasks the task at the child's level is eased; a stretch never is", () => {
    const l = learnerAt(4, { count: 2 });
    for (let i = 0; i < 2; i++)
      recordTask(l, skills, { skill: 'count', difficulty: 2, solved: false, maxHelp: 4 }, new Date(2026, 0, 9));
    many((seed) => {
      for (const t of Object.values(gen(l, seed).tasks).filter((x) => x.skill === 'count')) {
        expect(t.eased, `${t.role} at ${t.difficulty}`).toBe(t.difficulty === 2);
        if (t.eased) expect(t.params.target).toBeLessThanOrEqual(3); // level 2 asks 2 to 5, eased 2 to 3
      }
    }, 100);
  });
});

describe('task logic', () => {
  it('pattern bridge offers every needed token and gaps match the pattern', () => {
    for (let seed = 0; seed < 50; seed++) {
      const m = gen(learnerAt(7, { pattern: (seed % 3) + 1 }), seed);
      for (const t of Object.values(m.tasks).filter((x) => x.type === 'pattern-row'))
        for (const gap of t.params.gaps) expect(t.params.choices).toContain(t.params.sequence[gap]);
    }
  });
});

describe('the magic machine on the stone bridge', () => {
  const machineTasks = (learner, age, n = 300) => {
    const found = [];
    for (let seed = 0; seed < n; seed++) {
      const m = generateMission({ template, regions, learner, catalog: content.catalog, skills, seed, age, day: DAY });
      expect(validateMission(m)).toEqual([]);
      found.push(...Object.values(m.tasks).filter((t) => t.machine));
    }
    return found;
  };
  const withShapes = (level, review = null) => {
    const l = learnerAt(12, { count: 2 });
    l.skills.shapes.level = level;
    l.skills.shapes.attempts = 8;
    l.skills.shapes.review = review;
    return l;
  };

  it('never comes before the child has learned the stone bridge without it', () => {
    expect(machineTasks(withShapes(1), 6)).toEqual([]);
  });

  it('comes at a level of the stone bridge the child has learned, as the short, harder way', () => {
    const found = machineTasks(withShapes(2, { level: 1, step: 0, due: DAY + 2 }), 5);
    expect(found.length).toBeGreaterThan(0);
    for (const t of found) {
      expect(t).toMatchObject({
        obstacle: 'stones',
        skill: 'shapes',
        difficulty: 1,
        role: 'stretch',
        machine: { kind: 'magic', level: 1 },
      });
      expect(t.params.machine.rules.map((r) => r.feature)).toEqual(['color']);
    }
  });

  it('two machines one behind the other at level 3 of the machine, whatever the age', () => {
    const l = withShapes(3, { level: 2, step: 0, due: DAY + 2 });
    l.skills.transform.level = 3;
    for (const age of [4, 6]) {
      const found = machineTasks(l, age);
      expect(found.length).toBeGreaterThan(0);
      expect(found.every((t) => t.machine.level === 3 && t.params.machine.rules.length === 2)).toBe(true);
    }
  });

  it('after the machine failed twice today, the bridge comes without it for the rest of the day', () => {
    const l = withShapes(2, { level: 1, step: 0, due: DAY + 2 });
    l.history.push(...[1, 2].map(() => ({ skill: 'transform', solved: false, maxHelp: 4, day: DAY })));
    expect(machineTasks(l, 5)).toEqual([]);
    for (const r of l.history) r.day = DAY - 1;
    expect(machineTasks(l, 5).length).toBeGreaterThan(0);
  });
});

describe('the minus-1 machine at the stairs and the lift', () => {
  const minusTasks = (learner, age, n = 300) => {
    const found = [];
    for (let seed = 0; seed < n; seed++) {
      const m = generateMission({ template, regions, learner, catalog: content.catalog, skills, seed, age, day: DAY });
      expect(validateMission(m)).toEqual([]);
      found.push(...Object.values(m.tasks).filter((t) => t.machine?.kind === 'minus'));
    }
    return found;
  };
  const withStairs = () => {
    const l = learnerAt(12, { count: 2 });
    Object.assign(l.skills['order-size'], { level: 2, attempts: 8, review: { level: 1, step: 0, due: DAY + 2 } });
    l.skills.transform.level = 3;
    return l;
  };

  it('comes at a level of the stairs the child has learned, always as one machine, whatever the age', () => {
    const found = minusTasks(withStairs(), 4);
    expect(found.length).toBeGreaterThan(0);
    for (const t of found) {
      expect(t).toMatchObject({
        obstacle: 'stairs',
        skill: 'order-size',
        difficulty: 1,
        role: 'stretch',
        machine: { kind: 'minus', level: 1 },
      });
      expect(t.params.machine.rules).toEqual([{ feature: 'len', add: -1, min: 1 }]);
    }
  });
});

describe('a varied short way', () => {
  // A child with many skills open, whose focus skills have only the question gate in a village.
  const wide = (size) => {
    const l = createLearner(skills);
    l.missionsCompleted = 10;
    l.stamina.size = size;
    Object.assign(l.skills.sort, { level: 3, attempts: 20 });
    for (const id of Object.keys(skills).slice(1, 13))
      Object.assign(l.skills[id], { level: 2, attempts: 8, cleanTasks: 5 });
    return l;
  };
  const shortWay = (m) => Object.values(m.tasks).filter((t) => t.role !== 'easy');

  it('shows an automat at most once on the short way while other open skills bring another', () => {
    for (const [size, age] of [
      [3, 5],
      [4, 6],
    ])
      many((seed) => {
        const m = generateMission({
          template,
          regions,
          learner: wide(size),
          catalog: content.catalog,
          skills,
          seed,
          age,
          day: DAY,
        });
        expect(validateMission(m)).toEqual([]);
        const kinds = shortWay(m).map((t) => t.obstacle);
        expect(new Set(kinds).size, kinds.join(',')).toBe(kinds.length);
      }, 60);
  });

  it('keeps the focus where it brings a new automat', () => {
    // Only the question gate for one-to-one, one of the focus skills: it stands once on the short way.
    const l = createLearner(skills);
    l.missionsCompleted = 10;
    l.stamina.size = 3;
    Object.assign(l.skills.sort, { level: 3, attempts: 20 });
    let once = 0;
    many((seed) => {
      const m = generateMission({
        template,
        regions,
        learner: structuredClone(l),
        catalog: content.catalog,
        skills,
        seed,
        age: 5,
        day: DAY,
      });
      const gates = shortWay(m).filter((t) => t.obstacle === 'gate').length;
      expect(gates).toBeLessThanOrEqual(1);
      once += gates;
    }, 40);
    expect(once).toBeGreaterThan(20);
  });
});

describe('the focus of villages and bridges', () => {
  it('a skill with only bridges takes no village its place in the focus', () => {
    // Sort learned: one-to-one, subitize (villages) and pattern, order-size, shapes (bridges) open.
    const l = createLearner(skills);
    l.missionsCompleted = 10;
    l.stamina.size = 3;
    Object.assign(l.skills.sort, { level: 3, attempts: 20 });
    // The first village is made first: before, its focus was one-to-one alone (the other two focus
    // skills have only bridges); now the villages' own focus brings it more than one skill.
    const first = new Set();
    many((seed) => {
      const m = generateMission({
        template,
        regions,
        learner: structuredClone(l),
        catalog: content.catalog,
        skills,
        seed,
        age: 5,
        day: DAY,
      });
      const village = m.edges.find((e) => e.from === m.start).to;
      first.add(Object.values(m.tasks).find((t) => t.at === village).skill);
      const villages = Object.values(m.tasks).filter((t) => t.role !== 'easy');
      expect(new Set(villages.map((t) => t.skill)).size, villages.map((t) => t.skill).join(',')).toBe(villages.length);
    }, 40);
    expect(first.size).toBeGreaterThan(1);
    // Where the stretch is a bridge, it takes a skill of the bridges' focus.
    l.stamina.size = 4;
    let bridges = 0;
    many((seed) => {
      const m = generateMission({
        template,
        regions,
        learner: structuredClone(l),
        catalog: content.catalog,
        skills,
        seed,
        age: 6,
        day: DAY,
      });
      const bridge = m.edges.find((e) => e.type === 'bridge');
      if (!bridge) return;
      bridges += 1;
      expect(['pattern', 'order-size', 'shapes']).toContain(m.tasks[bridge.obstacle.taskId].skill);
    }, 40);
    expect(bridges).toBeGreaterThan(5);
  });
});
