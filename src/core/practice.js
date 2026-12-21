import { createRng } from './random.js';
import { minTasks, guessOf } from './generator.js';
import { dayNumber } from './learner.js';
import { machineLevels } from '../machines/magic/logic.js';
import { solvableTask } from './witness.js';

/**
 * Practice rounds for parents: one obstacle, chosen by hand, on a small map. The parent area
 * lets a parent pick an automat or a bridge (with its task type), the level and, where the
 * obstacle takes one, the magic machine; the round then has exactly that one obstacle on the way
 * home. It is played as a guest, so nothing is stored and nothing counts for a child.
 */

/**
 * Everything that can be practised: one entry per obstacle and task type, automats first, then
 * bridges. `levels` are the levels the task type can be played at on that obstacle (from its
 * `fromLevel`), `machine` the levels of the magic machine when the obstacle takes it.
 */
export function practiceOptions(catalog, skills) {
  const list = [];
  for (const at of ['node', 'bridge']) {
    for (const [kind, o] of Object.entries(catalog.obstacles)) {
      if (o.at !== at) continue;
      for (const type of catalog.taskTypes().filter((t) => t.obstacles.includes(kind))) {
        const skill = type.skills[0];
        const max = skills[skill]?.maxLevel ?? 3;
        const from = type.fromLevel?.[kind] ?? 1;
        const levels = Array.from({ length: max - from + 1 }, (_, i) => from + i);
        const machine = o.machine && type.withMachine ? machineLevels(o.machine) : [];
        list.push({
          id: `${kind}:${type.id}`,
          kind,
          at,
          type: type.id,
          skill,
          levels,
          machine,
          machineKind: machine.length ? o.machine : null,
          sound: !!o.sound,
        });
      }
    }
  }
  return list;
}

/**
 * A round with one obstacle: start, the obstacle, home. An automat stands in a village on the
 * way; a bridge lies between a crossing and a junction, like on a short route of a normal round.
 * `machine` is the level of the magic machine, or 0 for none. Same shape as generateMission's
 * missions, so the map and the round play it like any other.
 */
export function practiceMission({ catalog, regions, template, kind, type: typeId, level = 1, machine = 0, seed }) {
  const rng = createRng(seed);
  const type = catalog.taskType(typeId);
  const obstacle = catalog.obstacles[kind];
  if (!obstacle || !type.obstacles.includes(kind)) throw new Error(`Task type ${typeId} is not played on ${kind}`);
  const regionId = rng.pick(template.regions);
  const region = regions[regionId];
  const skill = type.skills[0];
  const slides = catalog.playthings.slide?.kinds ?? [];

  const nodes = [];
  const edges = [];
  const addNode = (id, type, x, y, extra = {}) => {
    const n = { id, type, x, y, ...extra };
    nodes.push(n);
    return n;
  };
  const addEdge = (from, to, type = 'path', requires = []) => {
    const e = {
      id: `e${edges.length + 1}`,
      from: from.id,
      to: to.id,
      type,
      length: Math.hypot(from.x - to.x, from.y - to.y),
      requires: [...requires],
    };
    edges.push(e);
    return e;
  };

  const where = obstacle.at === 'node' ? 'v1' : 'e2';
  const taskId = `t-${where}`;
  const task = {
    id: taskId,
    type: type.id,
    obstacle: kind,
    skill,
    difficulty: level,
    role: 'village',
    level,
    fresh: false,
    eased: false,
    review: false,
    practice: true,
    at: where,
    params: null,
  };
  const wanted = machine && obstacle.machine && type.withMachine ? { kind: obstacle.machine, level: machine } : null;
  const solvable = solvableTask(
    kind,
    type,
    { difficulty: level, eased: false, rng, region, obstacle: kind },
    { machine: wanted },
  );
  task.params = solvable.params;
  task.guess = guessOf(type, solvable.params);
  if (solvable.machine) task.machine = solvable.machine;
  const reward = obstacle.reward ?? null;
  const made = {
    id: `o-${where}`,
    kind,
    taskId,
    reward,
    slide: reward === 'slide' && slides.length ? rng.pick(slides) : null,
  };

  const start = addNode('start', 'start', 0, 0);
  let goal;
  if (obstacle.at === 'node') {
    const v = addNode('v1', 'village', 2.7, rng.range(-0.3, 0.3), { obstacles: [made] });
    goal = addNode('goal', 'goal', 5.3, rng.range(-0.4, 0.4));
    addEdge(start, v);
    addEdge(v, goal, 'path', [taskId]);
  } else {
    const c = addNode('c1', 'crossing', 2.3, rng.range(-0.3, 0.3));
    const j = addNode('n1', 'junction', c.x + 3.6, c.y + rng.range(-0.3, 0.3));
    goal = addNode('goal', 'goal', j.x + 2.3, j.y + rng.range(-0.4, 0.4));
    addEdge(start, c);
    const bridge = addEdge(c, j, 'bridge', [taskId]);
    bridge.obstacle = made;
    addEdge(j, goal);
  }

  const mission = {
    templateId: template.id,
    seed,
    day: dayNumber(),
    regionId,
    start: start.id,
    goal: goal.id,
    nodes,
    edges,
    tasks: { [taskId]: task },
    choices: [],
    practice: true,
  };
  mission.minTasks = minTasks(mission);
  mission.size = 1;
  mission.stage = 0;
  return mission;
}
