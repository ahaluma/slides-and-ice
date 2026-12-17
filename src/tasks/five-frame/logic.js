import levels from '../../data/tasks/change-five.json';

/**
 * Five and ten as a structure (`five-frame`), played on the change automat (src/obstacles/change).
 * The display wants an amount; on the shelf lie five-rods (five balls fixed in a row) and single
 * balls. The machine's glass tray is a ten-frame: a rod fills a row, the singles fill on.
 *
 * There are never enough singles for the amount when it is 6 or more (four singles), so the
 * child has to take a rod and see the amount as "five and some more".
 * - level 1: 6 or 7, the display shows the digit with its dots as a full row of five and the rest
 * - level 2: 6 to 10, the digit alone (10 needs both rods)
 * - level 3: 3 to 10, the digit alone; below five a rod is too much
 * Help brings the dots back.
 *
 * params: { target, rods, ones, dots }
 *   rods, ones: how many five-rods and single balls lie on the shelf (more than needed)
 *   dots:       the display shows the dots beside the digit
 *
 * `eased` (the child struggled) keeps the amount to the lower part of the level and shows the dots.
 */
export const changeFive = {
  id: 'change-five',
  skills: ['five-frame'],
  obstacles: ['change'],
  eases: true, // makes its own smaller numbers when `eased` (see generator.js)
  generate({ difficulty, rng, eased = false }) {
    const lvl = levels.levels[difficulty] ?? levels.levels[1];
    const max = eased ? Math.max(lvl.min, lvl.max - 2) : lvl.max;
    const target = rng.int(lvl.min, max);
    return { target, rods: lvl.rods, ones: lvl.ones, dots: lvl.dots || eased };
  },
  /** Is this many in the tray the amount? */
  check(params, amount) {
    return amount === params.target;
  },
};
