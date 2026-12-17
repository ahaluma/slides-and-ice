import levels from '../../data/tasks/locker-numeral.json';

/**
 * Number word and digit (`numerals`), played on the locker wall (src/obstacles/lockers).
 * Piko says in which locker his backpack is ("in the four"); the doors of the wall carry digits.
 * The child taps the door with that digit.
 *
 * The digit itself is the answer, so the doors show the digit alone, never dots beside it: dots
 * could be counted, and then the child would not need to know the digit (rule 27). Beginners get
 * fewer doors instead.
 * - level 1: 1 to 3, three doors (1, 2 and 3)
 * - level 2: 1 to 5, four doors, one of them a neighbour of the number
 * - level 3: 1 to 10, six doors, a neighbour, and 6 and 9 always among them (they look alike)
 *
 * params: { target, numbers, answer }
 *   numbers: the digit on each door, from top left to bottom right
 *   answer:  the index of the right door
 *
 * `eased` (the child struggled) keeps the number to the lower part of the level.
 */
export const lockerNumeral = {
  id: 'locker-numeral',
  skills: ['numerals'],
  obstacles: ['lockers'],
  generate({ difficulty, rng, eased = false }) {
    const lvl = levels.levels[difficulty] ?? levels.levels[1];
    const max = eased ? Math.max(lvl.min + 2, lvl.max - 2) : lvl.max;
    const target = rng.int(lvl.min, max);
    const numbers = doorNumbers(target, lvl, rng);
    return { target, numbers, answer: numbers.indexOf(target) };
  },
  /** Guessing taps one door of all: right one time in as many. */
  guess: (params) => 1 / params.numbers.length,
  /** Is the door at `index` the right one? */
  check(params, index) {
    return params.numbers[index] === params.target;
  },
};

/**
 * `lvl.doors` different numbers from lvl.min to lvl.max, the target among them, in a random
 * order. With `near` a neighbour of the target is there too, with `twins` both 6 and 9.
 */
export function doorNumbers(target, lvl, rng) {
  const all = Array.from({ length: lvl.max - lvl.min + 1 }, (_, i) => lvl.min + i);
  const chosen = new Set([target]);
  if (lvl.twins) [6, 9].forEach((n) => chosen.add(n));
  if (lvl.near) chosen.add(rng.pick(all.filter((n) => Math.abs(n - target) === 1)));
  const rest = rng.shuffle(all.filter((n) => !chosen.has(n)));
  while (chosen.size < lvl.doors && rest.length) chosen.add(rest.pop());
  return rng.shuffle([...chosen]);
}
