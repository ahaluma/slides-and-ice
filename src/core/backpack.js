/**
 * The child's backpack: the fruit picked on the way, kept as pieces and never as a number.
 * It stays over days (the app stores it per child).
 *
 * backpack: { fruit: ['apple', 'berry', 'apple'] } - one entry per piece, in the order picked
 */
export const BACKPACK_MAX = 12;

export function createBackpack() {
  return { fruit: [] };
}

/** Puts one piece in. False when the backpack is full. */
export function pick(backpack, kind) {
  if (backpack.fruit.length >= BACKPACK_MAX) return false;
  backpack.fruit.push(kind);
  return true;
}

/** Takes `n` pieces out (the oldest first) and returns them, or null when there are fewer. */
export function take(backpack, n = 1) {
  if (n < 1 || backpack.fruit.length < n) return null;
  return backpack.fruit.splice(0, n);
}

export function pieces(backpack) {
  return backpack.fruit.length;
}
