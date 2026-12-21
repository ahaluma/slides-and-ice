/**
 * Block 26, Zahlen zerlegen. Level 1: two signs with dots, "how many together?". From level 2 on:
 * the whole above (dots, from level 3 the digit alone), below it two parts, one under a cloth:
 * "how many are under the cloth?". The task (whole, parts, the board's split) comes from the
 * game's two-funnel automat (src/tasks/split); the automat checks by its funnels, so the sheet
 * compares the number itself. Cards: the answer, one off, and the whole (taken for the part).
 */
import { twoFunnels } from '../../tasks/split/logic.js';
import { arrange } from '../../core/amounts.js';
import { svg, balls, amount, digit, counted } from '../draw.js';

export const skill = 'split';
export const maxLevel = 4;
export const game = twoFunnels;

export function sheet(params, rng) {
  const join = params.mode === 'join';
  const parts = join
    ? params.parts
    : (params.given ??
      (() => {
        const left = rng.int(1, params.target - 1);
        return [left, params.target - left];
      })());
  const hidden = join ? null : rng.int(0, 1);
  const want = join ? params.target : parts[hidden];
  const near = rng.shuffle([want - 1, want + 1].filter((n) => n >= 1 && n !== params.target));
  const cards = rng.shuffle(
    [want, join ? near[0] : params.target, near[join ? 1 : 0] ?? want + 2].filter(
      (n, i, a) => n >= 1 && a.indexOf(n) === i,
    ),
  );
  return {
    prompt: join ? 'uebung.split.join' : 'uebung.split.cloth',
    hint: join ? 'uebung.split.joinHint' : 'uebung.split.clothHint',
    join,
    target: params.target,
    parts,
    hidden,
    digitOnly: params.digitOnly || params.target >= 7,
    cards,
    answer: cards.indexOf(want),
    guess: 1 / cards.length,
    // The whole taken for the part.
    trapOf: (i) => (!join && cards[i] === params.target ? 'total' : null),
  };
}

const part = (n, x, hidden) => {
  const plate = `<rect x="${x - 56}" y="20" width="112" height="72" rx="10" fill="#fff" stroke="#37474f" stroke-width="3"/>`;
  if (!hidden)
    return `${plate}<g transform="translate(${x} 56)">${counted(balls(arrange(n, 'dice'), { w: 96, h: 60, color: '#1f3a9e' }))}</g>`;
  // The cloth: a soft purple cover with folds.
  return `${plate}<path class="u-focus" d="M${x - 58} 24 Q${x} 6 ${x + 58} 24 L${x + 54} 94 Q${x + 30} 86 ${x} 96 Q${x - 30} 86 ${x - 54} 94 Z" fill="#8e24aa" stroke="#4a148c" stroke-width="3"/><path d="M${x - 20} 30 L${x - 26} 88 M${x + 18} 30 L${x + 24} 88" stroke="#6a1b9a" stroke-width="3"/>`;
};

export const scene = (task) => {
  if (task.join) {
    return svg(
      '-130 0 260 100',
      `${part(task.parts[0], -64)}${part(task.parts[1], 64)}<text x="0" y="66" font-size="30" font-weight="800" text-anchor="middle" fill="#37474f">+</text>`,
    );
  }
  const whole = task.digitOnly
    ? digit(task.target, { size: 52, y: -50 })
    : `<g transform="translate(0 -50)">${balls(arrange(task.target, task.target > 6 ? 'fives' : 'dice'), { w: 190, h: 64, color: '#c62828' })}</g>`;
  return svg(
    '-130 -94 260 194',
    `<rect x="-110" y="-90" width="220" height="80" rx="12" fill="#fff8e1" stroke="#f9a825" stroke-width="3"/>${whole}
     <path d="M-40 -8 L-64 18 M40 -8 L64 18" stroke="#90a4ae" stroke-width="4"/>
     ${part(task.parts[0], -64, task.hidden === 0)}${part(task.parts[1], 64, task.hidden === 1)}`,
  );
};
export const card = (task, i) => svg('-60 -40 120 80', amount(task.cards[i]));
