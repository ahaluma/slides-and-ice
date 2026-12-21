import levels from '../../data/tasks/count-knocks.json';

/**
 * Counting things that pass (`count`), played on the knocking automat (src/obstacles/knock). The
 * automat's mallet beats its drum a number of times, and a lamp flashes with each beat; then
 * nothing is left to see. The child strikes its own bell as often and presses the button.
 *
 * Unlike the balls of the automatic door, the strikes do not stay: the child has to count while
 * they happen. The drum plays once, and once more only after a wrong answer; it cannot be tapped.
 * - level 1: 1 to 3, slow; level 2: 2 to 5; level 3: 3 to 6
 * - level 4: 4 to 8, faster and uneven; level 5: 5 to 10, faster and uneven
 *
 * params: { target, beats }
 *   beats: the moment of every strike, in ms from the first one
 *
 * `eased` (the child struggled) keeps the number to the lower half of the level and strikes slowly.
 */
export const countKnocks = {
  id: 'count-knocks',
  skills: ['count'],
  obstacles: ['knock'],
  eases: true,
  generate({ difficulty, rng, eased = false }) {
    const lvl = levels.levels[difficulty] ?? levels.levels[1];
    const max = eased ? Math.max(lvl.min, Math.ceil((lvl.min + lvl.max) / 2)) : lvl.max;
    const target = rng.int(lvl.min, max);
    const gap = eased ? Math.max(lvl.gapMs, 900) : lvl.gapMs;
    const beats = [0];
    for (let i = 1; i < target; i++)
      beats.push(beats[i - 1] + Math.round(lvl.uneven && !eased ? gap * rng.range(0.65, 1.45) : gap));
    return { target, beats };
  },
  /** Did the child strike its bell as often? */
  check(params, knocks) {
    return knocks === params.target;
  },
};
