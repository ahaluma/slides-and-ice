import { plainShapes, digits, DIGITS } from './symbols.js';

/**
 * Memory, the first game of the playground: cards lie face down; the child turns two, and when
 * they show the same thing both stay open. When every pair is open, the game is won.
 *
 * - Level 1: 3 pairs (6 cards), shapes.
 * - Level 2: 6 pairs (12 cards), shapes and digits.
 * - Level 3: 8 pairs (16 cards): a digit and as many dots make a pair.
 *
 * A card's `face` is a symbol (symbols.js) or { id, dots: n }. Pure: randomness only from `rng`.
 */
export const MEMORY_LEVELS = [
  { pairs: 3, cols: 3 },
  { pairs: 6, cols: 4 },
  { pairs: 8, cols: 4, amounts: true },
];

export function dealMemory(level, rng) {
  const plan = MEMORY_LEVELS[level - 1];
  let faces;
  if (plan.amounts) {
    const ns = rng.shuffle(DIGITS).slice(0, plan.pairs);
    faces = ns.flatMap((n) => [
      { pair: n, face: digits()[n - 1] },
      { pair: n, face: { id: `dots-${n}`, dots: n } },
    ]);
  } else {
    const pool = level === 1 ? plainShapes() : [...plainShapes(), ...digits()];
    const picked = rng.shuffle(pool).slice(0, plan.pairs);
    faces = picked.flatMap((s) => [
      { pair: s.id, face: s },
      { pair: s.id, face: s },
    ]);
  }
  const cards = rng.shuffle(faces).map((c, i) => ({ ...c, index: i }));
  const rows = Math.ceil(cards.length / plan.cols);
  return { level, cols: plan.cols, rows, cards };
}

/**
 * The state of one game of memory. `turn(i)` turns card i and says what happened:
 * 'first' (one card shows), 'pair' (two match and stay), 'miss' (two differ: `cover()` turns
 * them back), or null when the card cannot be turned now (it shows already, or two show and
 * wait to be covered).
 */
export class Memory {
  constructor(deal) {
    this.deal = deal;
    this.found = new Set(); // indexes of cards that stay open
    this.shown = []; // indexes of the one or two cards turned in this move
    this.moves = 0;
  }

  canTurn(i) {
    return (
      i >= 0 && i < this.deal.cards.length && !this.found.has(i) && !this.shown.includes(i) && this.shown.length < 2
    );
  }

  turn(i) {
    if (!this.canTurn(i)) return null;
    this.shown.push(i);
    if (this.shown.length === 1) return 'first';
    this.moves += 1;
    const [a, b] = this.shown.map((k) => this.deal.cards[k]);
    if (a.pair === b.pair) {
      for (const k of this.shown) this.found.add(k);
      this.shown = [];
      return 'pair';
    }
    return 'miss';
  }

  /** After a miss: both cards go face down again. Returns their indexes. */
  cover() {
    if (this.shown.length < 2) return [];
    const back = this.shown;
    this.shown = [];
    return back;
  }

  get done() {
    return this.found.size === this.deal.cards.length;
  }
}
