import { HELP } from './help.js';
import { isHasty } from './traps.js';

/**
 * How big a round is: measured in play, like everything the child can do.
 *
 * The size is the step of the map the child has grown into (generator.js, `MAP_STEPS`): 1 the
 * ring with one side (6 villages), 2 both sides (9), 3 the outer villages too (11), 4 a fourth
 * task on the short way (a bridge to the island, or two automats on it). The short way always
 * holds at least three tasks; the map around it grows. Every child starts with 1. Each round leaves one sign:
 * - **good:** the round went well to the end, no task with trouble.
 * - **tired:** the second half of the round had more trouble than the first, or took more than
 *   twice as long per task; or the child left the round before arriving home after playing at
 *   least one task of it. "Long" is measured against the child's own usual time on that kind of
 *   obstacle (the middle one of its earlier plays, at least USUAL_FROM of them): a ball bridge
 *   takes several times as long as a locker wall, so plain seconds would say which obstacle
 *   came last, not how the child is doing. A task on a kind without a usual time yet is left
 *   out of the comparison.
 * - **ok:** anything else.
 * One round says little (one hard task, a parent who calls the child away), so the size looks at
 * the signs of the last rounds at this size (at most LOOK_BACK):
 * - **Grows** by one after a good round, when none of these rounds was tired.
 * - **Shrinks** by one when SHRINK_AFTER of these rounds were tired.
 * - Otherwise it stays. After a change the signs start again: they were about the old size.
 * The age only sets the upper limit (`maxByAge` in the mission template). A task with trouble
 * was not solved, needed Piko's try or more, or had two mistakes or more. The short route of a
 * choice may be failed (the detour is there for it), and the first tasks on a new kind of
 * obstacle teach how it is played (learner.js, `learning`), so neither counts as trouble or time.
 *
 * State on the learner: stamina = { size, round, log } - round is { since, size } while a round is
 * played; its size is the one it really has (the first rounds are step 1 whatever the size),
 * and growing or shrinking starts from there. log: the signs of the last rounds at this size.
 */
export const LOOK_BACK = 3;
export const SHRINK_AFTER = 2;
export const TROUBLE = { help: HELP.TRY, mistakes: 2 };
export const SLOWER = 2;
/** So many earlier plays on a kind of obstacle give the child's usual time on it. */
export const USUAL_FROM = 2;
/** The first step of the map: the ring with one side (generator.js, `MAP_STEPS`). */
export const MIN_SIZE = 1;

const state = (learner) => {
  const st = (learner.stamina ??= { size: MIN_SIZE, round: null });
  st.log ??= [];
  // A damaged or missing size is the first step.
  if (!(st.size >= MIN_SIZE)) st.size = MIN_SIZE;
  return st;
};

/** The largest round for a child of this age (the largest of the table when the age is unknown). */
export function maxSize(template, age) {
  const table = Object.entries(template.maxByAge ?? {}).map(([a, n]) => [Number(a), n]).sort((a, b) => a[0] - b[0]);
  if (!table.length) return MIN_SIZE;
  if (age == null) return Math.max(...table.map(([, n]) => n));
  let size = table[0][1];
  for (const [from, n] of table) if (age >= from) size = n;
  return Math.max(MIN_SIZE, size);
}

/** The size of the next round for this child. */
export function roundSize(template, learner, age) {
  return Math.max(MIN_SIZE, Math.min(state(learner).size, maxSize(template, age)));
}

/** A task that was hard for the child (see above). */
// Hasty play (taps while the question plays, fast wrong answers; core/traps.js) is trouble too: mostly a tired child.
export const hadTrouble = (r) => r.role !== 'stretch' && !r.learning && (!r.solved || r.maxHelp >= TROUBLE.help || (r.mistakes ?? 0) >= TROUBLE.mistakes || isHasty(r));

/**
 * A round starts. One that is still open, with a task played, was left before the child arrived
 * home: a tired sign. (A round left before any task says nothing about the child's stamina.)
 */
export function beginRound(learner, template, age, now = Date.now()) {
  const st = state(learner);
  if (st.round && learner.history.some((r) => r.at >= st.round.since && r.obstacle !== 'station')) {
    apply(st, 'tired', Math.min(st.size, maxSize(template, age)), maxSize(template, age));
  }
  st.round = { since: now };
}

/** The round that is played has this step (generator.js: mission.step). */
export function playing(learner, size) {
  const st = state(learner);
  if (st.round) st.round.size = size;
}

/**
 * The child arrived home: grow, shrink or stay, from the tasks of this round in the history and
 * the signs of the rounds before. Returns 'grow', 'shrink' or 'stay'.
 */
export function endRound(learner, template, age) {
  const st = state(learner);
  const since = st.round?.since ?? Infinity;
  const played = st.round?.size ?? st.size;
  st.round = null;
  // The magic machine counts besides the obstacle it stands at (round.js): one task, not two.
  // The first tasks on a new kind of obstacle are for learning how it is played. Sheets at a
  // practice station are the child's own choice: they say nothing about the size of a round.
  const tasks = learner.history.filter((r) => r.at >= since && r.skill !== 'transform' && r.obstacle !== 'station');
  const measured = tasks.filter((r) => !r.learning);
  const max = maxSize(template, age);
  const half = Math.floor(measured.length / 2);
  const first = measured.slice(0, half);
  const last = measured.slice(measured.length - half);
  const trouble = (list) => list.filter(hadTrouble).length;
  let sign = 'ok';
  const time = pace(learner.history.filter((r) => r.at < since), measured);
  if (half > 0 && (trouble(last) > trouble(first) || (time(first) > 0 && time(last) > SLOWER * time(first)))) sign = 'tired';
  else if (!tasks.some(hadTrouble)) sign = 'good';
  return apply(st, sign, Math.max(MIN_SIZE, Math.min(played, max)), max);
}

/** Adds a round's sign and changes the size from the last signs. Returns 'grow', 'shrink' or 'stay'. */
function apply(st, sign, size, max) {
  st.log = [...(st.log ?? []), sign].slice(-LOOK_BACK);
  const tired = st.log.filter((s) => s === 'tired').length;
  let change = 'stay';
  if (tired >= SHRINK_AFTER) change = 'shrink';
  else if (sign === 'good' && tired === 0) change = 'grow';
  const next = change === 'shrink' ? Math.max(MIN_SIZE, size - 1) : change === 'grow' ? Math.min(max, size + 1) : size;
  if (change !== 'stay') st.log = [];
  st.size = next;
  return change;
}

/**
 * How long tasks took, as a function of a list of tasks: on average, each against the child's
 * usual time on its kind of obstacle (1 is as usual, 2 twice as long). `before` are the tasks
 * played before the round; `tasks` those of the round. A task on a kind without a usual time
 * yet does not count; 0 when no task of the list counts. Tasks that do not name their obstacle
 * (learners from before it was kept) are compared by their plain seconds.
 */
function pace(before, tasks) {
  if (!tasks.some((r) => r.obstacle)) return (list) => average(list.filter((r) => r.seconds > 0).map((r) => r.seconds));
  const usual = new Map();
  for (const kind of new Set(tasks.map((r) => r.obstacle))) {
    const times = before.filter((r) => r.obstacle === kind && !r.learning && r.skill !== 'transform' && r.seconds > 0).map((r) => r.seconds).sort((a, b) => a - b);
    if (times.length >= USUAL_FROM) usual.set(kind, (times[Math.floor((times.length - 1) / 2)] + times[Math.ceil((times.length - 1) / 2)]) / 2);
  }
  return (list) => average(list.filter((r) => r.seconds > 0 && usual.has(r.obstacle)).map((r) => r.seconds / usual.get(r.obstacle)));
}

const average = (list) => (list.length ? list.reduce((sum, x) => sum + x, 0) / list.length : 0);
