/**
 * Sortieren (block 1) as everyday scenes, on the game's sorting task (src/tasks/sort):
 * - say: tidying up: a toy block and three baskets: "Which basket does the block go in?"
 * - check: one basket with an arrow: "Is that right? The block goes in this basket."
 * By colour, then by form, then by size, as the game's levels say.
 */
import * as type from '../types/sort.js';
import { svg } from '../draw.js';
import { thumbs, nest } from './kit.js';

const game = type.game;

export const say = {
  id: 'sort.toys',
  skill: 'sort',
  view: 'say',
  game,
  sheet(params, rng) {
    const s = type.sheet(params, rng);
    return { ...s, prompt: 'uebung.scene.sort.say' };
  },
  scene: type.scene,
  card: type.card,
};

export const check = {
  id: 'sort.toys-claim',
  skill: 'sort',
  view: 'check',
  game,
  sheet(params, rng) {
    const s = type.sheet(params, rng);
    const truth = rng.next() < 0.5;
    const at = truth ? s.answer : rng.pick([0, 1, 2].filter((i) => i !== s.answer));
    return { ...s, prompt: 'uebung.scene.sort.check', baskets: s.cards, pointAt: at, ...thumbs(truth) };
  },
  // The piece on top, the three baskets below, and an arrow from the piece into one basket.
  scene: (step) => {
    const piece = type.drawPiece(step.piece, 260, 50, type.pieceR(step));
    const baskets = step.baskets
      .map((_, i) => nest(type.card({ ...step, cards: step.baskets }, i), 10 + i * 170, 150, 160, 150))
      .join('');
    const tx = 90 + step.pointAt * 170;
    const [x0, y0, x1, y1] = [260, 98, tx, 172];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const [ux, uy] = [(x1 - x0) / len, (y1 - y0) / len];
    const head = (sign) => `${x1 - ux * 16 + sign * uy * 12} ${y1 - uy * 16 - sign * ux * 12}`;
    const arrow = `<path class="u-focus" d="M${x0} ${y0} L${x1} ${y1} M${head(1)} L${x1} ${y1} L${head(-1)}" stroke="#f57f17" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    return svg('0 0 520 300', `${baskets}<g class="u-focus">${piece}</g>${arrow}`, { fixed: step.feature === 'size' });
  },
};

export const scenes = [say, check];
