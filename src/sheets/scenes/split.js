/**
 * Zahlen zerlegen (block 26) as everyday scenes, on the game's funnel task (src/tasks/split):
 * - say: marbles on two plates, one plate under a napkin: "How many marbles are under the
 *   napkin?"; or both plates open: "How many marbles are there together?" (the game's question)
 * - apply: two plates, the left one has some apples: "Together there should be six. Put the
 *   missing apples on the right plate."
 */
import * as type from '../types/split.js';
import { apple } from '../art.js';
import { num } from './kit.js';

const game = type.game;

export const say = {
  id: 'split.napkin',
  skill: 'split',
  view: 'say',
  game,
  sheet(params, rng) {
    const s = type.sheet(params, rng);
    return {
      ...s,
      prompt: s.join ? 'uebung.scene.split.join' : 'uebung.scene.split.napkin',
      hint: s.join ? 'uebung.split.joinHint' : 'uebung.scene.split.napkinHint',
    };
  },
  scene: type.scene,
  card: type.card,
};

export const apply = {
  id: 'split.two-plates',
  skill: 'split',
  view: 'apply',
  game,
  fits: (params) => params.mode !== 'join' && params.target <= 10,
  sheet(params, rng) {
    const target = params.target;
    const left = params.given?.[0] ?? rng.int(1, target - 1);
    return {
      prompt: { key: 'uebung.scene.split.apply', params: { n: num(target) } },
      hint: 'uebung.scene.split.applyHint',
      lay: {
        item: apple,
        pile: target + 2,
        targets: 2,
        cap: target <= 5 ? 5 : 10,
        start: [left, 0],
        solution: [left, target - left],
        check: (c) => c[0] === left && c[0] + c[1] === target,
      },
      guess: 1 / 4,
      trapOfCounts: (c) => (c[1] === target ? 'total' : null),
    };
  },
  scene: () => '',
};

export const scenes = [say, apply];
