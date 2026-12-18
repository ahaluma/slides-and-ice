import { createRng } from './random.js';
import { levelOf, isEased, dueReviews, dayNumber } from './learner.js';
import { openSkills, isSkillOpen, focusSkills, depthOf, FOCUS, hasReached, SHOWN } from './skills.js';
import { roundSize } from './stamina.js';
import { magicLevel, machineOpen, machineLevels } from '../machines/magic/logic.js';
import { HELP } from './help.js';
import { solvableTask } from './witness.js';
import { activeTrap, trapsOpen, trapsControl, hastyNow } from './traps.js';

/**
 * The chance that guessing alone solves a task clean (learner.js, `LUCK`): a task type with few
 * choices says it with `guess(params)`; any other cannot be guessed (0).
 */
export function guessOf(type, params) {
  const p = type.guess?.(params) ?? 0;
  return Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0;
}

/** River under every bridge, in grid units (the map view draws it with the same size). */
export const RIVER = { half: 1.7, width: 0.75 };

/**
 * Builds a mission (plain, serialisable data) from a mission template, the regions, the
 * learner model and the catalog. Every round is played on the same map, the ring (`RING`); which
 * of its places hold a task is generated:
 *
 * - **Nodes and edges.** A `village` is a node with obstacles (one automat, two in the largest
 *   round's island); a village without one this round stands open. A village is a gate: every
 *   way to or from it needs its obstacles solved, so no way leads past it from any side. A
 *   `bridge` is an edge that is one obstacle. Every obstacle carries one task and has a slide
 *   behind it.
 * - **Size grows with the child.** How many tasks a round has is measured in play (stamina.js):
 *   it starts with 1, grows after a good round and shrinks when the child got tired. The age only
 *   sets the upper limit. The first rounds (`choiceFrom`) have one task, in the first village, so
 *   the child first learns how a round works. Then the short way over the island holds one task;
 *   at size 2 the first or the last village holds one too, at size 3 both, and at size 4 the
 *   short way holds two (a bridge and the island, or two automats on the island).
 * - **Size = tasks on the shortest way.** How big a round is, is the least number of tasks the
 *   child must solve on the way to the goal (`minTasks`), not the number of paths.
 * - **Short is a stretch, long is easy.** The short way over the island has one task that is a
 *   little harder than the child's level, or a skill the child has not met yet; failing it is
 *   allowed, because the detours are there: round the top or the bottom of the ring, with more
 *   places and more tasks, each easier. Every way round the short task costs more tasks than the
 *   short way. The first and the last village have no way around and stay at the child's level.
 *   (Offsets from the template's `difficulty`.) `validateMission` checks this rule.
 * - **Which automat.** A place gets its obstacle from the skill the child should practise: a task
 *   type of that skill, then one of its obstacles that fits the child's level (see
 *   catalog.js, `obstaclesForChild`). Among those, a kind that this round has shown least comes
 *   first, and skills that can bring such a kind are preferred, so a round mixes its automats.
 * - **Only open skills, and few at once.** A task trains a skill the child can meet now: one
 *   whose prerequisites in the skill tree the child has shown (see skills.js). Villages and short
 *   routes take the few skills the child is working on now (`focusSkills`); only where none of
 *   them has an obstacle, any open skill. Detours take any open skill, preferably one already
 *   played. The age plays no part in which skill or level comes; `age` sets only the size.
 * - **Learned things come back.** A level that is due again (see learner.js) is asked on an
 *   easy detour; in a round without a detour it takes a village's place, unless the round
 *   before brought one back already (so it is every second round, not by chance).
 * - **Smaller numbers after struggling.** A task at the child's level is `eased` when the
 *   learner says so. A task type that cannot make smaller numbers itself is played at the level
 *   below (`easedFor`).
 *   `focus` is how many skills that is (the play tests set more, to reach every obstacle).
 * - **Every round looks a little new:** which side is the top, the width of the ring, the places
 *   off the middle line, which spoke to the island is the bridge, the task kinds and the slides
 *   are random (seeded), and the result is checked so that paths, rivers and places don't
 *   overlap.
 */
export function generateMission({ template, regions, learner, catalog: all, skills, seed, age, day = dayNumber(), sound = true, focus = FOCUS }) {
  // A device that cannot speak gets no automat whose question is only heard.
  const catalog = sound ? all : all.quiet();
  const rng = createRng(seed);
  const regionId = rng.pick(template.regions);
  const region = regions[regionId];
  const first = learner.missionsCompleted < (template.choiceFrom ?? 0);
  const size = first ? 1 : planSize(template, learner, age);

  for (let attempt = 0; attempt < 60; attempt++) {
    const mission = build({ size, first, template, region, regionId, learner, catalog, skills, rng, seed, day, focus });
    if (validateMission(mission).length === 0) return mission;
  }
  // Extremely unlikely: fall back to the smallest round, checked like every other.
  let small = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    small = build({ size: 1, first: true, template, region, regionId, learner, catalog, skills, rng, seed, day, focus });
    if (validateMission(small).length === 0) break;
  }
  return small;
}

/**
 * The size of the next round: measured in play (stamina.js), at most what the age allows and
 * what the template has plans for.
 */
export function planSize(template, learner, age) {
  return Math.min(roundSize(template, learner, age), RING_MAX);
}

/**
 * The map of every round: a ring of villages around an island, in grid units. The start (a
 * signpost) is on the left, the ice-cream shop on the right. The first village (`r0`) and the
 * last (`r4`) lie on the only way in and out; between them the way splits three times: over the
 * island in the middle (`h`, the short way), and round the top or the bottom of the ring, with
 * an outer village (`o1`, `o2`) on each side and a way from the top and the bottom to the island.
 * Off the start, a dead end leads to the playground, where the child may play games for fun.
 */
export const RING = {
  places: { r0: [2, 0], r1: [2.6, -2.7], r2: [6, -3.4], r3: [9.4, -2.7], r4: [10, 0], r5: [9.4, 2.7], r6: [6, 3.4], r7: [2.6, 2.7], h: [6, 0], o1: [6, -6], o2: [6, 6] },
  goal: [12.4, 0],
  // The playground: a dead end off the start, with games to play for fun (src/playground). It is
  // always at the same place, below the start, whichever side of the ring is the top.
  playground: [0.4, 2.5],
  ways: [
    ['start', 'r0'], ['r0', 'r1'], ['r1', 'r2'], ['r2', 'r3'], ['r3', 'r4'], ['r0', 'r7'], ['r7', 'r6'], ['r6', 'r5'], ['r5', 'r4'],
    ['r1', 'o1'], ['o1', 'r3'], ['r7', 'o2'], ['o2', 'r5'], ['r0', 'h'], ['h', 'r4'], ['r2', 'h'], ['r6', 'h'], ['r4', 'goal'],
    ['start', 'playground'],
  ],
  // The two sides of the ring: the places of each detour, and its outer village.
  sides: [{ way: ['r1', 'r2', 'r3'], outer: 'o1' }, { way: ['r7', 'r6', 'r5'], outer: 'o2' }],
};
/** The largest round the ring holds: the first and the last village, and two tasks on the short way. */
export const RING_MAX = 4;

function build({ size, first, template, region, regionId, learner, catalog, skills, rng, seed, day, focus: focusSize }) {
  const nodes = [];
  const edges = [];
  const tasks = {};
  const choices = [];
  const offsets = { village: 0, stretch: 1, easy: -1, ...template.difficulty };
  const slides = catalog.playthings.slide?.kinds ?? [];
  const hasChoice = !first;
  let count = 0;
  const id = (prefix) => `${prefix}${++count}`;

  const addNode = (type, x, y, extra = {}) => {
    const prefix = { village: 'v', crossing: 'c', junction: 'n' }[type];
    const n = { id: prefix ? id(prefix) : type, type, x, y, ...extra };
    nodes.push(n);
    return n;
  };
  const open = openSkills(skills, learner);
  const focus = focusSkills(skills, learner, open, focusSize);
  const playable = (list, at) => list.filter((s) => catalog.taskTypesFor(s, at).length);
  // Only when the catalog has no obstacle for any open skill at a village (a catalog without the
  // root's automat, as in some tests): the skills nearest the root that it has.
  const nearest = (at) => {
    const all = playable(Object.keys(skills).filter((id) => !skills[id].tool), at);
    const d = Math.min(...all.map((id) => depthOf(skills, id)));
    return all.filter((id) => depthOf(skills, id) === d);
  };
  /** Skills for a place: the focus first, else any open skill there. A bridge may have none. */
  const skillsFor = (at, role) => {
    const fit = role === 'easy' ? [] : playable(focus, at);
    if (fit.length) return fit;
    const any = playable(open, at);
    return any.length || at === 'bridge' ? any : nearest(at);
  };
  const isNew = (skill) => (learner.skills[skill]?.attempts ?? 0) === 0 && levelOf(learner, skill) === 1;
  // Learned levels that are due again; each is asked at most once per round.
  const due = new Map(dueReviews(learner, day).map((r) => [r.skill, r.level]));
  const reviewedLastRound = learner.reviewRound != null && learner.reviewRound === learner.missionsCompleted - 1;
  // At most one task per round is made for a trap (core/traps.js): of the focus skills that a village
  // can bring, the active trap seen most. Not after hasty play: a hasty mistake teaches nothing.
  const trapPlan = (() => {
    if (hastyNow(learner.history)) return null;
    const found = playable(focus, 'node')
      .map((skill) => ({ skill, trap: activeTrap(learner.skills[skill], day) }))
      .filter((c) => c.trap)
      .sort((a, b) => b.trap.seen - a.trap.seen || a.skill.localeCompare(b.skill));
    return found.length ? { skill: found[0].skill, id: found[0].trap.id, used: false } : null;
  })();

  /** Makes the task and the obstacle that carries it. `at` is 'node' or 'bridge', `where` the id of the place. */
  // Automats (and bridges) already standing in this round: the next place prefers another kind,
  // so a round does not show the same machine again and again.
  const used = new Map();
  const fresh = (ids) => {
    const least = Math.min(...ids.map((k) => used.get(k) ?? 0));
    return ids.filter((k) => (used.get(k) ?? 0) === least);
  };
  /** The kinds of obstacle a skill can bring at a place, for this child at this difficulty. */
  const kindsFor = (skill, at, difficulty) =>
    catalog.taskTypesFor(skill, at).flatMap((t) => catalog.obstaclesForChild(t, at, { difficulty }));
  /** How often the least shown kind a skill can bring stands in this round already. */
  const seenOf = (sk, at, levelOf) => Math.min(...kindsFor(sk, at, levelOf(sk)).map((k) => used.get(k) ?? 0));
  const leastSeen = (list, at, levelOf) => Math.min(...list.map((sk) => seenOf(sk, at, levelOf)));
  /** Among skills, prefer those that can bring an obstacle kind this round has shown least. */
  const varied = (list, at, levelOf) => {
    if (list.length < 2) return list;
    const least = leastSeen(list, at, levelOf);
    return list.filter((sk) => seenOf(sk, at, levelOf) === least);
  };

  /** The obstacles of a task type that take a magic machine this child may meet, for this child at this difficulty. */
  const machineKinds = (t, at, difficulty) => (t.withMachine ? catalog.obstaclesForChild(t, at, { difficulty }).filter((k) => machineOpen(catalog.obstacles[k].machine)) : []);
  /**
   * Whether a skill comes with the magic machine here: only at a level of it the child has
   * learned without the machine, only when the child may meet the machine (skill `transform`),
   * and not again on a day when the machine failed twice. Returns { difficulty, level } or null.
   */
  const machineFor = (skill, at) => {
    if (!skills.transform || !isSkillOpen(skills, learner, 'transform')) return null;
    const difficulty = learnedLevel(learner, skill);
    if (!difficulty || !catalog.taskTypesFor(skill, at).some((t) => machineKinds(t, at, difficulty).length)) return null;
    const lost = learner.history.filter((r) => r.skill === 'transform' && r.day === day && (!r.solved || r.maxHelp >= HELP.SOLVE));
    if (lost.length >= 2) return null;
    return { difficulty, level: magicLevel(levelOf(learner, 'transform')) };
  };

  /**
   * The automat for a task: skill, then task type, then obstacle. The task type and the obstacle
   * are those of the skill that fit the child (age, level) and stood least often in this round.
   */
  const record = (at, where, skill, difficulty, role, review = false, machine = null) => {
    let types = catalog.taskTypesFor(skill, at).filter((t) => !machine || machineKinds(t, at, difficulty).length);
    // The round's trap task: a village of the trap's skill, on a task type that knows traps.
    const trap = trapPlan && !trapPlan.used && role === 'village' && !review && !machine && skill === trapPlan.skill ? trapPlan.id : null;
    if (trap && types.some((t) => t.trapOf)) types = types.filter((t) => t.trapOf);
    const kindsOf = (t) => (machine ? machineKinds(t, at, difficulty) : catalog.obstaclesForChild(t, at, { difficulty }));
    const leastOf = (t) => Math.min(...kindsOf(t).map((k) => used.get(k) ?? 0));
    const least = Math.min(...types.map(leastOf));
    const type = rng.pick(types.filter((t) => leastOf(t) === least));
    const kind = rng.pick(fresh(kindsOf(type)));
    used.set(kind, (used.get(kind) ?? 0) + 1);
    const level = levelOf(learner, skill);
    const eased = difficulty === level && isEased(learner, skill);
    // A second automat in the same village gets its own task: t-v9, then t-v9-2.
    let taskId = `t-${where}`;
    for (let k = 2; tasks[taskId]; k++) taskId = `t-${where}-${k}`;
    // A kind of machine with fewer levels (the minus machine has one) plays its highest.
    const mk = machine ? catalog.obstacles[kind].machine : null;
    const wanted = mk ? { kind: mk, level: Math.min(machine.level, machineLevels(mk).length) } : null;
    // The obstacle's task first, then the machine as its own step on the solution (core/witness.js).
    // Whether the child knows digits: a task type may show a picture beside a digit if not.
    const digits = hasReached(learner, 'numeral-set', SHOWN);
    const made = solvableTask(kind, type, { ...easedFor(type, difficulty, eased), rng, region, obstacle: kind, digits, ...(trap ? { trap } : {}) }, { machine: wanted });
    tasks[taskId] = { id: taskId, type: type.id, obstacle: kind, skill, difficulty, role, level, fresh: isNew(skill), eased, review, at: where, params: made.params, guess: guessOf(type, made.params) };
    // Which traps the task makes possible: a clean task with one of them open shows the trap is gone.
    const open = trapsOpen(type, made.params);
    if (open.length) tasks[taskId].open = open;
    const control = trapsControl(type, made.params);
    if (control.length) tasks[taskId].control = control;
    // One try per round: a task that could not make the trap possible (another level) stays a plain one.
    if (trap) trapPlan.used = true;
    if (trap && open.includes(trap)) tasks[taskId].trap = trap;
    if (made.machine) tasks[taskId].machine = made.machine;
    const reward = catalog.obstacles[kind].reward ?? null;
    return { id: `o-${taskId.slice(2)}`, kind, taskId, reward, slide: reward === 'slide' && slides.length ? rng.pick(slides) : null };
  };
  /**
   * role 'village': a village with no way around, at the child's level.
   * role 'easy': a detour task, easier than the child's level, preferably a skill already played.
   * role 'stretch': the short route of a choice. A little harder than the child's level, or a
   *   skill the child has not met yet (at level 1). Failing it is allowed: the detour is there.
   */
  const makeObstacle = (at, where, role) => {
    const pool = skillsFor(at, role);
    if (role === 'stretch') {
      const options = [];
      for (const skill of pool) {
        const maxLevel = skills[skill]?.maxLevel ?? 3;
        const level = levelOf(learner, skill);
        if (isNew(skill)) options.push([skill, 1]);
        else if (level < maxLevel) options.push([skill, clamp(level + offsets.stretch, 1, maxLevel)]);
      }
      // The magic machine stretches a level the child has learned: the obstacle as it knows it, but
      // a piece or two must first be made with the machine.
      const magic = new Map(playable(open, at).map((sk) => [sk, machineFor(sk, at)]).filter(([, m]) => m));
      for (const sk of magic.keys()) if (!options.some(([o]) => o === sk)) options.push([sk, magic.get(sk).difficulty]);
      if (options.length) {
        const levels = new Map(options);
        const pick = rng.pick(varied(options.map(([sk]) => sk), at, (sk) => levels.get(sk)));
        const m = magic.get(pick);
        if (m && (m.difficulty === levels.get(pick) || rng.next() < 0.5)) return record(at, where, pick, m.difficulty, 'stretch', false, m);
        const [skill, difficulty] = [pick, levels.get(pick)];
        return record(at, where, skill, difficulty, 'stretch');
      }
      // Everything is at its top level: the top level it is.
    }
    // A learned level comes back whether or not its skill is in the focus.
    const again = playable(open, at).filter((sk) => due.has(sk));
    if (again.length && (role === 'easy' || (!hasChoice && !reviewedLastRound))) {
      const skill = rng.pick(again);
      const level = due.get(skill);
      due.delete(skill);
      return record(at, where, skill, level, role, true);
    }
    const offset = role === 'easy' ? offsets.easy : offsets.village;
    const at1 = (sk) => clamp(levelOf(learner, sk) + offset, 1, skills[sk]?.maxLevel ?? 3);
    // A detour prefers skills already played, unless they would only repeat an automat that
    // stands in this round already while another skill brings a new one.
    let known = role === 'easy' ? pool.filter((sk) => !isNew(sk)) : [];
    if (known.length && varied(pool, at, at1).every((sk) => !known.includes(sk)) && leastSeen(known, at, at1) > leastSeen(pool, at, at1)) known = [];
    const withTrap = role === 'village' && trapPlan && !trapPlan.used && pool.includes(trapPlan.skill);
    const skill = withTrap ? trapPlan.skill : rng.pick(varied(known.length ? known : pool, at, at1));
    const maxLevel = skills[skill]?.maxLevel ?? 3;
    return record(at, where, skill, clamp(levelOf(learner, skill) + offset, 1, maxLevel), role);
  };
  /**
   * A village is a gate: every way to or from it needs its obstacles solved, so no way leads
   * past it, from whatever side the child comes. A bridge needs its own obstacle.
   */
  const addEdge = (from, to, type = 'path') => {
    const e = { id: `e${edges.length + 1}`, from: from.id, to: to.id, type, length: Math.hypot(from.x - to.x, from.y - to.y), requires: [] };
    for (const n of [from, to]) for (const o of n.obstacles ?? []) e.requires.push(o.taskId);
    edges.push(e);
    return e;
  };

  // ----- the places: the ring, a little different every round -----
  const flip = rng.next() < 0.5 ? -1 : 1; // which side is the top
  const stretchX = rng.range(0.96, 1.06);
  const jitter = () => rng.range(-0.15, 0.15);
  const at = {};
  at.start = addNode('start', 0, 0);
  for (const [key, [x, y]] of Object.entries(RING.places)) {
    const keep = key === 'r0' || key === 'r4' || key === 'h'; // the straight way through the middle
    at[key] = addNode('village', x * stretchX + (keep ? 0 : jitter()), y * flip + (keep ? 0 : jitter()), { obstacles: [] });
  }

  // ----- which places hold a task this round -----
  // A place without a task is an open village: its door is open, the way goes through.
  const give = (key, role) => at[key].obstacles.push(makeObstacle('node', at[key].id, role));
  let bridge = null; // the spoke that is a bridge, and the role of its obstacle
  let short = null; // where the short way's task is: 'h' or the bridge
  if (first) give('r0', 'village');
  else {
    const kinds = [];
    if (skillsFor('bridge', 'stretch').length) kinds.push('bridge');
    if (skillsFor('node', 'stretch').length) kinds.push('village');
    // The largest round has two tasks on the short way: a bridge to the island and the island's
    // village, or, where no bridge fits the child, two automats in the island's village.
    const big = size >= RING_MAX;
    const kind = big && kinds.includes('bridge') ? 'bridge' : rng.pick(kinds);
    const spine = size >= 3 ? ['r0', 'r4'] : size === 2 ? [rng.pick(['r0', 'r4'])] : [];
    if (spine.includes('r0')) give('r0', 'village');
    if (kind === 'bridge') {
      bridge = rng.pick([['r0', 'h'], ['h', 'r4']]);
      short = 'bridge';
    } else {
      give('h', 'stretch');
      short = 'h';
    }
    // The bridge's obstacle is made in walking order: before the sides, after the first village.
    if (bridge) bridge.obstacle = makeObstacle('bridge', `b-${at[bridge[0]].id}`, 'stretch');
    if (big) give('h', 'village');
    // Every way round a side costs more tasks than the short way: two villages of a side are
    // enough when the island holds the short task. A bridge can be gone round over the way
    // from the side to the island, so then all three villages of a side; in the largest round
    // the outer village too.
    for (const side of RING.sides) {
      const keys = kind === 'bridge' || big ? [...side.way] : [side.way[0], side.way[2]];
      if (big) keys.splice(1, 0, side.outer);
      for (const key of keys) give(key, 'easy');
    }
    if (spine.includes('r4')) give('r4', 'village');
  }
  const goal = addNode('goal', RING.goal[0] * stretchX, RING.goal[1]);
  at.goal = goal;
  // A dead end with no task: the way to it is always open, and it leads nowhere else.
  at.playground = addNode('playground', ...RING.playground);

  // ----- the ways -----
  for (const [a, b] of RING.ways) {
    const isBridge = bridge && ((bridge[0] === a && bridge[1] === b) || (bridge[0] === b && bridge[1] === a));
    const e = addEdge(at[a], at[b], isBridge ? 'bridge' : 'path');
    if (isBridge) {
      const o = bridge.obstacle;
      // The bridge's task is named after its edge, like every bridge.
      const taskId = `t-${e.id}`;
      tasks[taskId] = { ...tasks[o.taskId], id: taskId, at: e.id };
      delete tasks[o.taskId];
      e.obstacle = { ...o, id: `o-${e.id}`, taskId };
      e.requires.push(taskId);
      bridge.edge = e;
    }
  }

  // ----- the choices: the short way over the island, and a detour round each side -----
  if (!first) {
    const shortTask = short === 'h' ? at.h.obstacles[0].taskId : bridge.edge.obstacle.taskId;
    for (const side of RING.sides) {
      const way = [at.r0, ...side.way.map((k) => at[k]), at.r4];
      const taskIds = [...side.way, side.outer].flatMap((k) => at[k].obstacles.map((o) => o.taskId));
      choices.push({ crossing: at.r0.id, join: at.r4.id, short: { nodes: [at.r0.id, at.h.id, at.r4.id], taskId: shortTask }, detour: { nodes: way.map((n) => n.id), taskIds } });
    }
  }

  const mission = { templateId: template.id, seed, day, regionId, start: 'start', goal: 'goal', nodes, edges, tasks, choices };
  mission.minTasks = minTasks(mission);
  mission.size = mission.minTasks; // the round's size: the least number of tasks on the way home
  return mission;
}

/**
 * The least number of tasks the child must solve to get from the start to the goal: the
 * round's real size. A task counts once, however many ways it locks.
 */
export function minTasks(m, from = m.start, to = m.goal, avoid = null) {
  // Search over (place, tasks needed so far): the same place reached with other tasks is
  // another state, so a way that costs more now but shares its tasks with what lies ahead is
  // not lost. Exact for any map; a round has few tasks, so the states stay few.
  const key = (node, need) => `${node}|${[...need].sort().join(',')}`;
  const seen = new Set();
  const queue = [{ node: from, need: new Set() }];
  while (queue.length) {
    queue.sort((a, b) => a.need.size - b.need.size);
    const { node, need } = queue.shift();
    if (node === to) return need.size;
    const k = key(node, need);
    if (seen.has(k)) continue;
    seen.add(k);
    for (const e of m.edges) {
      if (e.from !== node && e.to !== node) continue;
      if (avoid && (e.requires ?? []).includes(avoid)) continue;
      const next = e.from === node ? e.to : e.from;
      const more = new Set(need);
      for (const t of e.requires ?? []) more.add(t);
      if (!seen.has(key(next, more))) queue.push({ node: next, need: more });
    }
  }
  return Infinity;
}

// ---------- checks ----------

/**
 * Returns a list of problems (empty when the mission is fine):
 * - at every choice the short route has fewer places than the detour, is shorter, costs
 *   fewer tasks, its task is not below the child's level, and no detour task is above it,
 * - the round's size is the number of tasks on the shortest way (`minTasks`),
 * - places keep their distance, paths don't cross, rivers only cross their own bridge.
 */
export function validateMission(m) {
  const problems = [];
  const byId = Object.fromEntries(m.nodes.map((n) => [n.id, n]));
  const routeLength = (ids) => ids.slice(1).reduce((sum, id, i) => sum + dist(byId[ids[i]], byId[id]), 0);

  for (const ch of m.choices ?? []) {
    if (ch.short.nodes.length >= ch.detour.nodes.length) problems.push(`choice ${ch.crossing}: short route has not fewer places`);
    if (routeLength(ch.short.nodes) >= routeLength(ch.detour.nodes)) problems.push(`choice ${ch.crossing}: short route is not shorter`);
    if (ch.detour.taskIds.length <= 1) problems.push(`choice ${ch.crossing}: detour does not cost more tasks`);
    // No way past the short task, whichever it takes, is as cheap as the short way.
    if (minTasks(m, ch.crossing, ch.join, ch.short.taskId) <= minTasks(m, ch.crossing, ch.join)) problems.push(`choice ${ch.crossing}: a way round the short task is as cheap`);
    // Measured against the child, not across skills: the short task stretches (above the
    // child's level, a new skill, or the top level), each detour task is at most the level.
    const short = m.tasks[ch.short.taskId];
    if (short.level != null && short.difficulty < short.level && !short.machine) problems.push(`choice ${ch.crossing}: short route is easier than the child`);
    for (const t of ch.detour.taskIds)
      if (m.tasks[t].level != null ? m.tasks[t].difficulty > m.tasks[t].level : short.difficulty < m.tasks[t].difficulty)
        problems.push(`choice ${ch.crossing}: detour is harder`);
  }
  if (m.size != null && minTasks(m) !== m.size) problems.push(`round needs ${minTasks(m)} tasks, not ${m.size}`);

  for (let i = 0; i < m.nodes.length; i++)
    for (let k = i + 1; k < m.nodes.length; k++)
      if (dist(m.nodes[i], m.nodes[k]) < 1.3) problems.push(`places ${m.nodes[i].id} and ${m.nodes[k].id} too close`);

  const seg = (e) => [byId[e.from], byId[e.to]];
  for (let i = 0; i < m.edges.length; i++) {
    for (let k = i + 1; k < m.edges.length; k++) {
      const a = m.edges[i];
      const b = m.edges[k];
      const shared = [a.from, a.to].some((x) => x === b.from || x === b.to);
      if (!shared && segmentsCross(...seg(a), ...seg(b))) problems.push(`paths ${a.id} and ${b.id} cross`);
    }
    // No place sits on a path it doesn't belong to.
    for (const n of m.nodes) {
      const e = m.edges[i];
      if (n.id !== e.from && n.id !== e.to && pointSegDist(n, ...seg(e)) < 0.7) problems.push(`place ${n.id} on path ${e.id}`);
    }
  }

  for (const bridge of m.edges.filter((e) => e.type === 'bridge')) {
    const [a, b] = seg(bridge);
    const inRiver = (p) => {
      const len = dist(a, b);
      const dx = (b.x - a.x) / len;
      const dy = (b.y - a.y) / len;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const along = Math.abs((p.x - mx) * dx + (p.y - my) * dy);
      const across = Math.abs(-(p.x - mx) * dy + (p.y - my) * dx);
      return along < RIVER.width + 0.35 && across < RIVER.half + 0.45;
    };
    for (const e of m.edges) {
      if (e === bridge) continue;
      const [p, q] = seg(e);
      for (let t = 0; t <= 1; t += 0.05) {
        if (inRiver({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t })) {
          problems.push(`river of ${bridge.id} crosses ${e.id}`);
          break;
        }
      }
    }
    for (const n of m.nodes) if (inRiver(n)) problems.push(`place ${n.id} in river of ${bridge.id}`);
  }
  return problems;
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pointSegDist(p, a, b) {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

function segmentsCross(p1, p2, p3, p4) {
  const d = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const d1 = d(p3, p4, p1);
  const d2 = d(p3, p4, p2);
  const d3 = d(p1, p2, p3);
  const d4 = d(p1, p2, p4);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/**
 * What a task type gets to make an eased task (the child struggled, see learner.js). A type that
 * makes its own smaller numbers (`eases: true`) gets the flag; any other is given the level below,
 * which has the smaller numbers. The task itself keeps its level for the learner model.
 */
export function easedFor(type, difficulty, eased) {
  if (!eased || type.eases) return { difficulty, eased };
  return { difficulty: Math.max(1, difficulty - 1), eased };
}

/** The highest level of a skill the child has learned (see learner.js), or 0. */
export function learnedLevel(learner, skill) {
  const st = learner.skills[skill];
  if (!st) return 0;
  return Math.max(st.review?.level ?? 0, st.level - 1);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
