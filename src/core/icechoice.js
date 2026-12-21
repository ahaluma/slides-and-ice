/**
 * The choice at the ice-cream shop: the polar bear holds out two or three cards, and the child
 * taps one. Each card shows an amount from 1 to 10, as a digit or as dots (in rows of up to
 * five, so 10 is two full rows). The child gets as many scoops as the card shows, and the friend
 * the same. Every card gives ice cream, so nobody goes away empty; the bigger number gives the
 * taller ice cream, so the child learns by itself which number is bigger.
 *
 * Everything is random: how many cards, their amounts (never two the same) and their look.
 */
export const MIN_SCOOPS = 1;
export const MAX_SCOOPS = 10;

/** `rng` is core/random.js createRng(seed). Returns [{ n, look: 'digit' | 'dots' }, ...]. */
export function iceChoices(rng) {
  const count = rng.int(2, 3);
  const amounts = rng
    .shuffle(Array.from({ length: MAX_SCOOPS - MIN_SCOOPS + 1 }, (_, i) => MIN_SCOOPS + i))
    .slice(0, count);
  return amounts.map((n) => ({ n, look: rng.next() < 0.5 ? 'digit' : 'dots' }));
}

/** Where the dots of an amount sit on a card: rows of up to five, in a box of 0..1 each way. */
export function dotsOf(n) {
  const rows = n > 5 ? [5, n - 5] : [n];
  const out = [];
  rows.forEach((inRow, r) => {
    const shift = rows.length === 1 ? (5 - inRow) / 2 : 0;
    for (let k = 0; k < inRow; k++) out.push({ x: (k + shift + 0.5) / 5, y: rows.length === 1 ? 0.5 : 0.3 + r * 0.4 });
  });
  return out;
}
