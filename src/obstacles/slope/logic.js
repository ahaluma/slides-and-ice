import { guessAmount } from '../../core/piko.js';
import { RUNGS } from './layout.js';

export { putIn, takeOut, emptyOut } from '../seesaw/logic.js';

/**
 * The slope bridge without pictures. As on the seesaw, the far basket holds things that stay
 * there and the child fills the near basket. A ladder stands on the far bank: its level rung is
 * "the same", and one rung, with a flag, is where the board's far end catches. Every thing of
 * difference moves the far end by one rung, so the flag asks for "one more", "two fewer", ...
 *
 * Without a pin (obstacles.json: checks "live") the board tilts with every thing and is judged
 * when it stands still: not there yet is no mistake, past the flag is one. With a pin the board
 * stays level while the child fills; pulling the pin is the answer, and only the flag's rung holds.
 *
 * The same state as the seesaw's (`near`, `pile`, `mistakes`, `judged`), plus `pinned`.
 */
export function createSlope(params, type) {
  return { params, type, near: [], pile: [...params.pile], mistakes: 0, judged: false, pinned: Boolean(params.pin) };
}

/** The rung the board's far end stands at: + over the level rung (the near side heavier), - under it. Never past the ladder. */
export const rungOf = (s) => Math.max(-RUNGS, Math.min(RUNGS, s.near.length - s.params.count));

/** Where the far end is now: level while the pin holds it. */
export const shownRung = (s) => (s.pinned ? 0 : rungOf(s));

/** The pin is pulled: the board may tilt. */
export function pull(s) {
  s.pinned = false;
}

/** The pin goes back in after a try that did not hold; the board stands level again. */
export function pinBack(s) {
  if (s.params.pin) s.pinned = true;
  s.judged = false;
}

/**
 * The board stands still and is judged. Returns { state, mistake }:
 *   'held'   the far end caught on the flag's rung: solved
 *   'short'  it has not come to the flag yet (the child fills from empty, so the far end only rises)
 *   'past'   it went past the flag: one too many, or for "fewer" already as many as on the far side
 * Live, only 'past' is a mistake (the child is still at it when short); after the pin is pulled
 * every miss is one. Counted once until the child changes the basket.
 * `byHelper`: a helper filled the basket, so it is not the child's mistake.
 */
export function judge(s, { byHelper = false } = {}) {
  const d = s.near.length - s.params.count;
  const t = s.params.target;
  const state = s.type.solved(s.params, s.near) ? 'held' : d > t ? 'past' : 'short';
  const miss = state === 'past' || (state === 'short' && Boolean(s.params.pin));
  const mistake = miss && !s.judged && !byHelper;
  if (miss) s.judged = true;
  if (mistake) s.mistakes += 1;
  return { state, mistake };
}

/** How many things too many (+) or too few (-) lie in the near basket. */
export const missing = (s) => s.near.length - s.params.answer;

/** Piko's try: how many he puts in. Off by one about every second time, never more than the pile has. */
export function pikoFills(s, random = Math.random) {
  const id = s.params.item.id;
  const have = s.pile.length + s.near.length;
  return Array(guessAmount(s.params.answer, { max: have, random })).fill(id);
}

/** The rescue: exactly the answer. */
export function rescueFills(s) {
  return Array(s.params.answer).fill(s.params.item.id);
}
