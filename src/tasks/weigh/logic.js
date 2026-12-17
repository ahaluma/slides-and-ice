import data from '../../data/tasks/weigh-numeral.json';

/**
 * Find the digit for an amount (`numeral-set`, the other way round than at the ball automat),
 * played on the balance automat (src/obstacles/scale). Balls lie in the right pan under a glass
 * dome and stay there. Weights with a digit hang on a high shelf; the child puts weights that are
 * as heavy as the balls into the left pan, next to the shelf. The balance tips at once and shows by itself
 * whether the weight is too light, too heavy or right: the child checks itself.
 *
 * - level 1: 1 to 3 balls; weights 1 to 5 in order, each digit with its dots (rule 27, beginners).
 * - level 2, first adding: 3 to 6 balls; weights 1 to 5 mixed, bare digits (the dots come back
 *   only as help); the weight with the whole amount is not on the shelf, so two weights together
 *   must do it (5 = 3 + 2).
 * - level 3: 6 to 9 balls; weights 1 to 5, no weight alone is enough; two or three together
 *   (8 = 5 + 3, or 4 + 3 + 1).
 * From level 2 on there is never one weight that fits: the child always puts several together.
 *
 * There are always more weights than needed. `eased` (the child struggled) takes fewer balls.
 *
 * params: { target, weights: [{ id, n }], slots, dots }
 *   target:  how many balls lie in the left pan
 *   weights: the weights on the shelf, in shelf order; `n` is the digit and how heavy it is
 *   slots:   how many weights the pan takes (1, 2 on level 2, 3 on level 3)
 *   dots:    whether the weights show their dots from the start
 */
export const weighNumeral = {
  id: 'weigh-numeral',
  skills: ['numeral-set'],
  obstacles: ['scale'],
  eases: true, // makes its own smaller numbers when `eased` (see generator.js)
  generate({ difficulty, rng, eased = false }) {
    const lvl = data.levels[difficulty] ?? data.levels[1];
    const max = eased ? Math.max(lvl.min, Math.floor((lvl.min + lvl.max) / 2)) : lvl.max;
    const target = rng.int(lvl.min, max);
    let ns = Array.from({ length: lvl.most }, (_, i) => i + 1);
    if (lvl.slots > 1) ns = ns.filter((n) => n !== target);
    if (lvl.shuffle) ns = rng.shuffle(ns);
    return { target, weights: ns.map((n, id) => ({ id, n })), slots: lvl.slots, dots: lvl.dots };
  },
  /** Is the balance level with these weights in the right pan? */
  level(params, ns) {
    return ns.reduce((a, b) => a + b, 0) === params.target;
  },
};
