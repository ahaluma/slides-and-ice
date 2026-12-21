import levels from '../../data/tasks/ordinal-wagon.json';

/**
 * First, second, third (`ordinal`), played on the parcel train (src/obstacles/train). A train of
 * equal wagons stands in front of the door. A board shows which wagon the parcel goes into,
 * counted from the engine; the child puts the parcel into that wagon.
 *
 * - level 1: three wagons, the board shows a little picture of the train with that wagon marked
 * - level 2: five wagons, the board shows the engine and the number (digit and dots): the third
 *   wagon behind the engine
 * - level 3: as level 2, but the engine stands on the right: the child counts from the other side
 *
 * params: { wagons, place, from, display, answer }
 *   place:  which wagon, counted from the engine (1 is the first behind it)
 *   from:   where the engine is: 'left' or 'right'
 *   answer: the index of that wagon from the left of the picture
 *
 * `eased` (the child struggled) keeps the place to the first three.
 */
export const ordinalWagon = {
  id: 'ordinal-wagon',
  skills: ['ordinal'],
  obstacles: ['train'],
  eases: true,
  generate({ difficulty, rng, eased = false }) {
    const lvl = levels.levels[difficulty] ?? levels.levels[1];
    const place = rng.int(1, eased ? Math.min(3, lvl.max) : lvl.max);
    return {
      wagons: lvl.wagons,
      place,
      from: lvl.from,
      display: lvl.display,
      answer: answerOf(lvl.wagons, place, lvl.from),
    };
  },
  /** Guessing picks one wagon of all. */
  guess: (params) => 1 / params.wagons,
  /** Is wagon `index` (from the left of the picture) the one the board wants? Judged by the rule: counted from the engine. */
  check(params, index) {
    return index === answerOf(params.wagons, params.place, params.from);
  },
};

/** The index from the left of the wagon at `place` behind the engine. */
export const answerOf = (wagons, place, from) => (from === 'left' ? place - 1 : wagons - place);
