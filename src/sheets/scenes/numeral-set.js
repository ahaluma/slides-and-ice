/**
 * Ziffer und Menge (block 10) as everyday scenes, on the game's numeral task (src/tasks/amounts):
 * - apply: a cake with a number sign: "The sign says five. Put five candles on the cake."
 * - say: a bag of sweets and number tags: "Which number belongs on the bag?", or a number tag
 *   and bags: "In which bag are as many sweets as the number says?"
 * - check: a bag with its tag: "Is that right? In the bag are as many sweets as the number says."
 */
import { matchNumeral } from '../../tasks/amounts/logic.js';
import { arrange } from '../../core/amounts.js';
import { svg, digit, counted } from '../draw.js';
import { candle, bag, candy, spread, claim } from '../art.js';
import { thumbs, numberNote } from './kit.js';

const game = matchNumeral;
const SWEETS = ['#ab47bc', '#ef5350', '#29b6f6', '#66bb6a', '#ffa726'];
const sweets = (spots, w, h, y = 0) =>
  counted(
    spread(spots, (x, yy, r) => candy(x, yy, r * 0.5, SWEETS[Math.abs(Math.round(x * 7 + yy * 3)) % SWEETS.length]), {
      y,
      w,
      h,
      max: 20,
    }),
  );
const tag = (n, x, y, s = 36) =>
  `<g><rect x="${x - s / 2}" y="${y - s / 2}" width="${s}" height="${s}" rx="${s / 6}" fill="#fff" stroke="#f9a825" stroke-width="3"/><g transform="translate(${x} ${y})">${digit(n, { size: s * 0.75 })}</g></g>`;
const near = (n, rng) => {
  const a = rng.pick([n - 1, n + 1].filter((x) => x >= 1 && x <= 10));
  const b = rng.pick([...Array(10).keys()].map((i) => i + 1).filter((x) => x !== n && x !== a && Math.abs(x - n) <= 3));
  return rng.shuffle([n, a, b]);
};

export const apply = {
  id: 'numeral-set.candles',
  skill: 'numeral-set',
  view: 'apply',
  game,
  sheet(params) {
    const n = params.target;
    return {
      prompt: 'uebung.scene.numeralSet.apply',
      hint: 'uebung.scene.numeralSet.applyHint',
      n,
      lay: {
        item: (x, y, r) => candle(x, y + r, r * 2.6),
        pile: 10,
        targets: 1,
        look: 'cake',
        solution: [n],
        check: (c) => c[0] === n,
        // The number to lay, on a sign above the cake (the plate with its places is the cake's top).
        label: () => svg('-40 -40 80 80', tag(n, 0, 0, 72)),
      },
      guess: 1 / 11,
      trapOfCounts: (c) => game.trapOf(params, { inside: c[0] }),
    };
  },
  // Nothing above: the number stands at the cake.
  scene: () => '',
};

export const say = {
  id: 'numeral-set.sweets',
  skill: 'numeral-set',
  view: 'say',
  game,
  sheet(params, rng) {
    const n = params.target;
    const cards = near(n, rng);
    const toDigit = rng.next() < 0.5;
    return {
      prompt: toDigit ? 'uebung.scene.numeralSet.toDigit' : 'uebung.scene.numeralSet.toAmount',
      hint: 'uebung.numeralSet.hint',
      toDigit,
      target: n,
      spots: params.display.spots,
      cards,
      answer: cards.indexOf(n),
      guess: 1 / 3,
      trapOf: (i) => game.trapOf(params, { inside: cards[i] }),
    };
  },
  scene: (step) =>
    step.toDigit
      ? svg('-90 -80 180 160', `<g class="u-focus">${bag(0, 0, 130, sweets(step.spots, 90, 80, -5))}</g>`)
      : svg('-60 -60 120 120', `<g class="u-focus">${tag(step.target, 0, 0, 84)}</g>`),
  card: (step, i) =>
    step.toDigit
      ? svg('-40 -40 80 80', tag(step.cards[i], 0, 0, 68))
      : svg(
          '-70 -80 140 160',
          bag(0, 0, 120, sweets(arrange(step.cards[i], step.cards[i] <= 5 ? 'dice' : 'fives'), 84, 74, -5)),
        ),
};

export const check = {
  id: 'numeral-set.sweets-claim',
  skill: 'numeral-set',
  view: 'check',
  game,
  sheet(params, rng) {
    const n = params.target;
    const truth = rng.next() < 0.5;
    const said = truth ? n : rng.pick([n - 1, n + 1].filter((x) => x >= 1 && x <= 10));
    return {
      prompt: 'uebung.scene.numeralSet.check',
      hint: 'uebung.numeralSet.hint',
      spots: params.display.spots,
      said,
      ...thumbs(truth),
    };
  },
  scene: (step) =>
    svg(
      '-90 -80 240 160',
      `${bag(0, 0, 130, sweets(step.spots, 90, 80, -5))}${numberNote(claim, 110, -40, step.said, 56)}`,
    ),
};

export const scenes = [apply, say, check];
