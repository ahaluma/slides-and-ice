import { guessAmount } from '../../core/piko.js';
import { compare } from '../door/logic.js';

/**
 * The two-funnel automat, without pictures: two funnels on top, one box below, a basket beside
 * it and a button. The child drops balls into the funnels and presses the button when it thinks
 * it is done. Nobody counts along and nothing stops at the right amount.
 *
 * - Put together (mode 'join'): right when each funnel got as many as its sign shows.
 * - Split (mode 'split'): right when both funnels got some and together as many as the display
 *   shows; any split counts. With `given` (a board over the funnels), the split must be that one:
 *   left as many as the board's left side, right as many as its right side.
 *
 * Not right: what is wrong wobbles (a funnel whose amount is off, an empty funnel, the board of the
 * board and the balls when the split is not the board's, or the balls that are missing or left over against the display),
 * and everything falls back into the basket. It counts as a mistake.
 *
 * state: { mode, target, parts, given, left, right, basket, mistakes, open }
 */
export const ROOM = 10; // the box holds ten balls, in two rows of five

export function createFunnels({ mode, target, parts = null, given = null, basket }) {
  return { mode, target, parts, given, left: 0, right: 0, basket, mistakes: 0, open: false };
}

export const total = (f) => f.left + f.right;

/** One ball into the 'left' or 'right' funnel. False when the basket is empty, the box is full or the door is open. */
export function dropIn(f, side) {
  if (f.open || f.basket <= 0 || total(f) >= ROOM) return false;
  f.basket -= 1;
  f[side] += 1;
  return true;
}

/** Is what is in the machine right? Returns null when it is, or what is wrong. */
export function whatIsWrong(f) {
  if (f.mode === 'join') {
    const bad = ['left', 'right'].filter((side, i) => f[side] !== f.parts[i]);
    return bad.length ? { reason: 'parts', sides: bad } : null;
  }
  if (total(f) !== f.target) return { reason: 'total', sides: [] };
  const empty = ['left', 'right'].filter((side) => f[side] === 0);
  if (empty.length) return { reason: 'empty', sides: empty };
  if (f.given && (f.left !== f.given[0] || f.right !== f.given[1])) return { reason: 'board', sides: [] };
  return null;
}

/**
 * The button. Returns { open: true } or { open: false, reason, sides, matched, missing, extra,
 * returned }: the balls fall back into the basket and the machine is empty again.
 */
export function press(f) {
  if (f.open) return { open: true };
  const wrong = whatIsWrong(f);
  if (!wrong) {
    f.open = true;
    return { open: true };
  }
  const result = { open: false, ...wrong, ...compare(f.target, total(f)), returned: total(f) };
  f.mistakes += 1;
  f.basket += result.returned;
  f.left = 0;
  f.right = 0;
  return result;
}

/** Before Piko helps, the machine gives back what the child dropped in. Not a mistake. */
export function emptyOut(f) {
  if (f.open) return 0;
  const n = total(f);
  f.basket += n;
  f.left = 0;
  f.right = 0;
  return n;
}

/** A right answer: the signs' parts, the board's split, or any split into two. */
export function rightSplit(f) {
  if (f.mode === 'join') return { left: f.parts[0], right: f.parts[1] };
  if (f.given) return { left: f.given[0], right: f.given[1] };
  const left = Math.floor(f.target / 2);
  return { left, right: f.target - left };
}

/**
 * Help level 2: Piko drops balls in himself and counts aloud. He knows where the funnels are but
 * is right only about half the time: one funnel may get one too many or one too few.
 */
export function pikoDrops(f, random = Math.random) {
  const right = rightSplit(f);
  const side = random() < 0.5 ? 'left' : 'right';
  const guess = {
    ...right,
    [side]: guessAmount(right[side], { max: f.basket - right[side === 'left' ? 'right' : 'left'], random }),
  };
  return guess;
}

/** Help level 3, only when there is no other way: exactly a right answer. */
export function rescueDrops(f) {
  return rightSplit(f);
}
