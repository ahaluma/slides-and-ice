import { createRng } from './random.js';
import { levelOf, isEased, dueReviews, dayNumber } from './learner.js';
import { openSkills, isSkillOpen, focusSkills, depthOf, FOCUS, hasReached, SHOWN } from './skills.js';
import { roundSize } from './stamina.js';
import { magicLevel, machineOpen, machineLevels } from '../machines/magic/logic.js';
import { HELP } from './help.js';
import { solvableTask } from './witness.js';
import { activeTrap, trapsOpen, trapsControl, hastyNow } from './traps.js';
import { askedKeys } from './asked.js';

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
 * learner model and the catalog. Every round is played on one way from the signpost to the
 * ice-cream shop (`WAY`); how long it is and what stands on it is generated:
 *
 * - **Nodes and edges.** A `village` is a node with one obstacle (an automat). Every village
 *   holds one in every round: every door on the map is closed, only the shop and the playground
 *   stand open. A village is a gate: every way to or from it needs its obstacle solved, so no
 *   way leads past it from any side. A `bridge` is an edge that is one obstacle. Every obstacle
 *   carries one task and has a slide behind it.
 * - **Size = tasks on the way.** How big a round is, is the number of tasks the child must solve
 *   on the way to the goal (`minTasks`): two in the smallest round (`WAY_MIN`), seven in the
 *   largest (`WAY_MAX`). The size is measured in play (stamina.js) and capped by the age; the
 *   first rounds (`choiceFrom`) are the smallest. The way grows longer, not wider.
 * - **The playground** hangs off a fork after the second last task and before the last: a dead
 *   end with games.
 * - **A second way only where it is needed.** From three tasks on, one task in the middle may
 *   stretch the child: an automat a little harder than the child's level, a skill the child has
 *   not met yet, or a bridge. Failing it is allowed, because only there a detour leads round it,
 *   over two easy villages on one side of the way. The detour costs more tasks than the way
 *   over the stretch. The first and the last task have no way round and stay at the child's
 *   level, like every other task on the way. (Offsets from the template's `difficulty`.)
 *   `validateMission` checks this rule.
 * - **A bridge at the child's level.** A third of the skill tree has only bridges. So from three
 *   tasks on, a round whose stretch is not a bridge lays one bridge on the way at the child's
 *   level, with no way round, like a village (`levelBridge`), while the bridges have a focus skill
 *   or a learned level of a bridge-only skill is due (it comes back there).
 * - **Which automat.** A place gets its obstacle from the skill the child should practise: a task
 *   type of that skill, then one of its obstacles that fits the child's level (see
 *   catalog.js, `obstaclesForChild`). Among those, a kind that this round has shown least comes
 *   first, and skills that can bring such a kind are preferred, so a round mixes its automats.
 *   On the short way an automat stands at most once: where every focus skill would bring one
 *   that stands there already (many skills have only the question gate), another open skill at
 *   the child's level takes the place, if one brings a new automat.
 * - **Only open skills, and few at once.** A task trains a skill the child can meet now: one
 *   whose prerequisites in the skill tree the child has shown (see skills.js). Villages and short
 *   routes take the few skills the child is working on now (`focusSkills`, chosen apart for the
 *   villages and for the bridges, from the skills each can bring); only where none of
 *   them has an obstacle, any open skill. Detours take any open skill, preferably one already
 *   played. The age plays no part in which skill or level comes; `age` sets only the size.
 * - **Learned things come back.** A level that is due again (see learner.js) is asked in the
 *   first or the last village (one per round, so a child who never takes a detour meets it too),
 *   further ones on an easy detour, where the round has one. A skill that only bridges bring comes
 *   back on the bridge at the child's level.
 * - **Only heard.** On a device without speech, a skill that needs one only heard (numerals) opens
 *   with its stand-in (skills.js, `quiet`).
 * - **Smaller numbers after struggling.** A task at the child's level is `eased` when the
 *   learner says so. A task type that cannot make smaller numbers itself is played at the level
 *   below (`easedFor`).
 *   `focus` is how many skills that is (the play tests set more, to reach every obstacle).
 * - **Not the same question again.** Each task is made so that it is none of the questions of its
 *   task type the child was asked lately, nor one this round asks already (core/asked.js). A level
 *   with only a few questions is dealt like a deck of cards: every one before any comes back.
 * - **Variety between rounds.** Among automats (and task types) this round has shown equally
 *   often, the ones the last rounds showed less come first (`latelyPlayed`, the last LATELY tasks).
 *   This only breaks ties, once the skill is chosen: which skills and levels come, and the variety
 *   within the round, stay as they were.
 * - **Every round looks a little new:** which side the detour lies on, where the stretch
 *   stands and whether it is a bridge, the places a little off the line, the task kinds and the slides
 *   are random (seeded), and the result is checked so that paths, rivers and places don't
 *   overlap.
 */
export function generateMission({
  template,
  regions,
  learner,
  catalog: all,
  skills,
  seed,
  age,
  day = dayNumber(),
  sound = true,
  focus = FOCUS,
}) {
  // A device that cannot speak gets no automat whose question is only heard.
  const catalog = sound ? all : all.quiet();
  const rng = createRng(seed);
  const regionId = rng.pick(template.regions);
  const region = regions[regionId];
  const first = learner.missionsCompleted < (template.choiceFrom ?? 0);
  const size = first ? WAY_MIN : planSize(template, learner, age);

  for (let attempt = 0; attempt < 60; attempt++) {
    const mission = build({ size, first, template, region, regionId, learner, catalog, skills, rng, seed, day, focus });
    if (validateMission(mission).length === 0) return mission;
  }
  // Extremely unlikely: fall back to the smallest round, checked like every other.
  let small = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    small = build({
      size: WAY_MIN,
      first: true,
      template,
      region,
      regionId,
      learner,
      catalog,
      skills,
      rng,
      seed,
      day,
      focus,
    });
    if (validateMission(small).length === 0) break;
  }
  return small;
}

/** How many of the last tasks count as the last rounds, for the variety between rounds. */
export const LATELY = 10;

/**
 * The obstacle kinds and task types of the last LATELY tasks played on the way (not the question gate's
 * questions, not the magic machine), each with how often: { kinds, types } (Maps).
 */
export function latelyPlayed(history = [], n = LATELY) {
  const kinds = new Map();
  const types = new Map();
  const last = history.filter((r) => r.obstacle && r.obstacle !== 'station' && r.skill !== 'transform').slice(-n);
  for (const r of last) {
    kinds.set(r.obstacle, (kinds.get(r.obstacle) ?? 0) + 1);
    if (r.taskType) types.set(r.taskType, (types.get(r.taskType) ?? 0) + 1);
  }
  return { kinds, types };
}

/**
 * The size of the next round: measured in play (stamina.js), at most what the age allows and
 * what the template has plans for.
 */
export function planSize(template, learner, age) {
  return Math.max(WAY_MIN, Math.min(roundSize(template, learner, age), WAY_MAX));
}

/**
 * The map of every round: one way from the signpost on the left to the ice-cream shop on the
 * right, in grid units. Villages stand along it, each with a task; the way grows longer with the
 * child, from two villages to seven tasks. After the second last task a fork leads to the
 * playground, a dead end. Where one task stretches the child, a detour over two easy villages
 * leads round it on one side; nowhere else does the map grow wide.
 */
export const WAY = {
  start: 2, // from the signpost to the first village
  step: 3.2, // from one village to the next
  bridge: 4.6, // the way that is a bridge: long enough for its stream and the detour beside it
  fork: 1.7, // from the second last task to the fork, and from the fork to the last village
  goal: 2.4, // from the last village to the shop
  playground: 1.9, // beside the fork
  detour: 2.7, // how far the detour's villages lie off the way
};
/** The smallest round: two villages on the way to the shop. */
export const WAY_MIN = 2;
/** The largest round: seven tasks on the way. */
export const WAY_MAX = 7;

function build({
  size,
  first,
  template,
  region,
  regionId,
  learner,
  catalog,
  skills,
  rng,
  seed,
  day,
  focus: focusSize,
}) {
  const nodes = [];
  const edges = [];
  const tasks = {};
  const choices = [];
  const offsets = { village: 0, stretch: 1, easy: -1, ...template.difficulty };
  const slides = catalog.playthings.slide?.kinds ?? [];
  let freshSlides = [];
  /** A slide that this round does not have yet; only when all are used up they start again. */
  const nextSlide = () => {
    if (!freshSlides.length) freshSlides = [...slides];
    const kind = rng.pick(freshSlides);
    freshSlides = freshSlides.filter((k) => k !== kind);
    return kind;
  };
  let count = 0;
  const id = (prefix) => `${prefix}${++count}`;

  const addNode = (type, x, y, extra = {}) => {
    const prefix = { village: 'v', crossing: 'c', junction: 'n' }[type];
    const n = { id: prefix ? id(prefix) : type, type, x, y, ...extra };
    nodes.push(n);
    return n;
  };
  const playable = (list, at) => list.filter((s) => catalog.taskTypesFor(s, at).length);
  // On a device without speech a skill only heard (numerals) cannot be played: what needs it opens
  // with its stand-in (skills.js, `quiet`).
  const canPlay = (sk) => playable([sk], 'node').length > 0 || playable([sk], 'bridge').length > 0;
  const open = openSkills(skills, learner, canPlay);
  // The focus of each kind of place: the villages from the skills a village can bring, the
  // bridges from those a bridge can bring. A skill that has only bridges then takes no village's
  // place in the focus (it would stay there, with few tries, and leave the villages one skill).
  const focusAt = {
    node: focusSkills(skills, learner, playable(open, 'node'), focusSize),
    bridge: focusSkills(skills, learner, playable(open, 'bridge'), focusSize),
  };
  // Only when the catalog has no obstacle for any open skill at a village (a catalog without the
  // root's automat, as in some tests): the skills nearest the root that it has.
  const nearest = (at) => {
    const all = playable(
      Object.keys(skills).filter((id) => !skills[id].tool),
      at,
    );
    const d = Math.min(...all.map((id) => depthOf(skills, id)));
    return all.filter((id) => depthOf(skills, id) === d);
  };
  /** Skills for a place: the focus first, else any open skill there. A bridge may have none. */
  const skillsFor = (at, role) => {
    const fit = role === 'easy' ? [] : focusAt[at];
    if (fit.length) return fit;
    const any = playable(open, at);
    return any.length || at === 'bridge' ? any : nearest(at);
  };
  const isNew = (skill) => (learner.skills[skill]?.attempts ?? 0) === 0 && levelOf(learner, skill) === 1;
  // Learned levels that are due again; each is asked at most once per round.
  const due = new Map(dueReviews(learner, day).map((r) => [r.skill, r.level]));
  // At most one task per round is made for a trap (core/traps.js): of the focus skills that a village
  // can bring, the active trap seen most. Not after hasty play: a hasty mistake teaches nothing.
  const trapPlan = (() => {
    if (hastyNow(learner.history)) return null;
    const found = focusAt.node
      .map((skill) => ({ skill, trap: activeTrap(learner.skills[skill], day) }))
      .filter((c) => c.trap)
      .sort((a, b) => b.trap.seen - a.trap.seen || a.skill.localeCompare(b.skill));
    return found.length ? { skill: found[0].skill, id: found[0].trap.id, used: false } : null;
  })();

  /** Makes the task and the obstacle that carries it. `at` is 'node' or 'bridge', `where` the id of the place. */
  // Automats (and bridges) already standing in this round: the next place prefers another kind,
  // so a round does not show the same machine again and again.
  const used = new Map();
  // The keys of the questions this round asks already, by task type.
  const roundKeys = new Map();
  // Automats on the way (every task that is not on the detour): a
  // place there prefers a kind that does not stand there yet, so the short way does not show,
  // say, the question gate three times.
  const onShort = new Set();
  const preferNew = (ids, role) => {
    if (role === 'easy') return ids;
    const fresh = ids.filter((k) => !onShort.has(k));
    return fresh.length ? fresh : ids;
  };
  // Automats and task types of the last rounds (`lately`): among those this round has shown
  // equally often, the ones the last rounds showed less come first.
  const lately = latelyPlayed(learner.history);
  const shown = (k) => (used.get(k) ?? 0) * 100 + (lately.kinds.get(k) ?? 0);
  const fresh = (ids) => {
    const least = Math.min(...ids.map(shown));
    return ids.filter((k) => shown(k) === least);
  };
  /** The kinds of obstacle a skill can bring at a place, for this child at this difficulty. */
  const kindsFor = (skill, at, difficulty) =>
    catalog.taskTypesFor(skill, at).flatMap((t) => catalog.obstaclesForChild(t, at, { difficulty }));
  /** How often the least shown kind a skill can bring stands in this round already. */
  // The last rounds play no part here: they must not keep a skill whose only automat came lately from its practice.
  const seenOf = (sk, at, levelOf) => Math.min(...kindsFor(sk, at, levelOf(sk)).map((k) => used.get(k) ?? 0));
  const leastSeen = (list, at, levelOf) => Math.min(...list.map((sk) => seenOf(sk, at, levelOf)));
  /** Among skills, prefer those that can bring an obstacle kind this round has shown least. */
  const varied = (list, at, levelOf) => {
    if (list.length < 2) return list;
    const least = leastSeen(list, at, levelOf);
    return list.filter((sk) => seenOf(sk, at, levelOf) === least);
  };

  /** The obstacles of a task type that take a magic machine this child may meet, for this child at this difficulty. */
  const machineKinds = (t, at, difficulty) =>
    t.withMachine
      ? catalog.obstaclesForChild(t, at, { difficulty }).filter((k) => machineOpen(catalog.obstacles[k].machine))
      : [];
  /**
   * Whether a skill comes with the magic machine here: only at a level of it the child has
   * learned without the machine, only when the child may meet the machine (skill `transform`),
   * and not again on a day when the machine failed twice. Returns { difficulty, level } or null.
   */
  const machineFor = (skill, at) => {
    if (!skills.transform || !isSkillOpen(skills, learner, 'transform')) return null;
    const difficulty = learnedLevel(learner, skill);
    if (!difficulty || !catalog.taskTypesFor(skill, at).some((t) => machineKinds(t, at, difficulty).length))
      return null;
    const lost = learner.history.filter(
      (r) => r.skill === 'transform' && r.day === day && (!r.solved || r.maxHelp >= HELP.SOLVE),
    );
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
    const trap =
      trapPlan && !trapPlan.used && role === 'village' && !review && !machine && skill === trapPlan.skill
        ? trapPlan.id
        : null;
    if (trap && types.some((t) => t.trapOf)) types = types.filter((t) => t.trapOf);
    const kindsOf = (t) =>
      preferNew(machine ? machineKinds(t, at, difficulty) : catalog.obstaclesForChild(t, at, { difficulty }), role);
    // A task type that brings a kind new to the short way first; then the kind least shown.
    const leastOf = (t) =>
      (kindsOf(t).some((k) => !onShort.has(k)) || role === 'easy' ? 0 : 1000) + Math.min(...kindsOf(t).map(shown));
    const least = Math.min(...types.map(leastOf));
    // Of the task types that are as good, one the last rounds played least (a door asks for an
    // amount, a digit or what is missing: not the same of them every round).
    const best = types.filter((t) => leastOf(t) === least);
    const rare = Math.min(...best.map((t) => lately.types.get(t.id) ?? 0));
    const type = rng.pick(best.filter((t) => (lately.types.get(t.id) ?? 0) === rare));
    const kind = rng.pick(fresh(kindsOf(type)));
    used.set(kind, (used.get(kind) ?? 0) + 1);
    if (role !== 'easy') onShort.add(kind);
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
    const made = solvableTask(
      kind,
      type,
      { ...easedFor(type, difficulty, eased), rng, region, obstacle: kind, digits, ...(trap ? { trap } : {}) },
      // Not a question the child was asked lately, nor one this round asks already (core/asked.js).
      { machine: wanted, recent: [...askedKeys(learner, type.id), ...(roundKeys.get(type.id) ?? [])] },
    );
    roundKeys.set(type.id, [...(roundKeys.get(type.id) ?? []), made.key]);
    tasks[taskId] = {
      id: taskId,
      type: type.id,
      obstacle: kind,
      skill,
      difficulty,
      role,
      level,
      fresh: isNew(skill),
      eased,
      review,
      at: where,
      params: made.params,
      key: made.key,
      guess: guessOf(type, made.params),
    };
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
    return {
      id: `o-${taskId.slice(2)}`,
      kind,
      taskId,
      reward,
      slide: reward === 'slide' && slides.length ? nextSlide() : null,
    };
  };
  /**
   * role 'village': a village with no way around, at the child's level.
   * role 'easy': a detour task, easier than the child's level, preferably a skill already played.
   * role 'stretch': the short route of a choice. A little harder than the child's level, or a
   *   skill the child has not met yet (at level 1). Failing it is allowed: the detour is there.
   */
  /**
   * On the short way, skills that bring an automat the short way does not show yet: of the
   * focus first, else any other open skill at the child's level, else the focus as it is.
   */
  const newOnShort = (pool, at, role) => {
    if (role === 'easy') return pool;
    const lvl = (sk) =>
      clamp(
        levelOf(learner, sk) + (role === 'stretch' ? offsets.stretch : offsets.village),
        1,
        skills[sk]?.maxLevel ?? 3,
      );
    const bringsNew = (sk) => kindsFor(sk, at, lvl(sk)).some((k) => !onShort.has(k));
    const fit = pool.filter(bringsNew);
    if (fit.length) return fit;
    const others = playable(open, at).filter((sk) => !skills[sk].tool && !pool.includes(sk) && bringsNew(sk));
    return others.length ? others : pool;
  };
  const makeObstacle = (at, where, role) => {
    const pool = newOnShort(skillsFor(at, role), at, role);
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
      const magic = new Map(
        playable(open, at)
          .map((sk) => [sk, machineFor(sk, at)])
          .filter(([, m]) => m),
      );
      for (const sk of magic.keys()) if (!options.some(([o]) => o === sk)) options.push([sk, magic.get(sk).difficulty]);
      if (options.length) {
        const levels = new Map(options);
        const pick = rng.pick(
          varied(
            options.map(([sk]) => sk),
            at,
            (sk) => levels.get(sk),
          ),
        );
        const m = magic.get(pick);
        if (m && (m.difficulty === levels.get(pick) || rng.next() < 0.5))
          return record(at, where, pick, m.difficulty, 'stretch', false, m);
        const [skill, difficulty] = [pick, levels.get(pick)];
        return record(at, where, skill, difficulty, 'stretch');
      }
      // Everything is at its top level: the top level it is.
    }
    // A learned level comes back whether or not its skill is in the focus.
    const again = playable(open, at).filter((sk) => due.has(sk));
    if (again.length && role === 'easy') {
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
    if (
      known.length &&
      varied(pool, at, at1).every((sk) => !known.includes(sk)) &&
      leastSeen(known, at, at1) > leastSeen(pool, at, at1)
    )
      known = [];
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
    const e = {
      id: `e${edges.length + 1}`,
      from: from.id,
      to: to.id,
      type,
      length: Math.hypot(from.x - to.x, from.y - to.y),
      requires: [],
    };
    for (const n of [from, to]) for (const o of n.obstacles ?? []) e.requires.push(o.taskId);
    edges.push(e);
    return e;
  };

  // ----- the way: a line of villages that grows with the child -----
  // `size` is the number of tasks on the way home (WAY_MIN to WAY_MAX). Every village holds a
  // task: every door is closed. One task in the middle may stretch the child (a village above
  // the child's level, or a bridge); only then the way gets a second way round it, a detour over
  // two easy villages. The first rounds and the smallest round are a plain line.
  const W = WAY;
  const flip = rng.next() < 0.5 ? -1 : 1; // which side the detour lies on; the playground lies on the other
  const jitter = () => rng.range(-0.12, 0.12);
  const wave = () => rng.range(-0.3, 0.3); // the line is not drawn with a ruler
  const slots = Math.max(WAY_MIN, Math.min(size, WAY_MAX));
  // A learned level of a skill that only a bridge can bring comes back on the round's bridge at
  // the child's level (below), never on the stretch: a review must be met on the way.
  const bridgeReviews = [...due.keys()].filter(
    (sk) => playable([sk], 'bridge').length && !playable([sk], 'node').length,
  );
  const bridgeReview = !first && bridgeReviews.length ? { skill: rng.pick(bridgeReviews) } : null;
  if (bridgeReview) {
    bridgeReview.level = due.get(bridgeReview.skill);
    due.delete(bridgeReview.skill);
  }
  const kinds = [];
  if (skillsFor('bridge', 'stretch').length) kinds.push('bridge');
  if (skillsFor('node', 'stretch').length) kinds.push('village');
  // The review needs the round's one bridge at the child's level: the stretch is a village then.
  if (bridgeReview && kinds.includes('village') && kinds.length > 1) kinds.splice(kinds.indexOf('bridge'), 1);
  // The stretch is never the first or the last task: those have no way round.
  const stretch =
    !first && slots >= 3 && kinds.length ? { slot: 2 + rng.int(0, slots - 3), kind: rng.pick(kinds) } : null;

  // One learned level that is due comes back in the first or the last village (at the learned
  // level, never above the child's): a child who never takes a detour still meets it. Further
  // due levels wait on the detour.
  const villageReviews = [...due.keys()].filter((sk) => playable([sk], 'node').length);
  const review = villageReviews.length ? { slot: rng.pick([1, slots]), skill: rng.pick(villageReviews) } : null;
  if (review) {
    review.level = due.get(review.skill);
    due.delete(review.skill);
  }
  // The bridge at the child's level: a third of the skill tree (shapes, patterns, lengths, ...)
  // has only bridges, and the skills after them wait until it is shown. So every round after the
  // first ones whose stretch is not a bridge lays one bridge on the way, at the child's level and
  // with no way round, like a village: where the bridges have a focus skill, or a learned level of
  // theirs is due. Never the first or the last task (a village each: the only way in and out).
  // Right before or after the stretch, a plaza (`crossing`) on the bank nearer the stretch is where
  // the detour leaves or joins, so the detour leads round the stretch only, never round the bridge.
  const bridgeSlots = Array.from({ length: slots - 2 }, (_, i) => i + 2).filter((s) => s !== stretch?.slot);
  const levelBridge =
    !first && stretch?.kind !== 'bridge' && (bridgeReview || focusAt.bridge.length) && bridgeSlots.length
      ? { slot: rng.pick(bridgeSlots) }
      : null;
  const village = (x, y, role, slot = 0) => {
    const n = addNode('village', x, y, { obstacles: [] });
    n.obstacles.push(
      review?.slot === slot && role === 'village'
        ? record('node', n.id, review.skill, review.level, role, true)
        : makeObstacle('node', n.id, role),
    );
    return n;
  };

  // The places along the way, in walking order, so the tasks are made in walking order too.
  const start = addNode('start', 0, 0);
  const line = [start]; // the nodes of the way, from the signpost to the shop
  let x = 0;
  let bridge = null; // { from, obstacle }: the way from `from` to the next place is a bridge
  let fork = null; // the place where the playground hangs off: after the second last task
  let detour = null; // { from, to }: the places before and after the stretch
  let shortTask = null;
  const place = (node) => {
    if (bridge && !bridge.to) bridge.to = node;
    if (detour && !detour.to && node !== detour.over) detour.to = node;
    line.push(node);
    return node;
  };
  for (let slot = 1; slot <= slots; slot++) {
    if (slot === slots) {
      // After the second last task, before the last: the fork with the playground.
      x += bridge && !bridge.to ? W.bridge : W.fork;
      fork = place(addNode('junction', x, 0));
      x += W.fork;
      place(village(x, 0, 'village', slot));
      continue;
    }
    if (levelBridge?.slot === slot) {
      // Right after the stretch: the detour joins on a plaza before the bridge.
      if (stretch && stretch.slot === slot - 1) {
        x += W.fork;
        place(addNode('crossing', x, 0));
      }
      const where = `b-${line.at(-1).id}`;
      bridge = {
        from: line.at(-1),
        to: null,
        stretch: false,
        obstacle: bridgeReview
          ? record('bridge', where, bridgeReview.skill, bridgeReview.level, 'village', true)
          : makeObstacle('bridge', where, 'village'),
      };
      continue;
    }
    const isStretch = stretch?.slot === slot;
    // Right after the bridge at the child's level: the detour leaves from a plaza on its far bank.
    if (isStretch && bridge && !bridge.to) {
      x += W.bridge;
      place(addNode('crossing', x, 0));
    }
    if (isStretch) detour = { from: line.at(-1), to: null, over: null };
    if (isStretch && stretch.kind === 'bridge') {
      bridge = {
        from: line.at(-1),
        to: null,
        stretch: true,
        obstacle: makeObstacle('bridge', `b-${line.at(-1).id}`, 'stretch'),
      };
      continue;
    }
    x += bridge && !bridge.to ? W.bridge : slot === 1 ? W.start : W.step;
    const n = village(x, slot === 1 ? 0 : wave(), isStretch ? 'stretch' : 'village', slot);
    if (isStretch) {
      detour.over = n;
      shortTask = n.obstacles[0].taskId;
    }
    place(n);
  }
  const goal = addNode('goal', x + W.goal, 0);
  line.push(goal);
  const playground = addNode('playground', fork.x, W.playground * flip);

  // The detour: two easy villages beside the stretch, on one side only.
  let around = null;
  if (detour) {
    const { from, to } = detour;
    const span = to.x - from.x;
    const inset = Math.min(1.1, span * 0.22);
    around = [
      village(from.x + inset + jitter(), -W.detour * flip + jitter(), 'easy'),
      village(to.x - inset + jitter(), -W.detour * flip + jitter(), 'easy'),
    ];
  }

  // ----- the ways -----
  for (let i = 1; i < line.length; i++) {
    const isBridge = bridge && bridge.from === line[i - 1] && bridge.to === line[i];
    const e = addEdge(line[i - 1], line[i], isBridge ? 'bridge' : 'path');
    if (isBridge) {
      const o = bridge.obstacle;
      // The bridge's task is named after its edge, like every bridge.
      const taskId = `t-${e.id}`;
      tasks[taskId] = { ...tasks[o.taskId], id: taskId, at: e.id };
      delete tasks[o.taskId];
      e.obstacle = { ...o, id: `o-${e.id}`, taskId };
      e.requires.push(taskId);
      if (bridge.stretch) shortTask = taskId;
    }
  }
  // A dead end with no task: the way to it is open as soon as the child stands at the fork.
  addEdge(fork, playground);
  if (around) {
    addEdge(detour.from, around[0]);
    addEdge(around[0], around[1]);
    addEdge(around[1], detour.to);
    // ----- the choice: straight on over the stretch, or round it over the two easy villages -----
    const short = [detour.from, detour.over, detour.to].filter(Boolean).map((n) => n.id);
    choices.push({
      crossing: detour.from.id,
      join: detour.to.id,
      short: { nodes: short, taskId: shortTask },
      detour: {
        nodes: [detour.from, ...around, detour.to].map((n) => n.id),
        taskIds: around.map((n) => n.obstacles[0].taskId),
      },
    });
  }

  const mission = {
    templateId: template.id,
    seed,
    day,
    regionId,
    start: 'start',
    goal: 'goal',
    nodes,
    edges,
    tasks,
    choices,
  };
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
  // The tasks needed are bits of a number (a round has far fewer than 31 tasks), so a state is cheap to compare.
  const bit = new Map();
  for (const e of m.edges) for (const t of e.requires ?? []) if (!bit.has(t)) bit.set(t, 1 << bit.size);
  if (bit.size > 30) throw new Error(`minTasks: ${bit.size} tasks are too many`);
  const count = (mask) => {
    let n = 0;
    for (let x = mask; x; x &= x - 1) n++;
    return n;
  };
  const around = new Map();
  for (const e of m.edges) {
    if (avoid && (e.requires ?? []).includes(avoid)) continue;
    const mask = (e.requires ?? []).reduce((acc, t) => acc | bit.get(t), 0);
    for (const [a, b] of [
      [e.from, e.to],
      [e.to, e.from],
    ]) {
      if (!around.has(a)) around.set(a, []);
      around.get(a).push({ next: b, mask });
    }
  }
  // The states wait in buckets by how many tasks they need, so the cheapest comes first.
  const seen = new Set();
  const buckets = [[{ node: from, need: 0 }]];
  for (let size = 0; size < buckets.length; size++) {
    const bucket = buckets[size] ?? [];
    for (let i = 0; i < bucket.length; i++) {
      const { node, need } = bucket[i];
      if (node === to) return size;
      const k = `${node}|${need}`;
      if (seen.has(k)) continue;
      seen.add(k);
      for (const { next, mask } of around.get(node) ?? []) {
        const more = need | mask;
        if (!seen.has(`${next}|${more}`)) (buckets[count(more)] ??= []).push({ node: next, need: more });
      }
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
    if (ch.short.nodes.length >= ch.detour.nodes.length)
      problems.push(`choice ${ch.crossing}: short route has not fewer places`);
    if (routeLength(ch.short.nodes) >= routeLength(ch.detour.nodes))
      problems.push(`choice ${ch.crossing}: short route is not shorter`);
    if (ch.detour.taskIds.length <= 1) problems.push(`choice ${ch.crossing}: detour does not cost more tasks`);
    // No way past the short task, whichever it takes, is as cheap as the short way.
    if (minTasks(m, ch.crossing, ch.join, ch.short.taskId) <= minTasks(m, ch.crossing, ch.join))
      problems.push(`choice ${ch.crossing}: a way round the short task is as cheap`);
    // Measured against the child, not across skills: the short task stretches (above the
    // child's level, a new skill, or the top level), each detour task is at most the level.
    const short = m.tasks[ch.short.taskId];
    if (short.level != null && short.difficulty < short.level && !short.machine)
      problems.push(`choice ${ch.crossing}: short route is easier than the child`);
    for (const t of ch.detour.taskIds)
      if (
        m.tasks[t].level != null ? m.tasks[t].difficulty > m.tasks[t].level : short.difficulty < m.tasks[t].difficulty
      )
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
      if (n.id !== e.from && n.id !== e.to && pointSegDist(n, ...seg(e)) < 0.7)
        problems.push(`place ${n.id} on path ${e.id}`);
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
