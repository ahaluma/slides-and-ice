import { guessChoice } from '../../core/piko.js';

/**
 * The plank bridge without pictures: some planks are missing, and each gap takes exactly one
 * plank of the choice. A plank is checked the moment it is laid (obstacles.json: checks "piece"):
 * the right one stays, a wrong one falls back and is a mistake. When no gap is left, the bridge
 * holds and the way is open.
 *
 * What is right is the task type's own `check(params, gap, token)`; pattern rows and number rows
 * are the same bridge to this file.
 */
export function createDeck(params, check) {
  return { params, check, open: [...params.gaps].sort((a, b) => a - b), mistakes: 0 };
}

/** The gap that comes next, from the near bank on; null when the bridge is whole. */
export const nextGap = (deck) => deck.open[0] ?? null;
export const whole = (deck) => deck.open.length === 0;

/**
 * The child lays the plank `token` into `gap`. Returns { fits, whole }, or null when there is no
 * such gap (nothing happens then, and it is no mistake).
 */
export function place(deck, gap, token) {
  if (!deck.open.includes(gap)) return null;
  if (!deck.check(deck.params, gap, token)) {
    deck.mistakes += 1;
    return { fits: false, whole: false };
  }
  deck.open.splice(deck.open.indexOf(gap), 1);
  return { fits: true, whole: whole(deck) };
}

/** A helper lays a plank: like `place`, but a plank that does not fit is not the child's mistake. */
export function helperPlaces(deck, gap, token) {
  const mistakes = deck.mistakes;
  const result = place(deck, gap, token);
  deck.mistakes = mistakes;
  return result;
}

/** Piko's try for the next gap: the right plank about every second time, otherwise another one of the choice. */
export function pikoPicks(deck, random = Math.random) {
  const gap = nextGap(deck);
  if (gap === null) return null;
  return { gap, token: guessChoice(deck.params.sequence[gap], deck.params.choices, { random }) };
}

/** The rescue for the next gap: the plank that fits. */
export function rescuePick(deck) {
  const gap = nextGap(deck);
  return gap === null ? null : { gap, token: deck.params.sequence[gap] };
}
