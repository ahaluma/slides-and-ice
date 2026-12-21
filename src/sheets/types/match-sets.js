/**
 * Block 15, Gleiche Menge, anders gezeigt: one card of the game's plug automat above (a die, later
 * fingers), the cards below show amounts another way (apples in a row, scattered dots, rows of
 * five); one has as many. One pair per sheet instead of three. Cards and check from the game
 * (src/tasks/match-sets).
 */
import { matchPlugs } from '../../tasks/match-sets/logic.js';
import { svg, balls, hands } from '../draw.js';

export const skill = 'match-sets';
export const maxLevel = 3;
export const game = matchPlugs;

export function sheet(params, rng) {
  const i = rng.int(0, params.left.length - 1);
  return {
    prompt: 'uebung.matchSets.ask',
    hint: 'uebung.matchSets.hint',
    left: params.left[i],
    cards: params.right,
    answer: params.right.findIndex((_, j) => matchPlugs.check(params, i, j)),
    guess: 1 / params.right.length,
  };
}

const look = (c, color) =>
  c.look === 'fingers'
    ? hands(c.n)
    : balls(c.spots, { w: c.look === 'dice' ? 80 : 110, h: 70, color, max: c.look === 'dice' ? 24 : 20 });

export const scene = (task) => {
  const frame =
    task.left.look === 'dice'
      ? `<rect x="-50" y="-50" width="100" height="100" rx="14" fill="#fff" stroke="#37474f" stroke-width="4"/>`
      : '';
  return svg('-120 -60 240 120', `<g class="u-focus">${frame}${look(task.left, '#12343b')}</g>`);
};
export const card = (task, i) =>
  svg('-62 -45 124 90', look(task.cards[i], task.cards[i].look === 'apples' ? '#c62828' : '#1f3a9e'));
