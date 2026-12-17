/**
 * The locker wall, without pictures: a wall of lockers with a digit on every door, a speaker on
 * top, and the door of the village behind it. Piko says in which locker his backpack is; the
 * child taps that door. The speaker says the number again, as often as the child wants:
 * listening again is no mistake.
 *
 * - Right: the locker opens, the backpack is in it, and the way opens.
 * - Not right: the locker opens and is empty, it closes again, and the speaker says the number
 *   once more. It counts as a mistake, and the doors rest for a moment (`REST_MS`), so tapping one
 *   door after another does not win.
 *
 * The question is only heard, so this automat needs sound: a round never brings it when the
 * device has no voice for the child's language (see `sound` in obstacles.json and the catalog).
 *
 * state: { target, numbers, answer, mistakes, listens, open, tried }
 * The task type (src/tasks/numerals) makes the params.
 */
export const REST_MS = 1500;

export function createLockers({ target, numbers, answer }) {
  return { target, numbers: numbers.slice(), answer, mistakes: 0, listens: 0, open: false, tried: [] };
}

/** The speaker: the number once more. */
export function listen(lockers) {
  if (lockers.open) return false;
  lockers.listens += 1;
  return true;
}

/** A door is tapped. Returns { open: true, number } or { open: false, number }, or null for no door. */
export function tapDoor(lockers, index) {
  if (lockers.open) return { open: true, number: lockers.target };
  const number = lockers.numbers[index];
  if (number === undefined) return null;
  if (number === lockers.target) {
    lockers.open = true;
    return { open: true, number };
  }
  lockers.mistakes += 1;
  lockers.tried.push(index);
  return { open: false, number };
}

/** Help level 3, only when there is no other way: the right door. */
export function rescueDoor(lockers) {
  return lockers.answer;
}
