/**
 * Block 21, Verdoppeln: the top window wants an amount (a row, scattered, or a digit on a lid);
 * below stands a mirror that shows every ball twice. "How many must you put in front of the
 * mirror?" Cards: half, the whole amount (the trap `no-mirror`) and one off. Task and the named
 * wrong answers from the game's mirror automat (src/tasks/double).
 */
import { double } from '../../tasks/double/logic.js';
import { arrange } from '../../core/amounts.js';
import { createRng } from '../../core/random.js';
import { svg, balls, amount, digit } from '../draw.js';

export const skill = 'double';
export const maxLevel = 3;
export const game = double;

export function sheet(params, rng) {
  const { half, total } = params;
  // Always the whole amount (the mirror forgotten), and one off. With one a side (two in all) neither
  // one off fits (none, or the whole amount): three, so no card is empty.
  const slips = [half - 1, half + 1].filter((n) => n >= 1 && n !== total);
  const slip = slips.length ? rng.pick(slips) : total + 1;
  const cards = rng.shuffle([half, total, slip].filter((n, i, a) => a.indexOf(n) === i));
  return {
    prompt: 'uebung.double.ask',
    hint: 'uebung.double.hint',
    total,
    lid: params.digit,
    spots:
      params.show === 'row'
        ? arrange(total, total <= 5 ? 'row' : 'fives')
        : arrange(total, 'scattered', createRng(params.seed)),
    cards,
    answer: cards.findIndex((n) => double.check(params, n)),
    guess: 1 / cards.length,
    trapOf: (i) => double.trapOf(params, cards[i]),
  };
}

export const scene = (task) => {
  const top = task.lid
    ? `<rect x="-60" y="-80" width="120" height="70" rx="10" fill="#90a4ae" stroke="#37474f" stroke-width="4"/>${digit(task.total, { size: 50, color: '#fff', y: -45 })}`
    : `<rect x="-104" y="-84" width="208" height="78" rx="12" fill="#fff" stroke="#37474f" stroke-width="4"/><g transform="translate(0 -45)">${balls(task.spots, { w: 190, h: 64 })}</g>`;
  const mirror = `<rect x="-104" y="4" width="208" height="64" rx="12" fill="#fff" stroke="#37474f" stroke-width="4"/>
    <rect x="-4" y="8" width="8" height="56" fill="#b3e5fc" stroke="#4fc3f7" stroke-width="2"/>
    <text x="-52" y="50" font-size="34" text-anchor="middle" fill="#f9a825" font-weight="800" class="u-focus">?</text>
    <text x="52" y="50" font-size="34" text-anchor="middle" fill="#b0bec5" font-weight="800">?</text>`;
  return svg('-110 -90 220 164', top + mirror);
};
export const card = (task, i) => svg('-60 -40 120 80', amount(task.cards[i]));
