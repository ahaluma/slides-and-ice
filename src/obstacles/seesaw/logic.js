import { guessAmount } from '../../core/piko.js';

/**
 * The seesaw bridge without pictures. The far basket holds things that stay there; the child
 * puts things from the pile into the near basket, and may take them out again. The seesaw shows
 * all the time which side holds more (obstacles.json: checks "live"). When it has stood still
 * for a moment it is judged: level with the same things on both sides, and it becomes a bridge.
 *
 * Nothing stops at the right amount: one thing too many tips the seesaw the other way. That, and
 * a thing that does not belong there at all, are the mistakes.
 *
 * What fits, the tilt and what is solved are the task type's own (tasks/balance/logic.js).
 */
export function createSeesaw(params, type) {
  return { params, type, near: [], pile: [...params.pile], mistakes: 0, judged: false };
}

/** Positive: the far side is heavier and down. Negative: the near side. 0: level. */
export const tilt = (s) => s.type.tilt(s.params, s.near);

/**
 * A thing of the pile is put into the near basket. Returns { fits }: a kind that is not on the
 * far side does not stay (a mistake), and null when no such thing is in the pile.
 */
export function putIn(s, id) {
  const i = s.pile.indexOf(id);
  if (i < 0) return null;
  if (!s.type.fits(s.params, id)) {
    s.mistakes += 1;
    return { fits: false };
  }
  s.pile.splice(i, 1);
  s.near.push(id);
  s.judged = false;
  return { fits: true };
}

/** A thing is taken out of the near basket, back onto the pile. */
export function takeOut(s, id) {
  const i = s.near.lastIndexOf(id);
  if (i < 0) return false;
  s.near.splice(i, 1);
  s.pile.push(id);
  s.judged = false;
  return true;
}

/** How many of each kind are too many (+) or missing (-) in the near basket: { id: difference }, only what differs. */
export function difference(s) {
  const out = {};
  for (const id of new Set([...Object.keys(s.params.far), ...s.near])) {
    const d = s.near.filter((n) => n === id).length - (s.params.far[id] ?? 0);
    if (d) out[id] = d;
  }
  return out;
}

/**
 * The seesaw stands still and is judged. Returns { state, mistake }:
 *   'few'    something is missing: the child is still at it, no mistake
 *   'many'   the near side is heavier
 *   'mixed'  as many things on both sides, but not the same kinds
 *   'level'  the same on both sides: solved
 * 'many' and 'mixed' are a mistake, counted once until the child changes the basket.
 * `byHelper`: a helper filled the basket, so it is not the child's mistake.
 */
export function judge(s, { byHelper = false } = {}) {
  const t = tilt(s);
  const state = s.type.solved(s.params, s.near) ? 'level' : t > 0 ? 'few' : t < 0 ? 'many' : 'mixed';
  const mistake = (state === 'many' || state === 'mixed') && !s.judged && !byHelper;
  if (state === 'many' || state === 'mixed') s.judged = true;
  if (mistake) s.mistakes += 1;
  return { state, mistake };
}

/** Everything of the near basket goes back onto the pile (a helper starts where the child started). */
export function emptyOut(s) {
  const n = s.near.length;
  s.pile.push(...s.near.splice(0));
  s.judged = false;
  return n;
}

/**
 * Piko's try: what he puts in, as a list of kinds in order. He counts one kind wrong about every
 * second time (one too many or too few, never more than the pile has); other kinds are right.
 */
export function pikoFills(s, random = Math.random) {
  const kinds = Object.keys(s.params.far);
  const out = [];
  kinds.forEach((id, k) => {
    const have = s.pile.filter((p) => p === id).length + s.near.filter((p) => p === id).length;
    const n = k === 0 ? guessAmount(s.params.far[id], { max: have, random }) : s.params.far[id];
    for (let i = 0; i < n; i++) out.push(id);
  });
  return out;
}

/** The rescue: exactly what the far basket holds. */
export function rescueFills(s) {
  return Object.entries(s.params.far).flatMap(([id, n]) => Array(n).fill(id));
}
