/**
 * Block 1, Sortieren: one piece above, three baskets below; the child taps the basket the piece
 * belongs in. Like the sorting automat of the game (src/data/tasks/sort-pieces.json):
 *
 * - level 1: by colour. Each basket already holds pieces of one colour in different forms.
 * - level 2: by form. Each basket holds pieces of one form in different colours; one wrong
 *   basket holds a piece of the piece's colour (the trap: sorting by colour instead of form).
 * - level 3: by size. Each basket holds pieces of one size in different forms and colours.
 *
 * Nobody says what is sorted by: the pieces already in the baskets show it. Whatever the rule
 * is not, varies inside every basket, so only the rule fits.
 *
 * The task itself comes from the game's sorting task (src/tasks/sort): same levels, same
 * generator, same checker. Only the picture is new.
 */
import { sortPieces } from '../../tasks/sort/logic.js';
import data from '../../data/tasks/sort-pieces.json';
import { colorSet } from '../../core/colors.js';
import { shape, basket, svg, SIZES } from '../draw.js';

const COLORS = colorSet(data.colors);

export const skill = 'sort';
export const maxLevel = 3;
/** The game's task type: its generator makes the task, its checker finds the right basket. */
export const game = sortPieces;

/**
 * The sheet for a task the game's generator made (params: { feature, values, pieces }): one
 * piece of its tray and the three baskets. A sheet: { prompt, hint, feature, piece, cards,
 * answer, guess }; a piece is { color, shape, size }. The game's checker finds the right basket.
 */
export function sheet(params, rng) {
  const { feature, values } = params;
  const { id, ...piece } = rng.pick(params.pieces);
  const answer = values.findIndex((_, i) => sortPieces.check(params, id, i));
  // What each basket already holds: three pieces that share the basket's value and differ in
  // everything else. The right basket never holds the piece's colour when colour is not the rule.
  const others = COLORS.filter((c) => c !== piece.color);
  const trapAt = rng.pick([0, 1, 2].filter((i) => i !== answer));
  const shapes = () => rng.shuffle(data.shapes).slice(0, 3);
  const colors = (i) => {
    if (i === answer) return rng.shuffle(others).slice(0, 3);
    const c = rng.shuffle(COLORS).slice(0, 3);
    if (i === trapAt && !c.includes(piece.color)) c[rng.int(0, 2)] = piece.color;
    return c;
  };
  const cards = values.map((v, i) => {
    if (feature === 'color') return { items: shapes().map((s) => ({ color: v, shape: s, size: 'medium' })) };
    const cs = colors(i);
    if (feature === 'shape') return { items: cs.map((c) => ({ color: c, shape: v, size: 'medium' })) };
    const ss = shapes();
    return { items: cs.map((c, k) => ({ color: c, shape: ss[k], size: v })) };
  });
  return {
    prompt: 'uebung.sort.which',
    hint: `uebung.sort.hint.${feature}`,
    feature,
    piece,
    cards,
    answer,
    guess: 1 / cards.length,
  };
}

const R = 34;
/** Pieces in a basket, and the piece above when sizes are compared, are drawn at this scale. */
const R_IN = 26;
export const drawPiece = (p, cx, cy, r = R) => shape(p.shape, { cx, cy, r: r * SIZES[p.size], color: p.color });

/** The picture above the cards. */
/** How big the piece above is drawn: at the baskets' scale when sizes are compared. */
export const pieceR = (task) => (task.feature === 'size' ? R_IN : R);

export function scene(task) {
  const r = pieceR(task);
  return svg('0 0 200 120', `<g class="u-focus">${drawPiece(task.piece, 100, 60, r)}</g>`, {
    fixed: task.feature === 'size',
  });
}

/** Where the three pieces lie in a basket: two at the bottom, one on top of them. */
const SPOTS = [
  [-32, 12],
  [32, 12],
  [0, -24],
];

/** Answer card `i`: a basket with the pieces it already holds. */
export function card(task, i) {
  const inside = task.cards[i].items.map((p, k) => drawPiece(p, SPOTS[k][0], SPOTS[k][1], R_IN)).join('');
  return basket(inside, { fixed: task.feature === 'size' });
}
