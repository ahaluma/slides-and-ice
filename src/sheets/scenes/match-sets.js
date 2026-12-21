/**
 * Gleiche Menge, anders gezeigt (block 15) as everyday scenes, on the game's plug task
 * (src/tasks/match-sets):
 * - say: a die (or a hand) above, cards with apples, marbles or fingers: "Where are as many as on
 *   the die?"
 * - check: the die and one card beside it: "Is that right? There are as many apples as dots on
 *   the die." The ways of showing come from the game's levels.
 */
import { matchPlugs } from '../../tasks/match-sets/logic.js';
import { svg, balls, hands, counted } from '../draw.js';
import { apple, spread } from '../art.js';
import { thumbs } from './kit.js';

const game = matchPlugs;
const die = (c) =>
  `<rect x="-50" y="-50" width="100" height="100" rx="14" fill="#fff" stroke="#37474f" stroke-width="4"/>${counted(balls(c.spots, { w: 80, h: 80, color: '#12343b', max: 24 }))}`;
const look = (c) => {
  if (c.look === 'fingers') return hands(c.n);
  if (c.look === 'dice') return die(c);
  if (c.look === 'apples') return counted(spread(c.spots, apple, { w: 110, h: 70, max: 22 }));
  return counted(balls(c.spots, { w: 110, h: 70, color: '#1f3a9e', max: 20 }));
};
const what = (c) =>
  c.look === 'fingers' ? 'fingers' : c.look === 'apples' ? 'apples' : c.look === 'dice' ? 'dots' : 'marbles';

export const say = {
  id: 'match-sets.same',
  skill: 'match-sets',
  view: 'say',
  game,
  sheet(params, rng) {
    const i = rng.int(0, params.left.length - 1);
    return {
      prompt: `uebung.scene.matchSets.say.${what(params.left[i])}`,
      hint: 'uebung.matchSets.hint',
      left: params.left[i],
      cards: params.right,
      answer: params.right.findIndex((_, j) => game.check(params, i, j)),
      guess: 1 / params.right.length,
    };
  },
  scene: (step) => svg('-120 -60 240 120', `<g class="u-focus">${look(step.left)}</g>`),
  card: (step, i) => svg('-62 -45 124 90', look(step.cards[i])),
};

export const check = {
  id: 'match-sets.same-claim',
  skill: 'match-sets',
  view: 'check',
  game,
  sheet(params, rng) {
    const i = rng.int(0, params.left.length - 1);
    const right = params.right.findIndex((_, j) => game.check(params, i, j));
    const truth = rng.next() < 0.5;
    const j = truth ? right : rng.pick(params.right.map((_, k) => k).filter((k) => k !== right));
    return {
      prompt: `uebung.scene.matchSets.check.${what(params.left[i])}.${what(params.right[j])}`,
      hint: 'uebung.matchSets.hint',
      left: params.left[i],
      other: params.right[j],
      ...thumbs(truth),
    };
  },
  scene: (step) =>
    svg(
      '-250 -75 500 150',
      `<g transform="translate(-125 0)">${look(step.left)}</g><text x="0" y="16" font-size="48" font-weight="800" text-anchor="middle" fill="#f57f17">=?</text><g class="u-focus" transform="translate(130 0) scale(${step.other.look === 'fingers' ? 1 : 1.5})">${look(step.other)}</g>`,
    ),
};

export const scenes = [say, check];
