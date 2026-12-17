import { colorSet } from '../../core/colors.js';
import config from '../../data/tasks/loom-error.json';

/**
 * Note: the loom this describes was removed in December 2026; its task and checks live on in the
 * practice sheets (src/uebung), which the question gate asks.
 *
 * Find the wrong piece in a pattern and put it right (`pattern-error`), played on the loom
 * (src/obstacles/loom). A chain of cards on top of the loom decides the colour of each stripe of
 * the cloth below it: card and stripe stand in one column. The cards follow a repeating pattern,
 * but one card is wrong, so one stripe does not fit. Spare cards lie on a high shelf; the child
 * drags the right card onto the wrong one and the loom weaves that stripe again.
 *
 * The first unit of the pattern is always whole, so the rule can be seen before the mistake.
 * The wrong card has a colour of the pattern (not a new one), so the child has to look at the
 * order, not only for a strange colour.
 * - level 1: AB, three times (6 cards)
 * - level 2: AAB or ABB, three times (9 cards)
 * - level 3: ABC or AABB, twice (6 or 8 cards)
 *
 * params: { unit, colors, cards, wrong, right, spares }
 *   colors: the colour of each letter of the unit
 *   cards:  the colour of each card as the loom has them, the wrong one among them
 *   wrong:  the index of the wrong card; right: the colour that belongs there
 *   spares: the colours of the cards on the shelf: every colour of the pattern and one more
 *
 * `eased` (the child struggled) puts the wrong card into the second unit, close to the whole one.
 */
export const loomError = {
  id: 'loom-error',
  skills: ['pattern-error'],
  // No obstacle since December 2026: the skill is asked at the question gate (tasks/gate). This task
  // still makes the practice sheets of the skill (src/sheets/types), which the gate shows.
  obstacles: [],
  generate({ difficulty, rng, eased = false }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const unit = rng.pick(lvl.units);
    const letters = [...new Set(unit)];
    const palette = rng.shuffle(colorSet(config.colors));
    const colors = Object.fromEntries(letters.map((l, i) => [l, palette[i]]));
    const length = unit.length * lvl.repeats;
    const sequence = Array.from({ length }, (_, i) => colors[unit[i % unit.length]]);
    const last = eased ? Math.min(length - 1, 2 * unit.length - 1) : length - 1;
    const wrong = rng.int(unit.length, last);
    const right = sequence[wrong];
    const cards = sequence.slice();
    cards[wrong] = rng.pick(letters.map((l) => colors[l]).filter((c) => c !== right));
    const extra = palette.find((c) => !Object.values(colors).includes(c));
    const spares = rng.shuffle([...letters.map((l) => colors[l]), extra]);
    return { unit, colors, cards, wrong, right, spares };
  },
  /**
   * Is the card of colour `color` put at `index` a repair? The validator judges by the rule, not
   * by the card the generator changed: every card that makes the whole chain repeat (one unit as
   * long as the pattern's, at least two colours) is right. With two repeats (level 3) either unit
   * can be the one the child mends: ABC ABB becomes ABC ABC or ABB ABB, and both count.
   */
  check(params, index, color) {
    return repairs(params.cards, params.unit.length, index, color);
  },
};

/** Does the chain `cards` repeat with a unit of `period` cards, in at least two colours? */
export function repeats(cards, period) {
  return new Set(cards).size > 1 && cards.every((c, i) => i < period || c === cards[i - period]);
}

/** Does putting `color` at `index` turn `cards` into a repeating chain? */
export function repairs(cards, period, index, color) {
  if (index < 0 || index >= cards.length || cards[index] === color) return false;
  const next = cards.slice();
  next[index] = color;
  return repeats(next, period);
}
