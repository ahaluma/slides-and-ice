/**
 * Block 21, Verdoppeln: a butterfly whose two wings look the same. One wing shows its dots, the other one is
 * still blank: "Both wings look the same. How many dots does the butterfly have?" Cards: both wings together,
 * the one wing alone (the trap `no-mirror`: the second wing forgotten) and one off. The numbers come from the
 * game's mirror task (src/tasks/double).
 */
import { double } from '../../tasks/double/logic.js';
import { SLIP } from '../../core/traps.js';
import { arrange } from '../../core/amounts.js';
import { createRng } from '../../core/random.js';
import { svg, amount, digit } from '../draw.js';
import { butterfly } from '../art.js';

export const skill = 'double';
export const maxLevel = 3;
export const game = double;

export function sheet(params, rng) {
  const { half, total } = params;
  // Always the one wing alone, and one off from the whole (with one dot a wing, one less is that wing).
  const slip = rng.pick([total - 1, total + 1].filter((n) => n !== half));
  const cards = rng.shuffle([total, half, slip]);
  return {
    prompt: 'uebung.scene.double.say',
    hint: 'uebung.scene.double.hint',
    // The dots of the left wing; the right wing is its mirror image.
    spots: arrange(half, params.show === 'row' ? 'dice' : 'scattered', createRng(params.seed)),
    digits: params.digit,
    cards,
    answer: cards.findIndex((n) => double.check(params, n / 2)),
    guess: 1 / cards.length,
    trapOf: (i) => {
      if (cards[i] === total) return null;
      if (Math.abs(cards[i] - total) === 1) return SLIP;
      return cards[i] === half ? 'no-mirror' : null;
    },
  };
}

/** The dots of the second wing show once the child has answered (`both`: from the start). */
export const scene = (task, { both = false } = {}) => svg('-150 -96 300 190', butterfly(task.spots, { both }));

/** An amount as dots; on the top level with its digit. */
export const card = (task, i) => {
  const n = task.cards[i];
  return task.digits
    ? svg(
        '-60 -40 120 80',
        `${digit(n, { size: 44, y: -16 })}<g transform="translate(0 24)">${amount(n, { w: 100, h: 26 })}</g>`,
      )
    : svg('-60 -40 120 80', amount(n));
};
