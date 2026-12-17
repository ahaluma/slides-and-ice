/**
 * Piko's own try at the math (help level 2, TRY).
 *
 * Piko knows *where* things are (the tree, the basket, the gap, the planks): his hand is always
 * right. But at the math itself he is a child too and often wrong: about half of his tries are
 * right (PIKO_RIGHT). So his try is a proposal the child has to check, never the answer.
 *
 * The emergency solution at the very end (help level 3, SOLVE: only when the child failed too
 * often and no other way is left) is something else: it is always right, it is not Piko's
 * skill, and it is not counted in his rate. It only makes sure the game goes on.
 */
export const PIKO_RIGHT = 0.5;

/**
 * Piko's guess for an amount: the right one about half the time, otherwise one more or one less
 * (a plausible slip, never 0 and never above `max`).
 */
export function guessAmount(right, { max = Infinity, random = Math.random } = {}) {
  if (random() < PIKO_RIGHT) return right;
  const down = right - 1 >= 1;
  const up = right + 1 <= max;
  if (down && up) return random() < 0.5 ? right - 1 : right + 1;
  return down ? right - 1 : up ? right + 1 : right;
}

/** Piko's guess among choices: the right one about half the time, otherwise another one. */
export function guessChoice(right, choices, { random = Math.random } = {}) {
  const others = choices.filter((c) => c !== right);
  if (!others.length || random() < PIKO_RIGHT) return right;
  return others[Math.floor(random() * others.length)];
}
