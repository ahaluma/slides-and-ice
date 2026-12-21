/**
 * Block 10, Ziffer und Menge: a digit above, cards with amounts as dots; every second sheet the
 * other way round (dots above, digits on the cards). One card is one off (the counting slip).
 * Task and the named wrong answers from the game's door (src/tasks/amounts, match-numeral).
 */
import { matchNumeral } from '../../tasks/amounts/logic.js';
import { svg, balls, amount, digit, counted } from '../draw.js';

export const skill = 'numeral-set';
export const maxLevel = 3;
export const game = matchNumeral;

export function sheet(params, rng) {
  const n = params.target;
  const near = rng.pick([n - 1, n + 1].filter((x) => x >= 1 && x <= 10));
  const far = rng.pick(
    [...Array(10).keys()].map((i) => i + 1).filter((x) => x !== n && x !== near && Math.abs(x - n) <= 3),
  );
  const cards = rng.shuffle([n, near, far]);
  const toDigit = rng.next() < 0.5;
  return {
    prompt: toDigit ? 'uebung.numeralSet.toDigit' : 'uebung.numeralSet.toAmount',
    hint: 'uebung.numeralSet.hint',
    toDigit,
    target: n,
    spots: params.display.spots,
    cards,
    answer: cards.indexOf(n),
    guess: 1 / 3,
    trapOf: (i) => matchNumeral.trapOf(params, { inside: cards[i] }),
  };
}

export const scene = (task) =>
  task.toDigit
    ? svg('-110 -60 220 120', `<g class="u-focus">${counted(balls(task.spots, { w: 200, h: 110 }))}</g>`)
    : svg(
        '-60 -60 120 120',
        `<g class="u-focus"><rect x="-50" y="-50" width="100" height="100" rx="14" fill="#fff" stroke="#37474f" stroke-width="4"/>${digit(task.target, { size: 70 })}</g>`,
      );
export const card = (task, i) =>
  task.toDigit
    ? svg('-50 -40 100 80', digit(task.cards[i], { size: 56 }))
    : svg('-60 -40 120 80', counted(amount(task.cards[i])));
