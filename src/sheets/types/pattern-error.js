/**
 * Block 25, Fehler im Muster finden, in two steps. Step 1: the chain of cards (the loom's cards of
 * the game) are the cards themselves, the first unit framed as the rule; one card is wrong, the
 * child taps it. Step 2: the chain with a gap where the wrong card was; the cards are the spare
 * colours, the child picks the one that mends the pattern. Task and check (`repairs`) from the
 * game's loom (src/tasks/pattern-error).
 */
import { loomError, repairs } from '../../tasks/pattern-error/logic.js';
import { css } from '../../core/colors.js';
import { svg } from '../draw.js';

export const skill = 'pattern-error';
export const maxLevel = 3;
export const game = loomError;

export function sheet(params) {
  const period = params.unit.length;
  const fits = (i) => params.cards[i] !== params.cards[i % period];
  const find = {
    prompt: 'uebung.patternError.find',
    hint: 'uebung.patternError.findHint',
    chain: true,
    period,
    row: params.cards,
    cards: params.cards.map((c, i) => ({ c, i })),
    answer: params.cards.findIndex((_, i) => i >= period && fits(i)),
  };
  const mend = {
    prompt: 'uebung.patternError.mend',
    hint: 'uebung.patternError.mendHint',
    period,
    row: params.cards,
    gap: params.wrong,
    cards: params.spares,
    answer: params.spares.findIndex((color) => repairs(params.cards, period, params.wrong, color)),
  };
  return {
    ...find,
    steps: [find, mend],
    // Guessing: the wrong card among all of them, then the colour among the spares.
    guess: (1 / params.cards.length) * (1 / params.spares.length),
  };
}

/** One card of the chain: a coloured stripe card; `gap` an empty dashed place with a question mark. */
// A card, or a bead (`bead`: the scene that speaks of a chain of beads shows beads, not cards).
const tile = (color, x, { gap = false, bead = false } = {}) =>
  bead
    ? gap
      ? `<circle cx="${x + 18}" cy="25" r="15" fill="#fff" stroke="#f9a825" stroke-width="3" stroke-dasharray="6 4"/><text x="${x + 18}" y="34" font-size="22" font-weight="800" text-anchor="middle" fill="#f9a825">?</text>`
      : `<circle cx="${x + 18}" cy="25" r="15" fill="${css(color)}" stroke="#12343b" stroke-width="2.5"/>`
    : gap
      ? `<rect x="${x + 3}" y="3" width="30" height="44" rx="6" fill="#fff" stroke="#f9a825" stroke-width="3" stroke-dasharray="6 4"/><text x="${x + 18}" y="35" font-size="26" font-weight="800" text-anchor="middle" fill="#f9a825">?</text>`
      : `<rect x="${x + 3}" y="3" width="30" height="44" rx="6" fill="${css(color)}" stroke="#12343b" stroke-width="2.5"/>`;

export const scene = (task, { bead = false } = {}) => {
  const n = task.row.length;
  const w = n * 36;
  // The rule: the first unit in a frame.
  const frame = `<rect x="0" y="0" width="${task.period * 36}" height="50" rx="9" fill="#fff8e1" stroke="#f9a825" stroke-width="3"/>`;
  if (task.gap === undefined) {
    // Step 1: the chain is on the cards; the picture shows the loom with the rule above it.
    const rule = task.row
      .slice(0, task.period)
      .map((c, i) => tile(c, i * 36, { bead }))
      .join('');
    return svg(`-6 -6 ${task.period * 36 + 12} 62`, `<g class="u-focus">${frame}${rule}</g>`);
  }
  const row = task.row.map((c, i) => tile(c, i * 36, { gap: i === task.gap, bead })).join('');
  const string = bead ? `<path d="M-4 25 H${w + 4}" stroke="#8d6e63" stroke-width="3"/>` : '';
  return svg(`-6 -6 ${w + 12} 62`, `${frame}${string}<g class="u-focus">${row}</g>`);
};

export const card = (task, i, { bead = false } = {}) => {
  const c = task.cards[i];
  return svg('0 0 36 50', tile(typeof c === 'object' ? c.c : c, 0, { bead }));
};
