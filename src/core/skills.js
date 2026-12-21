/**
 * The skill tree (see docs/skills.md, "Prerequisites"): which skills a child can meet in a round.
 *
 * Every skill hangs under one root, `sort`. `needs` maps each skill that comes before to the level
 * it must have reached:
 * - 2: level 1 is shown. That is level 2 or more, or three clean tasks (no help, first try) of
 *   that skill, on any day. So the next branch opens on the day the child shows it.
 * - 3: levels 1 and 2 are learned (level 3 or more). A brake for the harder skills.
 * A skill opens when every skill it needs is there. The age plays no part: what the child can
 * do is measured in play. A skill the child has already played stays open, so nothing
 * disappears again. A `tool` (the magic machine, `transform`) is not part of the tree: it
 * needs nothing and comes only with an obstacle the child has learned without it.
 *
 * A skill that a device without speech cannot play (numerals: the number word is heard) names in
 * `quiet` the skill that stands in for it there (numeral-set: the digit and its things, seen). On
 * such a device a skill that needs it opens with the stand-in's level instead (`canPlay`, from the
 * generator's catalog), so money and the clock do not wait for ever.
 *
 * A `practice` skill (the clock, money, weight, ...) has no automat: it hangs in the tree and opens
 * like any other, and the question gate asks it on a stage of the stations (tasks/gate).
 */
export const ROOT = 'sort';
export const SHOWN = 2;
export const CLEAN_TO_OPEN = 3;

/** Whether the child has reached `level` of a skill for the tree. */
export function hasReached(learner, id, level) {
  const st = learner.skills[id];
  if (!st) return false;
  if (st.level >= level) return true;
  return level <= SHOWN && (st.cleanTasks ?? 0) >= CLEAN_TO_OPEN;
}

export function isSkillOpen(skills, learner, id, canPlay = () => true) {
  const def = skills[id];
  if (!def) return false;
  const st = learner.skills[id];
  if (st && (st.attempts > 0 || st.level > 1)) return true;
  return Object.entries(def.needs ?? {}).every(
    ([n, level]) =>
      hasReached(learner, n, level) ||
      (!canPlay(n) && skills[n]?.quiet != null && hasReached(learner, skills[n].quiet, level)),
  );
}

/** The open skills; `canPlay(id)` says whether this device can play a skill (see `quiet` above). */
export function openSkills(skills, learner, canPlay = () => true) {
  return Object.keys(skills).filter((id) => isSkillOpen(skills, learner, id, canPlay));
}

/** How far a skill is from the root (the root is 0); a tool is not in the tree (Infinity). */
export function depthOf(skills, id, seen = new Set()) {
  const def = skills[id];
  if (!def || def.tool) return Infinity;
  if (id === ROOT) return 0;
  if (seen.has(id)) return Infinity;
  seen.add(id);
  const up = Object.keys(def.needs ?? {}).map((n) => depthOf(skills, n, new Set(seen)));
  return up.length ? 1 + Math.max(...up) : Infinity;
}

/** How many skills a round works on at once (see `focusSkills`). */
export const FOCUS = 3;

/**
 * The few skills a round works on: open skills of the tree not yet learned to the end, those with
 * the fewest tasks so far first (a skill that just opened has none), then the ones nearer the
 * root. So each skill gets measured soon after it opens, and a round does not spread over the
 * whole tree. Empty when every open skill is learned to its top level.
 */
export function focusSkills(skills, learner, open = openSkills(skills, learner), n = FOCUS) {
  const attempts = (id) => learner.skills[id]?.attempts ?? 0;
  return open
    .filter((id) => !skills[id].tool && !learner.skills[id]?.done)
    .sort((a, b) => attempts(a) - attempts(b) || depthOf(skills, a) - depthOf(skills, b) || a.localeCompare(b))
    .slice(0, n);
}

/** Problems of the tree (empty when it is fine): one root, every skill below it, no loops, known names. */
export function checkTree(skills) {
  const problems = [];
  if (!skills[ROOT] || Object.keys(skills[ROOT].needs ?? {}).length)
    problems.push(`the root ${ROOT} must exist and need nothing`);
  for (const [id, def] of Object.entries(skills)) {
    for (const [n, level] of Object.entries(def.needs ?? {})) {
      if (!skills[n]) problems.push(`${id} needs unknown skill ${n}`);
      if (level !== 2 && level !== 3) problems.push(`${id} needs ${n} at level ${level}: only 2 or 3`);
    }
    if (def.quiet != null && !skills[def.quiet]) problems.push(`${id} stands in with unknown skill ${def.quiet}`);
    if (def.tool) {
      if (Object.keys(def.needs ?? {}).length) problems.push(`tool ${id} needs nothing`);
    } else if (depthOf(skills, id) === Infinity) problems.push(`${id} does not hang under ${ROOT}`);
  }
  return problems;
}
