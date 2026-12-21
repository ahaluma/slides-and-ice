/**
 * Traps: named wrong answers (docs/learner-model.md).
 *
 * Most wrong answers of children aged 4 to 6 are not random: the child gives the total instead
 * of the missing part, counts what fell out instead of what is left, trusts the longer row. A
 * task type that knows such a wrong answer names it (`trapOf(params, answer)`) and says which
 * ones a task makes possible (`trapsOpen(params)`). This module keeps, per skill, which traps a
 * child falls into, and when one is worth a task of its own.
 *
 * A trap per skill: { seen, days, state, clean, due }
 *   seen:  tasks in which it showed (not fast, not while learning the automat)
 *   days:  the last days it showed, at most 3
 *   state: 'watch' (shown once), 'active' (shown in TRAP_SEEN tasks), 'gone' (TRAP_CLEAN clean
 *          tasks with it open), 'check' (gone, and due again after TRAP_CHECK_DAYS)
 *   clean: clean tasks in a row with it open, since it became active
 *   due:   the day a gone trap is asked once more, or null (gone for good)
 *   closed: tasks in a row (not learning) in which it could not happen; after TRAP_CLOSED an
 *          active trap waits again (`watch`) and a check ends: the level changed, the task no
 *          longer makes it possible, and it would hold a village in every round for nothing
 *   control: for a trap in NEEDS_CONTROL, whether the last task of the same kind without the trap
 *          (`control`) was clean. Such a trap is only active when it was: a child who also fails
 *          where nothing misleads is guessing, not falling into the trap.
 *
 * Rules:
 * - One slip is not a trap: it takes TRAP_SEEN different tasks.
 * - Off by one (`SLIP`) is saved but never becomes active: it is the common counting slip.
 * - A wrong answer faster than FAST_MS is saved with `fast`, but does not count: a quick tap or a
 *   guess says nothing about the idea behind it.
 * - Time never counts against the child: a slow answer is thinking.
 */
export const FAST_MS = 1500;
export const TRAP_SEEN = 2;
export const TRAP_CLEAN = 2;
export const TRAP_CHECK_DAYS = 5;
export const SLIP = 'off-by-one';
/** After this many tasks in a row in which a trap could not happen, it waits again. */
export const TRAP_CLOSED = 4;
/**
 * Traps that every wrong answer of a task can look like (two jars: any wrong pour puts the wider
 * row into the large jar). They count only when the child gets the same task without the trap right.
 */
export const NEEDS_CONTROL = new Set(['longer-row']);
/** At most this many traps are kept per task in the history. */
export const TRAPS_PER_TASK = 3;

/** Hasty play in a task: taps while the question still plays, and fast wrong answers. */
export const HASTY = { early: 3, fastWrong: 2 };
/** Hasty in a round: this many hasty tasks among the last LOOK tasks. */
export const HASTY_TASKS = 3;
export const HASTY_LOOK = 4;

/** Was this task played hastily? */
export const isHasty = (r) => (r.early ?? 0) >= HASTY.early || (r.fastWrong ?? 0) >= HASTY.fastWrong;

/** Are the last tasks (a list of history entries or results) hasty? */
export function hastyNow(list) {
  const last = list.filter((r) => r.skill !== 'transform' && !r.learning).slice(-HASTY_LOOK);
  return last.filter(isHasty).length >= HASTY_TASKS;
}

/** The trap of a wrong answer, from its task type; null when it has no name. */
export function trapOf(type, params, answer) {
  if (!type?.trapOf || !params) return null;
  try {
    return type.trapOf(params, answer) ?? null;
  } catch {
    return null;
  }
}

/** The traps a task makes possible. */
export function trapsOpen(type, params) {
  if (!type?.trapsOpen || !params) return [];
  return type.trapsOpen(params) ?? [];
}

/** The traps for which a task is the control: the same task, without the trap (NEEDS_CONTROL). */
export function trapsControl(type, params) {
  if (!type?.trapsControl || !params) return [];
  return type.trapsControl(params) ?? [];
}

/**
 * A finished task updates the traps of its skill.
 * task: { traps: ['total', ...] (each with fast or not, as [{ id, fast }]), open: [...], control: [...], clean, learning, day }
 */
const newTrap = () => ({ seen: 0, days: [], state: 'watch', clean: 0, due: null });
/** May a watched trap become active? Seen often enough, and for NEEDS_CONTROL the control went right. */
const ripe = (id, tr) => tr.seen >= TRAP_SEEN && (!NEEDS_CONTROL.has(id) || tr.control === true);

export function recordTraps(st, { traps = [], open = [], control = [], clean, learning, day }) {
  st.traps ??= {};
  if (learning) return st;
  // A gone trap whose day has come is checked now.
  wakeTraps(st, day);
  const shown = new Set(traps.filter((t) => !t.fast).map((t) => t.id));
  // The task without the trap (NEEDS_CONTROL): did the child get it right?
  for (const id of control) {
    if (!NEEDS_CONTROL.has(id) || shown.has(id)) continue;
    const tr = (st.traps[id] ??= newTrap());
    tr.control = Boolean(clean);
    if (tr.state === 'watch' && ripe(id, tr)) tr.state = 'active';
  }
  for (const id of shown) {
    const tr = (st.traps[id] ??= newTrap());
    tr.seen += 1;
    if (tr.days.at(-1) !== day) tr.days = [...tr.days, day].slice(-3);
    tr.clean = 0;
    if (id === SLIP) continue;
    if (tr.state === 'check' || tr.state === 'gone') tr.state = 'active';
    else if (tr.state === 'watch' && ripe(id, tr)) tr.state = 'active';
  }
  // A trap that this level no longer makes possible waits again, and a check of one ends.
  for (const [id, tr] of Object.entries(st.traps)) {
    if (open.includes(id) || shown.has(id)) {
      tr.closed = 0;
      continue;
    }
    if (tr.state !== 'active' && tr.state !== 'check') continue;
    tr.closed = (tr.closed ?? 0) + 1;
    if (tr.closed < TRAP_CLOSED) continue;
    tr.closed = 0;
    if (tr.state === 'active') Object.assign(tr, { state: 'watch', seen: Math.min(tr.seen, TRAP_SEEN - 1), clean: 0 });
    else Object.assign(tr, { state: 'gone', due: null });
  }
  if (!clean) return st;
  for (const id of open) {
    const tr = st.traps[id];
    if (!tr || shown.has(id)) continue;
    if (tr.state === 'active') {
      tr.clean += 1;
      if (tr.clean >= TRAP_CLEAN) {
        tr.state = 'gone';
        tr.due = day + TRAP_CHECK_DAYS;
      }
    } else if (tr.state === 'check') {
      tr.state = 'gone';
      tr.due = null;
    }
  }
  return st;
}

/** A gone trap whose day has come is checked once more. Call with the day of the round. */
export function wakeTraps(st, day) {
  for (const tr of Object.values(st.traps ?? {}))
    if (tr.state === 'gone' && tr.due != null && day >= tr.due) tr.state = 'check';
  return st;
}

/** The trap a skill should work on: the active one seen most, else one due for its check, or null. */
export function activeTrap(st, day) {
  const all = Object.entries(st?.traps ?? {}).filter(([id]) => id !== SLIP);
  const active = all
    .filter(([, t]) => t.state === 'active')
    .sort((a, b) => b[1].seen - a[1].seen || a[0].localeCompare(b[0]));
  if (active.length) return { id: active[0][0], seen: active[0][1].seen };
  const check = all.find(([, t]) => t.state === 'check' || (t.state === 'gone' && t.due != null && day >= t.due));
  return check ? { id: check[0], seen: 0 } : null;
}

/** The traps a parent should read about: active ones, and those gone for less than two weeks. */
export function trapsForParents(st, day) {
  return Object.entries(st?.traps ?? {})
    .filter(
      ([id, t]) =>
        id !== SLIP &&
        (t.state === 'active' ||
          ((t.state === 'gone' || t.state === 'check') && t.due != null && day < t.due - TRAP_CHECK_DAYS + 14)),
    )
    .map(([id, t]) => ({ id, state: t.state === 'active' ? 'active' : 'gone' }));
}

/** The middle of a list of numbers (0 when empty). */
export function median(list) {
  if (!list.length) return 0;
  const s = [...list].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Is the child clearly faster now at a task type? The middle time of the last clean answers
 * against the middle time of the clean answers before them (each at least 4), the child only
 * compared with itself. True when the new middle is at most two thirds of the old one.
 */
export function fasterNow(history, taskType, { recent = 5, before = 10 } = {}) {
  const times = history
    .filter(
      (r) => r.taskType === taskType && r.ms > 0 && !r.learning && (r.mistakes ?? 0) === 0 && (r.maxHelp ?? 0) <= 1,
    )
    .map((r) => r.ms);
  if (times.length < 8) return false;
  const now = times.slice(-recent);
  const old = times.slice(-(recent + before), -recent);
  if (now.length < 4 || old.length < 4) return false;
  return median(now) <= (2 / 3) * median(old);
}

/** Hasty play over the last week: at least 6 tasks, and a third of them hasty. */
export function hastyWeek(history, day, { days = 7, min = 6, share = 1 / 3 } = {}) {
  const week = history.filter((r) => r.day > day - days && r.skill !== 'transform' && !r.learning);
  return week.length >= min && week.filter(isHasty).length >= share * week.length;
}

/**
 * What the parents' page says about how the child answers: the traps per skill (active, or gone
 * lately), whether play was often hasty this week, and the skills the child is clearly faster at.
 * Never a score, and never per task.
 */
export function answerReport(learner, skillIds, day) {
  const traps = skillIds.flatMap((skill) => trapsForParents(learner.skills[skill], day).map((t) => ({ skill, ...t })));
  const types = [...new Set(learner.history.map((r) => r.taskType))];
  const faster = [
    ...new Set(
      types
        .filter((tt) => fasterNow(learner.history, tt))
        .map((tt) => learner.history.find((r) => r.taskType === tt)?.skill),
    ),
  ].filter((s) => s && skillIds.includes(s));
  return { traps, hasty: hastyWeek(learner.history, day), faster };
}
