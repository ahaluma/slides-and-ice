import { plainShapes, colouredShapes, digits } from './symbols.js';

/**
 * "Find the pair", the second game of the playground: two round cards, each with a few pictures
 * (shapes and digits). Exactly one picture is on both cards; the child finds it and taps it on
 * either card. Then the right card moves to the left and a new card comes, again with exactly one
 * picture in common with it. After `rounds` cards the game is over (an odd number: with the friend
 * there is always a winner).
 *
 * - Level 1: 3 pictures a card, shapes, each shape in its own colour, all the same size.
 * - Level 2: 5 pictures a card, shapes and digits, in different sizes.
 * - Level 3: 7 pictures a card; shapes come in every colour (the same shape in another colour is
 *   not the pair), sizes differ and shapes turn.
 *
 * Pure: randomness only from `rng`.
 */
export const PAIRS_LEVELS = [
  { perCard: 3, rounds: 5, sizes: [1, 1], turn: false },
  { perCard: 5, rounds: 7, sizes: [0.75, 1.15], turn: false },
  { perCard: 7, rounds: 9, sizes: [0.7, 1.2], turn: true },
];

export function poolOf(level) {
  if (level === 1) return plainShapes();
  if (level === 2) return [...plainShapes(), ...digits()];
  return [...colouredShapes(), ...digits()];
}

/** Where the pictures sit on a card of radius 1: one in the middle and the rest in a ring (3: a triangle). */
export function slotsOf(n) {
  if (n <= 3)
    return Array.from({ length: n }, (_, i) => ({
      x: Math.cos((i * 2 * Math.PI) / n - Math.PI / 2) * 0.48,
      y: Math.sin((i * 2 * Math.PI) / n - Math.PI / 2) * 0.48,
    }));
  const ring = n - 1;
  return [
    { x: 0, y: 0 },
    ...Array.from({ length: ring }, (_, i) => ({
      x: Math.cos((i * 2 * Math.PI) / ring - Math.PI / 2) * 0.62,
      y: Math.sin((i * 2 * Math.PI) / ring - Math.PI / 2) * 0.62,
    })),
  ];
}

/** A card: its pictures, each with a place (on a card of radius 1), a size and a turn. */
function cardOf(symbols, plan, rng) {
  const slots = rng.shuffle(slotsOf(symbols.length));
  const spin = rng.range(0, Math.PI * 2);
  return symbols.map((s, i) => {
    // The whole layout turns a little every card, so no place gives the pair away.
    const { x, y } = slots[i];
    const at = { x: x * Math.cos(spin) - y * Math.sin(spin), y: x * Math.sin(spin) + y * Math.cos(spin) };
    // Digits never turn: a turned 6 is a 9.
    const angle = plan.turn && s.shape ? rng.range(-60, 60) : 0;
    return { symbol: s, ...at, size: rng.range(...plan.sizes), angle };
  });
}

/** A new card with exactly one picture of `with` (a list of symbols), or a first card when null. */
function nextSymbols(level, rng, withSymbols) {
  const plan = PAIRS_LEVELS[level - 1];
  const pool = poolOf(level);
  if (!withSymbols) return rng.shuffle(pool).slice(0, plan.perCard);
  const taken = new Set(withSymbols.map((s) => s.id));
  const shared = rng.pick(withSymbols);
  const rest = rng.shuffle(pool.filter((s) => !taken.has(s.id))).slice(0, plan.perCard - 1);
  return { shared, symbols: rng.shuffle([shared, ...rest]) };
}

/**
 * The first two cards of a game: { level, rounds, left, right, shared } where left and right are
 * cards (cardOf) and `shared` the id of the one picture on both.
 */
export function dealPairs(level, rng) {
  const plan = PAIRS_LEVELS[level - 1];
  const first = nextSymbols(level, rng, null);
  const { shared, symbols } = nextSymbols(level, rng, first);
  return {
    level,
    rounds: plan.rounds,
    round: 1,
    left: cardOf(first, plan, rng),
    right: cardOf(symbols, plan, rng),
    shared: shared.id,
  };
}

/** The next two cards: the right card moves to the left, a new card comes on the right. */
export function nextPairs(deal, rng) {
  const plan = PAIRS_LEVELS[deal.level - 1];
  const keep = deal.right.map((p) => p.symbol);
  const { shared, symbols } = nextSymbols(deal.level, rng, keep);
  // The card that moves keeps its look: the child just saw it.
  return { ...deal, round: deal.round + 1, left: deal.right, right: cardOf(symbols, plan, rng), shared: shared.id };
}

/** Is this picture the pair? By the rule: it is on both cards. */
export function isPair(deal, id) {
  return deal.left.some((p) => p.symbol.id === id) && deal.right.some((p) => p.symbol.id === id);
}
