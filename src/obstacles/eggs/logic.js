/**
 * The egg automat, without pictures: an egg carton in the machine with some eggs in it, three
 * baskets of eggs beside it, and the door. The child puts in the basket with as many eggs as are
 * missing; the basket's eggs go into the empty places one by one.
 *
 * - Right: the carton is full, its lid closes and the door opens.
 * - Too few: empty places stay and blink. Too many: the carton fills and the eggs left over roll
 *   down. Either way the eggs go back into their basket, it counts as a mistake, and the baskets
 *   rest for a moment (`REST_MS`), so trying one basket after another does not win.
 * The eye (where the carton is only open for a moment) opens it again: looking is no mistake.
 *
 * state: { whole, inside, amounts, answer, mistakes, looks, full }
 * The task types (src/tasks/friends) make the params.
 */
export const REST_MS = 1500;

export function createEggs({ whole, inside, baskets, answer }) {
  return { whole, inside, amounts: baskets.slice(), answer, mistakes: 0, looks: 0, full: false };
}

/** The eye: the carton opens once more. */
export function lookAgain(eggs) {
  if (eggs.full) return false;
  eggs.looks += 1;
  return true;
}

/**
 * A basket is put in. Returns { full: true, amount } or { full: false, amount, missing, extra }:
 * how many places stay empty, or how many eggs are left over.
 */
export function choose(eggs, index) {
  if (eggs.full) return { full: true };
  const amount = eggs.amounts[index];
  if (amount === undefined) return null;
  const gap = eggs.whole - eggs.inside;
  if (amount === gap) {
    eggs.full = true;
    return { full: true, amount };
  }
  eggs.mistakes += 1;
  return { full: false, amount, missing: Math.max(0, gap - amount), extra: Math.max(0, amount - gap) };
}

/** Help level 3, only when there is no other way: the right basket. */
export function rescueBasket(eggs) {
  return eggs.answer;
}
