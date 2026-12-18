/**
 * The friend as the other player at the playground. The child may play alone or with the friend;
 * with the friend, the game plays the friend's moves, and it plays them so that the child wins
 * about two games of three (`TARGET`).
 *
 * How strong the friend plays is one number per game and level, from 0 (very weak) to 1 (strong),
 * kept per child. It moves after every game the child played with the friend: a little up after
 * the child won, twice as much down after the child lost, and not at all after a draw. Such a
 * staircase settles where the child wins as often as `down / (up + down)`: two games of three.
 * So the friend gets better as the child does, and weaker on a day the child finds it hard.
 */
export const STEP = 0.06; // up after a win; down after a loss is twice as much
export const TARGET = 2 / 3;
export const START = 0.3; // a new game starts with a weak friend: the child should win the first games

/** The friend's strength for a game and level in `memory` ({ 'memory-1': 0.3, ... }). */
export function strengthOf(memory, game, level) {
  const s = memory?.[`${game}-${level}`];
  return Number.isFinite(s) ? clamp(s) : START;
}

/** After a game with the friend: 'win' (the child won), 'loss' or 'draw'. Returns a new memory. */
export function afterGame(memory, game, level, outcome) {
  const s = strengthOf(memory, game, level);
  const next = outcome === 'win' ? s + STEP : outcome === 'loss' ? s - 2 * STEP : s;
  return { ...(memory ?? {}), [`${game}-${level}`]: clamp(next) };
}

/** Who won a game of two scores: 'win', 'loss' or 'draw' for the child. */
export function outcomeOf(child, friend) {
  return child > friend ? 'win' : child < friend ? 'loss' : 'draw';
}

// ---------- the friend at memory ----------

/**
 * The friend's two cards in one move of memory. `seen` is a Map of card index -> pair of the
 * cards that were face up before and are not found yet (everybody saw them). The friend
 * remembers each of them with the chance `strength` (drawn once per move, `recall`).
 *
 * - It knows a pair among what it remembers: it turns both.
 * - Else it turns a card it does not remember (one never shown first); if it remembers the
 *   partner of that card, it turns the partner, else another card it does not remember.
 *
 * Returns { first, second(pairOfFirst) }: `first` the index to turn, and a function that gives
 * the second once the first shows.
 */
export function friendMove(game, seen, strength, rng) {
  const open = game.deal.cards.map((c, i) => i).filter((i) => !game.found.has(i));
  const recall = new Map([...seen].filter(([i]) => !game.found.has(i) && rng.next() < strength));
  const byPair = new Map();
  for (const [i, pair] of recall) {
    if (byPair.has(pair)) return { first: byPair.get(pair), second: () => i };
    byPair.set(pair, i);
  }
  const unknown = (except) => {
    const fresh = open.filter((i) => i !== except && !seen.has(i));
    const notRecalled = open.filter((i) => i !== except && !recall.has(i));
    return rng.pick(fresh.length ? fresh : notRecalled.length ? notRecalled : open.filter((i) => i !== except));
  };
  const first = unknown(-1);
  return {
    first,
    second: (pair) => {
      for (const [i, p] of recall) if (p === pair && i !== first) return i;
      return unknown(first);
    },
  };
}

// ---------- the friend at "find the pair" ----------

/** How long the friend looks for the pair on one card, on average at strength 0 and 1, by level (ms). */
export const SPOT_MS = { 1: [14000, 1600], 2: [18000, 2400], 3: [24000, 3400] };

/** How long the friend needs to find the pair on this card: weaker is slower, never exactly the same. */
export function spotDelay(level, strength, rng) {
  const [slow, fast] = SPOT_MS[level];
  const mean = slow + (fast - slow) * clamp(strength);
  return Math.round(mean * rng.range(0.75, 1.25));
}

function clamp(v) {
  return Math.max(0, Math.min(1, v));
}
