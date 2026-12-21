/**
 * Block 8, Verwandeln: a piece goes into the magic machine; the machine's card shows what it makes
 * (a colour, a form, or both, one after the other). The cards show what may come out; one is right.
 *
 * In the game the magic machine is a tool beside an obstacle, not a task of its own, so this block
 * has its own small generator. The levels (magic.json) and what comes out (`transform`) are the
 * game's own (src/machines/magic).
 */
import { MAGIC, transform } from '../../machines/magic/logic.js';
import { colorSet, css } from '../../core/colors.js';
import { svg, shape } from '../draw.js';

const COLORS = colorSet('basic');
const SHAPES = ['circle', 'square', 'triangle'];

export const skill = 'transform';
export const maxLevel = 3;

/** The task: a piece and the machine's rules. Smaller steps after struggling: the level below. */
export const game = {
  id: 'uebung-transform',
  skills: ['transform'],
  obstacles: [],
  generate({ difficulty, rng }) {
    const lvl = MAGIC.levels[difficulty] ?? MAGIC.levels[1];
    const piece = { color: rng.pick(COLORS), shape: rng.pick(SHAPES) };
    const rules = lvl.rules.map((feature) => ({
      feature,
      to: rng.pick((feature === 'color' ? COLORS : SHAPES).filter((v) => v !== piece[feature])),
    }));
    return { piece, rules };
  },
};

export function sheet(params, rng) {
  const { piece, rules } = params;
  const right = transform(piece, rules);
  const key = (p) => `${p.color}/${p.shape}`;
  const wrong = [{ ...piece }];
  // What a child who changed the wrong feature, or only one of two, would expect.
  if (rules.length === 2) wrong.push(transform(piece, [rules[0]]), transform(piece, [rules[1]]));
  else {
    const r = rules[0];
    const other = r.feature === 'color' ? 'shape' : 'color';
    const pool = (other === 'color' ? COLORS : SHAPES).filter((v) => v !== piece[other]);
    wrong.push({ ...piece, [other]: rng.pick(pool) });
  }
  const cards = rng.shuffle([
    right,
    ...wrong.filter((w, i) => key(w) !== key(right) && wrong.findIndex((x) => key(x) === key(w)) === i).slice(0, 2),
  ]);
  return {
    prompt: 'uebung.transform.ask',
    hint: 'uebung.transform.hint',
    piece,
    rules,
    cards,
    answer: cards.findIndex((c) => key(c) === key(right)),
    guess: 1 / cards.length,
  };
}

const rule = (r, x) =>
  r.feature === 'color'
    ? `<circle cx="${x}" cy="0" r="14" fill="none" stroke="#fff" stroke-width="2"/><circle cx="${x}" cy="0" r="10" fill="${css(r.to)}"/>`
    : shape(r.to, { cx: x, cy: 0, r: 11, color: '#ffffff', stroke: '#ffffff' });

export const scene = (task) => {
  const w = 60 + task.rules.length * 50;
  const machine =
    `<rect x="70" y="-34" width="${w - 20}" height="68" rx="12" fill="#7e57c2" stroke="#4527a0" stroke-width="4"/>` +
    task.rules.map((r, i) => rule(r, 95 + i * 48)).join('');
  return svg(
    `-10 -45 ${w + 150} 90`,
    `<g class="u-focus">${shape(task.piece.shape, { cx: 25, cy: 0, r: 24, color: task.piece.color })}</g>
    <path d="M55 0 H66 M60 -6 L66 0 L60 6" stroke="#37474f" stroke-width="4" fill="none" stroke-linecap="round"/>${machine}
    <path d="M${w + 55} 0 H${w + 66} M${w + 60} -6 L${w + 66} 0 L${w + 60} 6" stroke="#37474f" stroke-width="4" fill="none" stroke-linecap="round"/>
    <text x="${w + 98}" y="14" font-size="40" text-anchor="middle" fill="#9e9e9e" font-weight="700">?</text>`,
  );
};
export const card = (task, i) =>
  svg('-40 -40 80 80', shape(task.cards[i].shape, { r: 26, color: task.cards[i].color }));
