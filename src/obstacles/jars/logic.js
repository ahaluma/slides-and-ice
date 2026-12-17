/**
 * The jar automat, without pictures: glass jars from small to large in the machine, bowls of balls
 * on a shelf beside it, and the door. The child pours each bowl into a jar: the smallest jar takes
 * the bowl with the fewest balls, the largest the bowl with the most (with three jars the middle
 * one takes the rest).
 *
 * - Right: the balls stay in the jar and its lamp goes on. When every jar is full the door opens.
 * - Not right: the jar shakes and the balls jump back into their bowl. It counts as a mistake and
 *   the bowls rest for a moment (`REST_MS`), so trying one bowl after another does not win.
 *
 * A jar is judged by its rule: it takes the bowl whose amount has as many smaller bowls beside it
 * as the jar has smaller jars beside it (its rank). The amounts are all different.
 *
 * state: { amounts, filled, mistakes, open }  (filled: the bowl in each jar, or null)
 * The task type (src/tasks/compare-jars) makes the params.
 */
export const REST_MS = 1500;

export function createJars({ bowls }) {
  const amounts = bowls.map((b) => b.n);
  return { amounts, filled: amounts.map(() => null), mistakes: 0, open: false };
}

/** The rank of a bowl: how many bowls hold fewer balls. The jar with the same rank takes it. */
export const rankOf = (amounts, bowl) => amounts.filter((n) => n < amounts[bowl]).length;

export const used = (jars, bowl) => jars.filled.includes(bowl);

/**
 * Bowl `bowl` is poured into jar `jar`. Returns null when that cannot be done (the jar is full,
 * the bowl is empty, the door is open), else { fits, open } or { fits: false, more }: `more` says
 * the bowl has more balls than the jar takes.
 */
export function pour(jars, bowl, jar) {
  if (jars.open || jars.filled[jar] !== null || used(jars, bowl) || jars.amounts[bowl] === undefined) return null;
  const rank = rankOf(jars.amounts, bowl);
  if (rank === jar) {
    jars.filled[jar] = bowl;
    jars.open = jars.filled.every((b) => b !== null);
    return { fits: true, open: jars.open };
  }
  jars.mistakes += 1;
  return { fits: false, more: rank > jar };
}

/** Help level 3, only when there is no other way: the first empty jar and the bowl it takes. */
export function rescuePair(jars) {
  const jar = jars.filled.indexOf(null);
  if (jar < 0) return null;
  const bowl = jars.amounts.findIndex((_, i) => !used(jars, i) && rankOf(jars.amounts, i) === jar);
  return { jar, bowl };
}
