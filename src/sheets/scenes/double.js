/**
 * Verdoppeln (block 21) as everyday scenes, on the game's mirror task (src/tasks/double):
 * - say: "The butterfly has six dots, the same number on each wing. How many are on one wing?"
 * - apply: the dots lie on a tray: "Put all the dots on the wings, the same number on each." All of
 *   them on one wing is the game's trap `no-mirror`.
 * The whole amount (on level 3 only as a number) comes from the game's task.
 */
import * as type from '../types/double.js';
import { svg, digit, balls } from '../draw.js';
import { butterflyBody } from '../art.js';
import { num } from './kit.js';

const game = type.game;
const dot = (x, y, r) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#283593" stroke="#fff" stroke-width="${r * 0.15}"/>`;

export const say = {
  id: 'double.butterfly',
  skill: 'double',
  view: 'say',
  game,
  sheet(params, rng) {
    return {
      ...type.sheet(params, rng),
      prompt: { key: 'uebung.scene.double.say', params: { n: num(params.total) } },
      hint: 'uebung.scene.double.hint',
    };
  },
  scene: (step) => {
    const wing = (dir) =>
      `<path d="M0 0 C${dir * 30} -70 ${dir * 110} -60 ${dir * 100} -10 C${dir * 110} 30 ${dir * 60} 70 0 40 Z" fill="#ffb74d" stroke="#e65100" stroke-width="4"/>`;
    const all = step.lid
      ? `<g transform="translate(0 -95)"><rect x="-40" y="-26" width="80" height="52" rx="10" fill="#fff8e1" stroke="#f9a825" stroke-width="3"/>${digit(step.total, { size: 40 })}</g>`
      : `<g transform="translate(0 -95)"><rect x="-110" y="-28" width="220" height="56" rx="10" fill="#fff8e1" stroke="#f9a825" stroke-width="3"/>${balls(step.spots, { w: 200, h: 46, color: '#283593', max: 22 })}</g>`;
    return svg(
      '-120 -130 240 190',
      `${all}<g class="u-focus">${wing(-1)}${wing(1)}</g>${butterflyBody(0, -40, 80)}<text x="-55" y="12" font-size="30" font-weight="800" text-anchor="middle" fill="#e65100">?</text><text x="55" y="12" font-size="30" font-weight="800" text-anchor="middle" fill="#e65100">?</text>`,
    );
  },
  card: type.card,
};

export const apply = {
  id: 'double.butterfly-dots',
  skill: 'double',
  view: 'apply',
  game,
  fits: (params) => !params.digit,
  sheet(params) {
    const { half, total } = params;
    return {
      prompt: 'uebung.scene.double.apply',
      hint: 'uebung.scene.double.hint',
      lay: {
        item: (x, y, r) => dot(x, y, r),
        pile: total,
        targets: 2,
        cap: half < 5 ? 5 : 10,
        look: 'wing',
        solution: [half, half],
        check: (c) => c[0] === c[1] && c[0] + c[1] === total && game.check(params, c[0]),
      },
      guess: 1 / (total + 1),
      trapOfCounts: (c) => game.trapOf(params, Math.max(...c)),
    };
  },
  scene: () => '',
};

export const scenes = [say, apply];
