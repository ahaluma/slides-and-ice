import { describe, it, expect } from 'vitest';
import { generateMission, validateMission, minTasks, easedFor, BRAID_MAX, BRAID, BRIDGE_CHANCE } from '../src/core/generator.js';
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
const gen = (learner, seed = 1, age, day = DAY) => generateMission({ template, regions, learner, catalog, skills, seed, age, day });

// The round size is measured in play (stamina.js); here it is set as a child of that experience would have it.
const learnerAt = (missions, levels = {}, size = missions >= 10 ? 4 : 3) => {
  const l = createLearner(skills);
  l.missionsCompleted = missions;
  l.stamina.size = size;
  for (const [k, v] of Object.entries(levels)) l.skills[k].level = v;
  return l;
};
/**
 * The short way always holds the first village, one task in the rows and the last village: three
 * tasks; four in the largest round (a second automat on the a row).
 */
const expectedSize = (m, planned) => (planned >= BRAID_MAX ? 4 : 3);
const many = (fn, n = 200) => {
  for (let seed = 0; seed < n; seed++) fn(seed);
};

describe('mission generator', () => {
  it('makes the short way a bridge in most smaller rounds and in every largest round, when a bridge fits the child', () => {
    // The whole game's catalog, and a child who has learned sorting: bridges then fit the child.
    const sorted = (size) => {
      const l = learnerAt(5, {}, size);
      Object.assign(l.skills.sort, { level: 3, attempts: 20 });
      return l;
    };
    const shortOnBridge = (size, age) =>
      Array.from({ length: 200 }, (_, seed) => generateMission({ template, regions, learner: sorted(size), catalog: content.catalog, skills, seed, age, day: DAY })).filter((m) =>
        m.edges.some((e) => e.obstacle?.taskId === m.choices[0].short.taskId),
      ).length;
    const small = shortOnBridge(3, 5);
    expect(small).toBeGreaterThan(200 * (BRIDGE_CHANCE - 0.1));
    expect(small).toBeLessThan(200); // a village still holds the stretch now and then
    expect(shortOnBridge(4, 6)).toBe(200);
    // A fresh child has played no bridge skill yet: the short way is a village.
    const fresh = Array.from({ length: 50 }, (_, seed) => generateMission({ template, regions, learner: learnerAt(5, {}, 3), catalog: content.catalog, skills, seed, age: 5, day: DAY }));
    expect(fresh.every((m) => !m.edges.some((e) => e.obstacle?.taskId === m.choices[0].short.taskId))).toBe(true);
  });

  it('the first rounds: a line of three villages, each with a task, no detour and no bridge', () => {
    many((seed) => {
      const m = gen(learnerAt(0), seed);
      const villages = m.nodes.filter((n) => n.type === 'village');
      // One way from the signpost to the shop: the first village, one in the middle, the last.
      expect(villages).toHaveLength(3);
      expect(villages.every((n) => n.obstacles.length === 1)).toBe(true);
      expect(m.nodes.some((n) => n.type === 'crossing')).toBe(false);
      expect(m.edges.some((e) => e.type === 'bridge')).toBe(false);
      // No task above the child's level: the line has no way round.
      expect(Object.values(m.tasks).some((t) => t.role === 'stretch')).toBe(false);
      expect(m.size).toBe(3);
      expect(m.step).toBe(1);
      expect(m.choices).toHaveLength(0);
      // Start, three villages, the fork, the shop in a row; only the playground hangs off it.
      expect(m.edges).toHaveLength(6);
    }, 30);
  });

  it('shows a village only where there is a task: a place without one is a crossing', () => {
    many((seed) => {
      const m = gen(learnerAt(seed % 12, { count: 2, pattern: 2 }, 1 + (seed % 4)), seed, 6);
      for (const n of m.nodes.filter((x) => x.type === 'village')) expect(n.obstacles.length, n.id).toBeGreaterThan(0);
      for (const n of m.nodes.filter((x) => x.type === 'crossing')) expect(n.obstacles, n.id).toBeUndefined();
    }, 120);
  });

  it('has the size measured in play, at most what the age allows', () => {
    for (const size of [1, 2, 3, 4])
      for (const age of [4, 5, 6, undefined])
        many((seed) => {
          const m = gen(learnerAt(5, {}, size), seed, age);
          const planned = Math.max(3, Math.min(size, maxSize(template, age)));
          expect(m.size, `size ${size}, age ${age}`).toBe(expectedSize(m, planned));
          expect(m.choices).toHaveLength(1);
        }, 10);
    // The game is for children from 5: the smallest round (3) for them, the largest (4) from 6.
    expect([4, 5, 6].map((age) => maxSize(template, age))).toEqual([3, 3, 4]);
    // The first rounds are the smallest, whatever the size.
    many((seed) => expect(gen(learnerAt(1, {}, 4), seed, 6).size).toBe(3), 10);
    // After the first rounds every round splits: along the a row, or round along the b row.
    expect(gen(learnerAt(2)).choices).toHaveLength(1);
  });

  it('makes an eased task easier for every task type', () => {
    expect(easedFor(matchAmount, 3, true)).toEqual({ difficulty: 3, eased: true }); // makes its own smaller numbers
    expect(easedFor(patternRow, 3, true)).toEqual({ difficulty: 2, eased: true }); // played at the level below
    expect(easedFor(patternRow, 1, true)).toEqual({ difficulty: 1, eased: true });
    expect(easedFor(patternRow, 3, false)).toEqual({ difficulty: 3, eased: false });
  });

  it('every child starts with the smallest round, whatever its age', () => {
    for (const age of [4, 5, 6]) many((seed) => expect(gen(createLearner(skills), seed, age).size).toBe(3), 10);
  });

  it('every generated round is valid: the detour costs more, nothing overlaps', () => {
    for (const missions of [0, 2, 4, 7, 10, 20])
      many((seed) => {
        const m = gen(learnerAt(missions, { count: (seed % 3) + 1, pattern: ((seed + 1) % 3) + 1 }), seed);
        expect(validateMission(m), `missions ${missions}, seed ${seed}`).toEqual([]);
      });
  }, 30000); // 1200 rounds of eleven tasks each: slow on a busy machine

  it('the detour holds at least two tasks, each easier than the short one', () => {
    many((seed) => {
      const m = gen(learnerAt(7, { count: 3, pattern: 3 }), seed);
      for (const ch of m.choices) {
        expect(ch.detour.taskIds.length).toBeGreaterThanOrEqual(2);
        for (const t of ch.detour.taskIds) expect(m.tasks[t].difficulty).toBeLessThan(m.tasks[ch.short.taskId].difficulty);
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
      for (const t of Object.values(m.tasks).filter((x) => x.role === 'village')) expect(t.difficulty).toBe(l.skills[t.skill].level);
    }, 100);
  });

  it('every round is valid when one skill is at its top level and another is new', () => {
    for (const age of [4, 6])
      many((seed) => {
        const l = learnerAt(10, { count: 5 }, 3);
        l.skills.count.attempts = 5;
        const m = gen(l, seed, age);
        expect(m.size).toBe(expectedSize(m, Math.min(3, maxSize(template, age))));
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
          expect(m.minTasks).toBe(expectedSize(m, missions < template.choiceFrom ? 1 : Math.min(learnerAt(missions).stamina.size, maxSize(template, age))));
          for (const ch of m.choices) {
            // Every way round the short task costs more than the short way. The short way holds
            // one task, two in the largest round (the first and last village count on both).
            const short = minTasks(m, ch.crossing, ch.join);
            const ends = [ch.crossing, ch.join].filter((id) => m.nodes.find((n) => n.id === id).obstacles.length).length;
            expect(short - ends).toBe(m.size >= BRAID_MAX ? 2 : 1);
            expect(minTasks(m, ch.crossing, ch.join, ch.short.taskId)).toBeGreaterThan(short);
            expect(ch.detour.taskIds.length).toBeGreaterThanOrEqual(2);
          }
        }, 20);
  });

  it('the graph agrees: the cheapest way leads over the short task, and round it costs more', () => {
    many((seed) => {
      const m = gen(learnerAt(4), seed);
      const g = new Graph(m);
      const cost = (path, solved = new Set()) => path.slice(1).reduce((sum, id, i) => sum + g.lockedCost(g.edgeBetween(path[i], id), solved), 0);
      const needs = (path, task) => path.slice(1).some((id, i) => g.edgeBetween(path[i], id).requires.includes(task));
      for (const ch of m.choices) {
        const viaShort = g.findPath(ch.crossing, ch.join);
        expect(needs(viaShort, ch.short.taskId)).toBe(true);
        const viaDetour = g.findPath(ch.crossing, ch.join, { avoidTask: ch.short.taskId });
        expect(viaDetour).not.toBeNull();
        expect(cost(viaDetour)).toBeGreaterThan(cost(viaShort));
      }
    }, 100);
  });

  it('validateMission catches a broken rule', () => {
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

describe('the braid', () => {
  it('has two rows of places and a place between each pair of columns; the first and the last village lie on the only way in and out', () => {
    many((seed) => {
      const m = gen(learnerAt(seed % 12, { count: 2, pattern: 2 }), seed, 6);
      const line = seed % 12 < template.choiceFrom;
      // A place of the braid is a village where it holds a task, else a crossing; the first rounds are a line.
      const places = m.nodes.filter((n) => n.type === 'village' || n.type === 'crossing');
      expect(places).toHaveLength(line ? 3 : 13);
      const ways = (id) => m.edges.filter((e) => e.from === id || e.to === id).map((e) => (e.from === id ? e.to : e.from));
      expect(ways(m.start)).toHaveLength(1);
      expect(ways(m.goal)).toHaveLength(1);
      const [first] = ways(m.start);
      const [last] = ways(m.goal);
      expect(m.nodes.find((n) => n.id === first).type).toBe('village');
      expect(m.nodes.find((n) => n.id === last).type).toBe('village');
      // Every other place of the braid has at least three ways: the network is dense. The line has two.
      for (const n of places.filter((x) => x.id !== first && x.id !== last)) expect(ways(n.id).length).toBeGreaterThanOrEqual(line ? 2 : 3);
      // Narrow: every place lies within the two rows.
      for (const n of places) expect(Math.abs(n.y)).toBeLessThanOrEqual(BRAID.row + 0.2);
    }, 60);
  });

  it('has the playground: a dead end off the fork before the last village, always open from there', () => {
    many((seed) => {
      const m = gen(learnerAt(seed % 12, { count: 2, pattern: 2 }), seed, 6);
      const playground = m.nodes.filter((n) => n.type === 'playground');
      expect(playground).toHaveLength(1);
      expect(playground[0].y).toBe(BRAID.playground);
      const ways = m.edges.filter((e) => e.from === playground[0].id || e.to === playground[0].id);
      expect(ways).toHaveLength(1);
      const fork = m.nodes.find((n) => n.type === 'junction');
      expect([ways[0].from, ways[0].to]).toContain(fork.id);
      expect(ways[0].requires).toEqual([]);
      expect(ways[0].type).toBe('path');
      // The fork lies just before the last village, on the short way and on the detour.
      const ch = m.choices[0];
      if (!ch) {
        // The line of the first rounds: the fork is the last place before the last village.
        const last = m.edges.find((e) => e.to === m.goal).from;
        expect(m.edges.some((e) => (e.from === fork.id && e.to === last) || (e.to === fork.id && e.from === last))).toBe(true);
        return;
      }
      expect(ch.short.nodes.slice(-2)).toEqual([fork.id, ch.join]);
      expect(ch.detour.nodes.slice(-2)).toEqual([fork.id, ch.join]);
      const g = new Graph(m);
      const before = ch.short.nodes.at(-3);
      expect(g.findPath(before, playground[0].id, { solved: new Set(Object.keys(m.tasks)) })).toEqual([before, fork.id, playground[0].id]);
    }, 60);
  });

  it('every village with a task locks all of its ways, so no way leads past it', () => {
    many((seed) => {
      const m = gen(learnerAt(seed % 12, { count: 2, pattern: 2 }), seed, 6);
      for (const n of m.nodes.filter((x) => x.type === 'village'))
        for (const e of m.edges.filter((x) => x.from === n.id || x.to === n.id)) for (const o of n.obstacles) expect(e.requires).toContain(o.taskId);
    }, 60);
  });

  it('the largest round holds a second task on the short way', () => {
    many((seed) => {
      const m = gen(learnerAt(10, { count: 2, pattern: 2 }, 4), seed, 6);
      expect(m.size).toBe(BRAID_MAX);
      expect(validateMission(m)).toEqual([]);
    }, 30);
  });
});

describe('the size of a round', () => {
  const node = (id) => ({ id });
  const edge = (from, to, requires) => ({ id: `${from}-${to}`, from, to, requires });
  it('counts a task once, however many ways it locks', () => {
    const m = { start: 's', goal: 'g', nodes: ['s', 'a', 'b', 'g'].map(node), edges: [edge('s', 'a', ['x', 'y']), edge('a', 'g', ['x']), edge('s', 'b', ['z']), edge('b', 'g', ['w', 'v'])] };
    expect(minTasks(m)).toBe(2);
  });
  it('keeps the dearer way to a place when its tasks open the rest', () => {
    // To m: over p costs {p}, over q costs {q, r}. From m to the goal needs q and r.
    // Over p: {p, q, r} = 3. Over q: {q, r} = 2.
    const m = { start: 's', goal: 'g', nodes: ['s', 'p', 'q', 'm', 'g'].map(node), edges: [edge('s', 'p', ['p']), edge('p', 'm', []), edge('s', 'q', ['q', 'r']), edge('q', 'm', []), edge('m', 'g', ['q', 'r'])] };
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
        // Only a village holds a task, and every village holds one.
        if (n.type !== 'village') expect(n.obstacles).toBeUndefined();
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
      const m = generateMission({ template, regions, learner: learnerAt(seed % 12, { count: 2 }), catalog: content.catalog, skills, seed, age: 6, day: DAY });
      for (const n of m.nodes.filter((x) => x.type === 'village' && x.obstacles.length)) expect(['door', 'flash', 'funnels', 'sorter', 'scale', 'lockers', 'change', 'gate', 'knock', 'plugs', 'train', 'lift', 'eggs', 'jars']).toContain(n.obstacles.at(-1).kind);
      expect(validateMission(m)).toEqual([]);
    });
  });

  it('there are 7 to 10 kinds of slide and the rounds use them all', () => {
    expect(playthings.slide.kinds.length).toBeGreaterThanOrEqual(7);
    expect(playthings.slide.kinds.length).toBeLessThanOrEqual(10);
    const used = new Set();
    many((seed) => {
      const m = gen(learnerAt(10), seed);
      for (const n of m.nodes) for (const o of n.obstacles ?? []) used.add(o.slide);
      for (const e of m.edges) if (e.obstacle) used.add(e.obstacle.slide);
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
      const m = generateMission({ template, regions, learner: structuredClone(l), catalog: content.catalog, skills, seed, day: DAY });
      const roles = Object.values(m.tasks).filter((t) => t.review).map((t) => t.role).sort();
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
      expect(Object.values(m.tasks).filter((t) => t.review).map((t) => t.role)).toEqual(['village']);
    }, 50);
  });

  it('after two failed tasks the task at the child\'s level is eased; a stretch never is', () => {
    const l = learnerAt(4, { count: 2 });
    for (let i = 0; i < 2; i++) recordTask(l, skills, { skill: 'count', difficulty: 2, solved: false, maxHelp: 4 }, new Date(2026, 0, 9));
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
    const found = machineTasks(withShapes(2, { level: 1, step: 0, due: DAY + 2 }), 6);
    expect(found.length).toBeGreaterThan(0);
    for (const t of found) {
      expect(t).toMatchObject({ obstacle: 'stones', skill: 'shapes', difficulty: 1, role: 'stretch', machine: { kind: 'magic', level: 1 } });
      expect(t.params.machine.rules.map((r) => r.feature)).toEqual(['color']);
    }
  });

  it('two machines one behind the other at level 3 of the machine, whatever the age', () => {
    const l = withShapes(3, { level: 2, step: 0, due: DAY + 2 });
    l.skills.transform.level = 3;
    // Bridges stand on the short way only in the largest round (from age 6); the age plays no other part.
    for (const age of [6, undefined]) {
      const found = machineTasks(l, age);
      expect(found.length).toBeGreaterThan(0);
      expect(found.every((t) => t.machine.level === 3 && t.params.machine.rules.length === 2)).toBe(true);
    }
  });

  it('after the machine failed twice today, the bridge comes without it for the rest of the day', () => {
    const l = withShapes(2, { level: 1, step: 0, due: DAY + 2 });
    l.history.push(...[1, 2].map(() => ({ skill: 'transform', solved: false, maxHelp: 4, day: DAY })));
    expect(machineTasks(l, 6)).toEqual([]);
    for (const r of l.history) r.day = DAY - 1;
    expect(machineTasks(l, 6).length).toBeGreaterThan(0);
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
    const found = minusTasks(withStairs(), 6);
    expect(found.length).toBeGreaterThan(0);
    for (const t of found) {
      expect(t).toMatchObject({ obstacle: 'stairs', skill: 'order-size', difficulty: 1, role: 'stretch', machine: { kind: 'minus', level: 1 } });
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
    for (const id of Object.keys(skills).slice(1, 13)) Object.assign(l.skills[id], { level: 2, attempts: 8, cleanTasks: 5 });
    return l;
  };
  const shortWay = (m) => Object.values(m.tasks).filter((t) => t.role !== 'easy');

  it('shows an automat at most once on the short way while other open skills bring another', () => {
    for (const [size, age] of [[3, 5], [4, 6]])
      many((seed) => {
        const m = generateMission({ template, regions, learner: wide(size), catalog: content.catalog, skills, seed, age, day: DAY });
        expect(validateMission(m)).toEqual([]);
        const kinds = shortWay(m).map((t) => t.obstacle);
        expect(new Set(kinds).size, kinds.join(',')).toBe(kinds.length);
      }, 60);
  });

  it('keeps the focus where it brings a new automat', () => {
    // Only the question gate for one-to-one, one of the focus skills: it stands once on the short way.
    const l = createLearner(skills);
    l.missionsCompleted = 10;
    Object.assign(l.skills.sort, { level: 3, attempts: 20 });
    let rounds = 0;
    many((seed) => {
      const m = generateMission({ template, regions, learner: structuredClone(l), catalog: content.catalog, skills, seed, age: 5, day: DAY });
      const gates = shortWay(m).filter((t) => t.obstacle === 'gate');
      expect(gates.length).toBeLessThanOrEqual(1);
      if (gates.length) rounds += 1;
    }, 40);
    expect(rounds).toBeGreaterThan(20);
  });
});

describe('the focus of villages and bridges', () => {
  it('a skill with only bridges takes no village its place in the focus', () => {
    // Sort learned: one-to-one, subitize (villages) and pattern, order-size, shapes (bridges) open.
    const l = createLearner(skills);
    l.missionsCompleted = 10;
    Object.assign(l.skills.sort, { level: 3, attempts: 20 });
    // The first village is made first: before, its focus was one-to-one alone (the other two focus
    // skills have only bridges); now the villages' own focus brings it more than one skill.
    const first = new Set();
    many((seed) => {
      const m = generateMission({ template, regions, learner: structuredClone(l), catalog: content.catalog, skills, seed, age: 5, day: DAY });
      const village = m.edges.find((e) => e.from === m.start).to;
      first.add(Object.values(m.tasks).find((t) => t.at === village).skill);
      const villages = Object.values(m.tasks).filter((t) => t.role !== 'easy');
      expect(new Set(villages.map((t) => t.skill)).size, villages.map((t) => t.skill).join(',')).toBe(villages.length);
    }, 40);
    expect(first.size).toBeGreaterThan(1);
    // In the largest round the bridge takes a skill of the bridges' focus.
    l.stamina.size = 4;
    many((seed) => {
      const m = generateMission({ template, regions, learner: structuredClone(l), catalog: content.catalog, skills, seed, age: 6, day: DAY });
      const bridge = m.edges.find((e) => e.type === 'bridge');
      expect(['pattern', 'order-size', 'shapes']).toContain(m.tasks[bridge.obstacle.taskId].skill);
    }, 40);
  });
});

describe('bridges come often', () => {
  it('a child of 5 meets bridges in rounds of three tasks: on the short way and on the detour', () => {
    const l = createLearner(skills);
    l.missionsCompleted = 10;
    Object.assign(l.skills.sort, { level: 3, attempts: 20 });
    let rounds = 0;
    let short = 0;
    many((seed) => {
      const m = generateMission({ template, regions, learner: structuredClone(l), catalog: content.catalog, skills, seed, age: 5, day: DAY });
      expect(validateMission(m)).toEqual([]);
      expect(m.size).toBe(3);
      const bridges = m.edges.filter((e) => e.type === 'bridge');
      if (bridges.length) rounds += 1;
      const stretch = bridges.find((e) => m.tasks[e.obstacle.taskId].role === 'stretch');
      if (!stretch) return;
      short += 1;
      expect(m.choices[0].short.taskId).toBe(stretch.obstacle.taskId);
      // At either end of the a row.
      const ends = [m.choices[0].short.nodes.slice(0, 2), m.choices[0].short.nodes.slice(-3, -1)];
      expect(ends).toContainEqual([stretch.from, stretch.to]);
    }, 60);
    // The bridge skills are still new for this child: they come as the stretch on the short way
    // (a new skill is allowed there), not on the detour.
    expect(rounds).toBeGreaterThan(25);
    expect(short).toBeGreaterThan(10);
  });
});

describe('a bridge on the detour fits what the child learns', () => {
  it('an easy bridge takes only a skill the child has played; with none, the guard is a village', () => {
    let bridges = 0;
    for (const played of [false, true])
      many((seed) => {
        const l = createLearner(skills);
        l.missionsCompleted = 10;
        l.stamina.size = 3;
        // Sort opens the bridge skills (patterns, sizes, shapes); played or not yet.
        Object.assign(l.skills.sort, { level: 3, attempts: 20 });
        if (played) Object.assign(l.skills.pattern, { level: 2, attempts: 10 });
        const m = generateMission({ template, regions, learner: l, catalog: content.catalog, skills, seed, age: 6, day: DAY });
        expect(validateMission(m)).toEqual([]);
        for (const e of m.edges.filter((x) => x.obstacle && m.tasks[x.obstacle.taskId].role === 'easy')) {
          const t = m.tasks[e.obstacle.taskId];
          expect(t.fresh, `seed ${seed}: ${t.skill}`).toBe(false);
          expect(l.skills[t.skill].attempts).toBeGreaterThan(0);
          if (!played) throw new Error(`seed ${seed}: an easy bridge of a skill never played`);
          bridges += 1;
        }
      }, 60);
    expect(bridges).toBeGreaterThan(10);
  });
});

describe('the map grows with the child', () => {
  it('the braid grows longer: two columns at step 1, three at step 2, four from step 3 (places: villages and crossings)', () => {
    for (const [step, villages, choices] of [[1, 7, 1], [2, 10, 1], [3, 13, 1], [4, 13, 1]])
      many((seed) => {
        const m = gen(learnerAt(5, { count: 2, pattern: 2 }, step), seed, 6);
        expect(validateMission(m)).toEqual([]);
        expect(m.step).toBe(step);
        expect(m.nodes.filter((n) => n.type === 'village' || n.type === 'crossing')).toHaveLength(villages);
        expect(m.choices).toHaveLength(choices);
        // Every way leads between places that are on the map.
        const ids = new Set(m.nodes.map((n) => n.id));
        for (const e of m.edges) expect(ids.has(e.from) && ids.has(e.to)).toBe(true);
        // The short way keeps its three tasks (four at step 4); the map around it grows.
        expect(m.size).toBe(step >= BRAID_MAX ? 4 : 3);
      }, 30);
  });

  it('a child of 5 grows into the whole braid, but not into the fourth task', () => {
    expect(maxSize(template, 5)).toBe(3);
    expect(maxSize(template, 6)).toBe(4);
  });
});
