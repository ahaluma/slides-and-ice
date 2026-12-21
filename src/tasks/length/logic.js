import config from '../../data/tasks/length.json';

/** How far a board must lie on each bank, in units: a board that only just touches does not hold. */
export const REST = 1;

/**
 * Board bridge: a small stream, no bridge over it. Boards of different lengths lie on the near
 * bank. The child lays one over the stream; it holds only when it is long enough to lie on both
 * banks. Exactly one board is long enough. On level 1 there are two boards, lying flush on the
 * left, and the short one is about half as long as the stream; on level 2 three, not flush, and
 * one is only a quarter too short. On level 3 a big stone lies on the far bank, `rock` units from
 * the water, and a board lies with its middle over the middle of the stream: so a board that is
 * too long hits the stone and does not fit either. Four boards: two too short (one only a little),
 * one too long, and one between. Lengths are in units (the close-up draws a unit as 10 pixels);
 * the stream is 16 to 23 wide (up to 21 with the stone).
 */
export const compareLength = {
  id: 'compare-length',
  skills: ['length'],
  obstacles: ['board'],
  generate({ difficulty, rng }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const gap = rng.int(lvl.gap[0], lvl.gap[1]);
    const rock = lvl.rock ? rng.int(lvl.rock[0], lvl.rock[1]) : null;
    const lengths = rock
      ? [rng.int(gap + 2 * REST, gap + 2 * rock)]
      : [Math.max(gap + 2 * REST + 1, Math.round(gap * rng.range(lvl.long[0], lvl.long[1])))];
    if (rock) lengths.push(gap + 2 * rock + rng.int(lvl.tooLong[0], lvl.tooLong[1]));
    for (const [lo, hi] of lvl.short) {
      let len = Math.round(gap * rng.range(lo, hi));
      // Every board looks different from the others: at least two units apart.
      while (lengths.some((l) => Math.abs(l - len) < 2)) len -= 1;
      lengths.push(Math.min(len, gap - 1));
    }
    const boards = rng.shuffle(lengths).map((len, id) => ({ id, len }));
    return { gap, rock, boards, aligned: lvl.aligned, offsets: boards.map(() => (lvl.aligned ? 0 : rng.next())) };
  },
  /** Guessing lays one board of all. */
  guess: (params) => 1 / params.boards.length,
  /** Does board `id` hold over the stream? Long enough to lie on both banks, and not so long that it hits the stone. There is one place. */
  check(params, place, id) {
    const b = params.boards[id];
    return (
      place === 0 && !!b && b.len >= params.gap + 2 * REST && (!params.rock || b.len <= params.gap + 2 * params.rock)
    );
  },
};
