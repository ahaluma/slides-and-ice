import { compare } from '../door/logic.js';

/**
 * The knocking automat, without pictures: a mallet and a drum behind glass on the left, the
 * child's bell on the right, a lamp for every strike of the child under it, a button and the door.
 * The mallet beats the drum some times, once; the child strikes its own bell as often and presses
 * the button. The drum cannot be tapped: it sounds and looks unlike the child's bell, so children
 * do not take turns with it.
 *
 * - Right: the door opens.
 * - Not right: the automat's lamps light up beside the child's, so what is missing or left over
 *   shows; then the child's lamps go out. It counts as a mistake, the bell rests for a moment
 *   (`REST_MS`), and the drum beats once more (`listen`).
 *
 * Tapping a lit lamp takes the last strike back (no mistake). There are `ROOM` lamps; a strike
 * more does nothing.
 *
 * state: { target, knocks, listens, mistakes, open }
 * The task type (src/tasks/knocks) makes the params.
 */
export const REST_MS = 1500;
export const ROOM = 10;

export function createKnock({ target }) {
  return { target, knocks: 0, listens: 0, mistakes: 0, open: false };
}

/** The drum beats once more (after a mistake). */
export function listen(knock) {
  if (knock.open) return false;
  knock.listens += 1;
  return true;
}

/** The child strikes its bell. False when all lamps are lit or the door is open. */
export function strike(knock) {
  if (knock.open || knock.knocks >= ROOM) return false;
  knock.knocks += 1;
  return true;
}

/** The last strike is taken back. */
export function takeBack(knock) {
  if (knock.open || knock.knocks === 0) return false;
  knock.knocks -= 1;
  return true;
}

/** The button. Right: { open: true }. Not right: { open: false, knocks, matched, missing, extra }, and the lamps go out. */
export function press(knock) {
  if (knock.open) return { open: true };
  if (knock.knocks === knock.target) {
    knock.open = true;
    return { open: true, knocks: knock.knocks };
  }
  const result = { open: false, knocks: knock.knocks, ...compare(knock.target, knock.knocks) };
  knock.mistakes += 1;
  knock.knocks = 0;
  return result;
}

/** Sets the child's strikes (Piko's try, the rescue): no mistake. */
export function setKnocks(knock, n) {
  if (knock.open) return;
  knock.knocks = Math.max(0, Math.min(ROOM, n));
}
