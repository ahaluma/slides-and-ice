import { guessAmount } from '../../core/piko.js';

/**
 * The automatic door, without pictures: a machine that holds balls, a basket beside it, and a
 * button. The child throws balls in one by one and presses the button when it thinks there are
 * enough. Nobody counts along and nothing stops at the right amount.
 *
 * - Right: the door opens.
 * - Not right: the balls line up against the display, so what is missing or left over shows,
 *   and then everything the child threw in falls back into the basket. It counts as a mistake.
 *
 * state: { target, start, inside, basket, mistakes, open }
 * The amount tasks (src/tasks/amounts) make the params.
 */
export function createDoor({ target, already = 0, basket }) {
  return { target, start: already, inside: already, basket, mistakes: 0, open: false };
}

/** How many balls are still needed (negative: too many inside). */
export function needed(door) {
  return door.target - door.inside;
}

/** One ball from the basket into the machine. False when the basket is empty or the door is open. */
export function throwIn(door) {
  if (door.open || door.basket <= 0) return false;
  door.basket -= 1;
  door.inside += 1;
  return true;
}

/** Ball for ball against the display: how many match, how many are missing, how many are left over. */
export function compare(target, inside) {
  return {
    matched: Math.min(target, inside),
    missing: Math.max(0, target - inside),
    extra: Math.max(0, inside - target),
  };
}

/**
 * The button. Returns { open: true } or { open: false, matched, missing, extra, returned }:
 * `returned` balls fall back into the basket and the machine is as it was at the start.
 */
export function press(door) {
  if (door.open) return { open: true };
  if (door.inside === door.target) {
    door.open = true;
    return { open: true };
  }
  const result = { open: false, ...compare(door.target, door.inside), returned: door.inside - door.start };
  door.mistakes += 1;
  door.basket += result.returned;
  door.inside = door.start;
  return result;
}

/**
 * Before Piko helps, the machine gives back what the child threw in, so he starts where the
 * child started. This is not an answer and not a mistake. Returns how many balls come back.
 */
export function emptyOut(door) {
  if (door.open) return 0;
  const returned = door.inside - door.start;
  door.basket += returned;
  door.inside = door.start;
  return returned;
}

/**
 * Help level 2: Piko throws balls in himself and counts aloud. He is right about every second
 * time, otherwise one too many or one too few. Returns how many he throws in; the child still
 * presses the button.
 */
export function pikoThrows(door, random = Math.random) {
  const right = Math.max(0, needed(door));
  if (right === 0) return 0;
  return Math.min(door.basket, guessAmount(right, { max: door.basket, random }));
}

/** Help level 3, only when there is no other way: exactly what is still needed. */
export function rescueThrows(door) {
  return Math.max(0, needed(door));
}
