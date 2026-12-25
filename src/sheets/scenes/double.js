/**
 * Verdoppeln (block 21) as everyday scenes, on the game's mirror task (src/tasks/double): a butterfly has the
 * same dots on both wings.
 * - say: one wing shows its dots, the other is blank: "Both wings look the same. How many dots does the
 *   butterfly have?" The one wing alone is the game's trap `no-mirror`.
 * - apply: the child makes the right wing like the left one, dot by dot, and then says how many there are now.
 */
import * as type from '../types/double.js';

const game = type.game;
const dot = (x, y, r) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#283593" stroke="#fff" stroke-width="${r * 0.15}"/>`;

export const say = {
  id: 'double.butterfly',
  skill: 'double',
  view: 'say',
  game,
  sheet: type.sheet,
  scene: (step) => type.scene(step),
  card: type.card,
};

export const apply = {
  id: 'double.butterfly-dots',
  skill: 'double',
  view: 'apply',
  game,
  sheet(params, rng) {
    const { half, total } = params;
    const lay = {
      prompt: 'uebung.scene.double.apply',
      hint: 'uebung.scene.double.applyHint',
      lay: {
        item: (x, y, r) => dot(x, y, r),
        // Two dots more than the wing needs, so an empty tray is not the answer.
        pile: total + 2,
        targets: 2,
        cap: 5,
        look: 'wing',
        // The left wing is finished; only the right one is the child's.
        start: [half, 0],
        fixed: [0],
        solution: [half, half],
        check: (c) => c[0] === half && c[1] === half,
      },
    };
    const together = { ...type.sheet(params, rng), prompt: 'uebung.scene.double.together', both: true };
    return { ...lay, steps: [lay, together], guess: together.guess / 6 };
  },
  scene: (step) => (step.lay ? '' : type.scene(step, { both: true })),
  card: type.card,
};

export const scenes = [say, apply];
