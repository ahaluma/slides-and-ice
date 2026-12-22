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
 *
 * The first games of a game and level are for finding the child's strength: the friend moves in
 * big steps (`FAST_STEP`, the same both ways) until the other player wins for the first time.
 * Then it has gone as far as it should, and the small steps begin.
 *
 * Within a game the friend catches up when it is behind (`strengthNow`), so it is never without a
 * chance, and it lets go when it is ahead.
 */
export const STEP = 0.06; // up after a win; down after a loss is twice as much
export const FAST_STEP = 0.18; // up and down while the same player has won every game so far
export const CATCH_UP = 0.12; // within a game, for each card or pair the friend is behind
export const MAX_CATCH_UP = 0.48;
export const TARGET = 2 / 3;
export const START = 0.3; // a new game starts with a weak friend: the child should win the first games

/** The friend's strength for a game and level in `memory` ({ 'memory-1': 0.3, ... }). */
export function strengthOf(memory, game, level) {
  const s = memory?.[`${game}-${level}`];
  return Number.isFinite(s) ? clamp(s) : START;
}

/**
 * After a game with the friend: 'win' (the child won), 'loss' or 'draw'. Returns a new memory.
 * `<game>-<level>-streak` in it is who has won every game so far ('win' or 'loss'), and 'over'
 * once both have won.
 */
export function afterGame(memory, game, level, outcome) {
  if (outcome === 'draw') return { ...(memory ?? {}) };
  const key = `${game}-${level}`;
  const before = memory?.[`${key}-streak`] ?? outcome;
  const streak = before === outcome ? outcome : 'over';
  const [up, down] = streak === 'over' ? [STEP, 2 * STEP] : [FAST_STEP, FAST_STEP];
  const next = strengthOf(memory, game, level) + (outcome === 'win' ? up : -down);
  return { ...(memory ?? {}), [key]: clamp(next), [`${key}-streak`]: streak };
}

/**
 * How strong the friend plays right now, in a game that stands `child` to `friend`: stronger while
 * it is behind, weaker while it is ahead. So neither is without a chance, not even in the first
 * games, when the friend does not know the child yet.
 */
export function strengthNow(strength, child, friend) {
  return clamp(strength + Math.max(-MAX_CATCH_UP, Math.min(MAX_CATCH_UP, (child - friend) * CATCH_UP)));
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
export const SPOT_MS = { 1: [36000, 500], 2: [45000, 900], 3: [60000, 1400] };

/**
 * How long the friend needs to find the pair on this card: weaker is slower, never exactly the same.
 * Every step of strength makes it slower or faster by the same part, not by the same seconds, so a
 * step feels alike to a child who needs two seconds and to one who needs twenty.
 */
export function spotDelay(level, strength, rng) {
  const [slow, fast] = SPOT_MS[level];
  const mean = slow * (fast / slow) ** clamp(strength);
  return Math.round(mean * rng.range(0.75, 1.25));
}

function clamp(v) {
  return Math.max(0, Math.min(1, v));
}
