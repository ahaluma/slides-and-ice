/**
 * The sheets of the question gate (src/gate/): each planned sheet gets its view and scene
 * (`withViews`), and its task is made with the game's task type (`makeSheet`). What a visit asks
 * comes from the question gate (or a test probe).
 *
 * Pure: no DOM.
 */
import { easedFor } from '../core/generator.js';
import { trapsOpen, trapsControl } from '../core/traps.js';
import { scenesOf } from './scenes/index.js';
import { viewKnown, viewTried } from './views.js';
import { TYPES } from './types/index.js';
import { fallbacks } from '../core/witness.js';
import { askedKeys, noteAsked, hashKey, freshness } from '../core/asked.js';

/** A block of sheets of the same kind (same view, same scene): at least BLOCK.min, at most BLOCK.max. */
export const BLOCK = { min: 3, max: 5 };

/**
 * Splits a round into blocks: sheets next to each other with the same skill and the same planned
 * view stay together, and a run longer than BLOCK.max is cut into even parts (6: 3 + 3, 7: 4 + 3).
 */
export function blocksOf(list) {
  const runs = [];
  for (const item of list) {
    const key = `${item.skill}|${item.view ?? ''}`;
    if (runs.length && runs.at(-1).key === key) runs.at(-1).items.push(item);
    else runs.push({ key, items: [item] });
  }
  const blocks = [];
  for (const { items } of runs) {
    const parts = Math.ceil(items.length / BLOCK.max);
    let at = 0;
    for (let p = 0; p < parts; p++) {
      const size = Math.floor(items.length / parts) + (p < items.length % parts ? 1 : 0);
      blocks.push(items.slice(at, (at += size)));
    }
  }
  return blocks;
}

/**
 * Gives each sheet of a round its view and scene, block by block (`blocksOf`): all sheets of a block
 * have the same view and the same scene, so the question said at the start of a block holds for
 * the sheets after it, and a new question comes with a new kind of task. A view the child does not
 * know yet comes first, a view not twice in a visit where another fits, the next block not the
 * same view as the one before. A view the child has never tried starts a level lower (a new view,
 * small numbers again).
 */
export function withViews(list, learner, rng) {
  const out = [];
  const used = new Set();
  let lastView = null;
  let lastScene = null;
  for (const block of blocksOf(list)) {
    const { skill, view: planned } = block[0];
    const scenes = scenesOf(skill);
    const views = [...new Set(scenes.map((s) => s.view))];
    let view = planned;
    if (!views.includes(view)) {
      const fresh = views.filter((v) => !viewKnown(learner, skill, v));
      const unused = (vs) => vs.filter((v) => !used.has(`${skill}|${v}`));
      let pool = block.some((i) => i.trap || i.review) || !fresh.length ? views : fresh;
      if (unused(pool).length) pool = unused(pool);
      else if (unused(views).length) pool = unused(views);
      if (pool.length > 1) pool = pool.filter((v) => v !== lastView);
      view = rng.pick(pool);
    }
    used.add(`${skill}|${view}`);
    lastView = view;
    let options = scenes.filter((s) => s.view === view);
    if (options.length > 1) options = options.filter((s) => s.id !== lastScene);
    const scene = rng.pick(options);
    lastScene = scene.id;
    const lower = view !== 'say' && !viewTried(learner, skill, view);
    for (const item of block) {
      const down = lower && !item.review && item.difficulty > 1;
      out.push({ ...item, view, scene: scene.id, ...(down ? { difficulty: item.difficulty - 1 } : {}) });
    }
  }
  return out;
}

/** The scene of a planned sheet: the one named, else the block's first. */
export function sceneOf(item) {
  const scenes = scenesOf(item.skill);
  return scenes.find((s) => s.id === item.scene) ?? scenes[0];
}

/** How many things a plate of a sheet holds (sheet.js lays no more on it). */
export const capOf = (lay) => lay.cap ?? Math.ceil(Math.min(lay.pile, 10) / 5) * 5;

/**
 * Does the sheet have a solution the child can reach (the sheet's witness, like core/witness.js
 * for the obstacles)? Every step must have one: a card sheet a right card that no other card
 * looks like (so the right answer is the only one that counts as right and is never marked wrong
 * on a card that looks the same), a sheet where things are laid a solution that the sheet's own
 * check accepts, with no more things than the pile and no plate fuller than it holds, and that is
 * not already solved before the child begins.
 */
export function sheetSolvable(sheet) {
  const steps = sheet?.steps ?? [sheet];
  if (!steps.length) return false;
  return steps.every((step) => {
    if (step?.lay) {
      const { lay } = step;
      const sum = (c) => c.reduce((a, b) => a + b, 0);
      const start = lay.start ?? lay.solution.map(() => 0);
      return (
        lay.check([...lay.solution]) === true &&
        lay.solution.every((n) => Number.isInteger(n) && n >= 0 && n <= capOf(lay)) &&
        sum(lay.solution) <= lay.pile &&
        sum(start) <= lay.pile &&
        !lay.check([...start])
      );
    }
    const cards = step?.cards;
    if (!Array.isArray(cards) || !Number.isInteger(step.answer) || step.answer < 0 || step.answer >= cards.length)
      return false;
    const right = JSON.stringify(cards[step.answer]);
    return cards.filter((c) => JSON.stringify(c) === right).length === 1;
  });
}

/**
 * Makes the task of a planned sheet with the game's task type, then the sheet itself.
 * Every sheet can be solved, by design (docs/ux-guide.md, rule 31): the sheet is made again (the rng
 * moves on) until it has a solution (`sheetSolvable`). If that fails `tries` times, the eased
 * first level comes instead, and the case is noted (`fallbacks` of core/witness.js).
 * Returns the sheet with what the learner model needs: { ...sheet, params, open, control }.
 *
 * `seen` (the keys of the sheets a visit asked so far, `sheetKey`) makes a visit never ask the same
 * sheet twice: a sheet asked already is made again; when the level has nothing new left, the nearest
 * level of the type that has (a level lower first). The key of the new sheet goes into `seen`.
 *
 * `learner` (optional) brings the sheets asked in the last visits and rounds (core/asked.js, group
 * `sheet:<skill>`): of the tries at the sheet's level, one not asked lately comes first, else the one
 * asked longest ago. They never change the level. The new sheet is noted there as asked.
 */
export function makeSheet(item, rng, { tries = 20, seen = null, learner = null } = {}) {
  const fresh = (made) => made && sheetSolvable(made) && !seen?.has(sheetKey(item, made));
  const group = `sheet:${item.skill}`;
  const take = (made) => {
    seen?.add(sheetKey(item, made));
    noteAsked(learner, group, hashKey(sheetKey(item, made)));
    return made;
  };
  const recent = askedKeys(learner, group);
  let best = null;
  let score = -Infinity;
  for (let i = 0; i < tries && score !== Infinity; i++) {
    const made = trySheet(item, rng);
    if (!fresh(made)) continue;
    const s = recent.length ? freshness(recent, hashKey(sheetKey(item, made))) : Infinity;
    if (s > score) [best, score] = [made, s];
  }
  if (best) return take(best);
  if (seen) {
    const max = TYPES[item.skill]?.maxLevel ?? item.difficulty;
    for (const d of [-1, 1, -2, 2, -3, 3]) {
      const difficulty = item.difficulty + d;
      if (difficulty < 1 || difficulty > max) continue;
      for (let i = 0; i < tries; i++) {
        const made = trySheet({ ...item, difficulty }, rng);
        if (fresh(made)) return take(made);
      }
    }
    // Nothing new on any level (no plan of the game gets here): a sheet that can be solved.
    for (let i = 0; i < tries; i++) {
      const made = trySheet(item, rng);
      if (made && sheetSolvable(made)) return take(made);
    }
  }
  const safe = trySheet({ ...item, difficulty: 1, eased: true, trap: null }, rng);
  if (!safe || !sheetSolvable(safe)) throw new Error(`witness: no sheet that can be solved for ${item.skill}`);
  fallbacks.push({ sheet: item.skill, scene: item.scene ?? null, difficulty: item.difficulty, step: 'sheet' });
  console.warn('witness: safe way out', { sheet: item.skill, difficulty: item.difficulty });
  return safe;
}

/** What makes two sheets the same question: the skill, the scene and the task's numbers. */
export const sheetKey = (item, made) => `${item.skill}|${made.kit?.id ?? ''}|${JSON.stringify(made.params)}`;

function trySheet(item, rng) {
  let scene = sceneOf(item);
  const game = scene.game;
  const args = { ...easedFor(game, item.difficulty, item.eased), rng, ...(item.trap ? { trap: item.trap } : {}) };
  const params = game.generate(args);
  // A scene that does not fit this task (a claim about two plates, and there are three): another
  // scene of the block that fits. If none fits, the task is made again.
  if (scene.fits && !scene.fits(params)) scene = scenesOf(item.skill).find((s) => !s.fits || s.fits(params));
  if (!scene) return null;
  const sheet = scene.sheet(params, rng, args);
  return {
    ...sheet,
    params,
    kit: scene,
    view: scene.view,
    open: trapsOpen(game, params),
    control: trapsControl(game, params),
  };
}
