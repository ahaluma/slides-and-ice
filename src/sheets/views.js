/**
 * The views (Sichten) a child knows a block from, kept in the practice learner beside the game's
 * model: learner.views[skill][view] = { tasks, clean }. A view is known after two clean sheets
 * (no mistake, at most the first help). A block is learned when the game's model has its top level
 * learned (`done`) and the child knows it from two views, one of them apply, check or predict; a
 * block with only one view needs that one.
 *
 * Pure: no DOM.
 */
import { viewsOf } from './scenes/index.js';
import { isClean } from '../core/learner.js';

export const KNOWN_AFTER = 2;

const slot = (learner, skill, view) => {
  learner.views ??= {};
  learner.views[skill] ??= {};
  return (learner.views[skill][view] ??= { tasks: 0, clean: 0 });
};

/** Counts a finished sheet of `view` for `skill`. */
export function recordView(learner, skill, view, result) {
  const v = slot(learner, skill, view);
  v.tasks += 1;
  if (isClean(result)) v.clean += 1;
  return learner;
}

export const viewKnown = (learner, skill, view) => (learner.views?.[skill]?.[view]?.clean ?? 0) >= KNOWN_AFTER;
export const viewTried = (learner, skill, view) => (learner.views?.[skill]?.[view]?.tasks ?? 0) > 0;

/** Whether the views of the block are enough for it to count as learned. */
export function viewsEnough(learner, skill) {
  const all = viewsOf(skill);
  const known = all.filter((v) => viewKnown(learner, skill, v));
  if (all.length < 2) return known.length === all.length;
  return known.length >= 2 && known.some((v) => v !== 'say');
}

/** Learned: the top level (the game's model) and enough views. */
export const isLearned = (learner, skill) => Boolean(learner.skills[skill]?.done) && viewsEnough(learner, skill);

/**
 * Learners from before the views: what they practised were the sheets, now the view `say`. Their
 * clean sheets count there.
 */
export function migrateViews(learner) {
  if (learner.views) return learner;
  learner.views = {};
  for (const r of learner.history ?? []) {
    if (!r.taskType?.startsWith('uebung.')) continue;
    const v = slot(learner, r.skill, 'say');
    v.tasks += 1;
    if (isClean(r)) v.clean += 1;
  }
  return learner;
}
