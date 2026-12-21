import data from '../data/stages.json';
import { askedKeys, noteAsked, hashKey, freshness } from './asked.js';

/**
 * Which stage plays which skill (docs/stages.md): where a stage of src/stages/ fits the skill,
 * the question gate plays that stage instead of sheets. The game's learner model
 * decides what is asked (the level of every task, first aid with smaller numbers); the stage only
 * plays it and reports each answer, which then counts like a sheet.
 *
 * Pure: no DOM.
 */

/** The stages the question gate can play, and the languages each speaks. */
export const STAGES = Object.fromEntries(
  ['cookies', 'buttons', 'bus', 'machine', 'toyroom', 'beads', 'workbench', 'blocks'].map((id) => [
    id,
    { languages: ['de', 'en', 'ne'] },
  ]),
);

const { _: note, ...MAP } = data;
export { MAP as STAGE_MAP };

/** The stage that plays this skill in this language, or null (then the gate shows sheets). */
export function stageFor(skill, lang = 'de') {
  const entry = MAP[skill];
  return entry && STAGES[entry.stage]?.languages.includes(lang) ? entry.stage : null;
}

/** Steps where one of two answers is right: yes or no, the red or the blue plate. */
const TWO_WAY = new Set(['same', 'compare', 'share']);

/**
 * How likely a guess fits, per step of the stages after the cookie tray (the game's guess guard).
 * Yes or no is 1/2; a choice among a few things about 1/3; a number card about 1/6; putting
 * things in order, laying out a pattern or a mirror image hardly by chance.
 */
const STEP_GUESS = {
  glance: 1 / 6,
  fives: 1 / 10,
  keep: 1 / 2,
  path: 1 / 6,
  numeral: 1 / 3,
  ordinal: 1 / 4,
  where: 1 / 3,
  front: 1 / 3,
  side: 1 / 2,
  next: 1 / 3,
  gap: 1 / 3,
  long: 1 / 3,
  core: 1 / 3,
  fit: 1 / 3,
  compose: 1 / 3,
  order: 1 / 6,
  reach: 1 / 3,
  measure: 1 / 5,
  mirror: 1 / 4,
  chance: 1 / 2,
  // The question gate's own skills (skills.json, `practice`).
  weigh: 1 / 3,
  pour: 1 / 3,
  solids: 1 / 3,
  money: 1 / 6,
  clock: 1 / 6,
  diff: 1 / 4,
  guess: 1 / 3,
  copy: 1 / 6,
  transfer: 1 / 6,
};

/**
 * How likely a guess fits the `i`-th question of a skill at a level (the question gate's guess
 * guard, tasks/gate/logic.js): the stage's step there, or about one in three for a sheet.
 */
export function questionGuess(skill, level, i = 0) {
  const entry = MAP[skill];
  if (!entry) return 1 / 3;
  const at = entry.levels[Math.max(1, Math.min(entry.levels.length, level)) - 1];
  const step = at.steps[i % at.steps.length];
  if (entry.stage !== 'cookies') return STEP_GUESS[step] ?? 1 / 3;
  if (TWO_WAY.has(step)) return 1 / 2;
  return step === 'match' ? 0 : 1 / 6;
}

const span = ([lo, hi]) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

/**
 * Every question a step of the cookie tray can ask with the cookies of one level: [{ key, task }]. `key` is what
 * the child sees and is asked; two questions with the same key are the same question (the cookies left on the
 * tray aside). `task` is how the stage lays the cookies out (src/stages/src/practice/cookie-stage.js): `red` and
 * `blue` on the plates, `more` for more or fewer, `part` for the bonds (on the plate, or out from under the cover).
 * `wide` also lists what the level itself would not ask (a step with few questions, so a visit still has five).
 */
function cookieQuestions(step, at, wide = false) {
  const out = [];
  const put = (key, task) => out.push({ key: `${step}:${key}`, task });
  const ns = at.red ? [] : span(at.cookies);
  if (step === 'match')
    for (const red of wide ? span([1, 5]) : at.red ? span(at.red) : []) put(red, { cookies: 2 * red, red });
  if (step === 'fill5' || step === 'fill10' || step === 'hidden5' || step === 'hidden10') {
    // While the bond is new, the stage leaves one or two places free (or brings one or two out); wide: any.
    const t = step.endsWith('10') ? 10 : 5;
    const parts = step.startsWith('fill')
      ? wide
        ? span([0, t - 1])
        : [t - 1, t - 2]
      : wide
        ? span([1, t - 1])
        : [1, 2];
    for (const part of parts) put(part, { cookies: t, part });
  }
  for (const n of ns) {
    if (step === 'count') put(n, { cookies: n, red: n, blue: 0 });
    if (step === 'left' || step === 'share') put(n, { cookies: n });
    // One more: some on red and at least one left on the tray; one less: two or more on red.
    if (step === 'add') for (let r = 1; r <= Math.min(4, n - 1); r++) put(r, { cookies: n, red: r, blue: 0 });
    if (step === 'take') for (let r = 2; r <= n; r++) put(r, { cookies: n, red: r, blue: 0 });
    if (step === 'same' || step === 'compare') {
      for (let r = 1; r < n; r++) {
        for (const b of [n - r, n - r - 1]) {
          if (b < 1 || (step === 'compare' && r === b)) continue;
          if (step === 'same') put(`${r}|${b}`, { cookies: n, red: r, blue: b, same: r === b });
          else for (const more of [true, false]) put(`${r}|${b}|${more}`, { cookies: n, red: r, blue: b, more });
        }
      }
    }
  }
  return out;
}

/** The levels tried for a new question: the item's own, then a level lower, a level higher, and so on. */
const nearLevels = (level, max) =>
  [0, -1, 1, -2, 2, -3, 3, -4, 4].map((d) => level + d).filter((l) => l >= 1 && l <= max);

/**
 * A question of the cookie tray that the visit has not asked yet (keys in `seen`). From the item's level first,
 * then from the nearest level that still has a new one, then from the wider questions of the step. For the same
 * or not, about half the time the same on both plates, as before. Among the new ones of a level, one not asked in
 * the last visits and rounds (`recent`, hashed keys, core/asked.js) comes first, else the one asked longest ago.
 */
function freshCookies(entry, step, level, seen, random, recent = [], onKey = () => {}) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const wantSame = step === 'same' ? random() < 0.5 : null;
  const tiers = [
    ...nearLevels(level, entry.levels.length).map((l) => cookieQuestions(step, entry.levels[l - 1])),
    cookieQuestions(step, entry.levels[level - 1], true),
  ];
  for (const tier of tiers) {
    const fresh = tier.filter((q) => !seen.has(q.key));
    if (!fresh.length) continue;
    const liked = wantSame === null ? fresh : fresh.filter((q) => q.task.same === wantSame);
    let keys = [...new Set((liked.length ? liked : fresh).map((q) => q.key))];
    if (recent.length) {
      const score = (k) => freshness(recent, hashKey(k));
      const top = Math.max(...keys.map(score));
      keys = keys.filter((k) => score(k) === top);
    }
    const key = pick(keys);
    seen.add(key);
    onKey(key);
    return pick(fresh.filter((q) => q.key === key)).task;
  }
  // Nothing new anywhere (no plan of the game gets here): the step's first question.
  return (
    cookieQuestions(step, entry.levels[level - 1], true)[0]?.task ?? {
      cookies: entry.levels[level - 1].cookies?.[0] ?? 5,
    }
  );
}

/**
 * The questions of one visit, from the question gate's items (or a test probe's plan):
 * one question per item, the skill's steps in turn. An eased item (first aid) is asked one level
 * lower. Returns [{ step, cookies, red?, blue?, more?, part?, item, level, guess }] at the cookie
 * tray, and [{ step, at, item, level, guess }] at the other stages (`at`: the stage's own level,
 * 0 to 2; those stages make each task themselves and never ask one twice in a visit, practice/plan.js
 * `freshTask`). At the cookie tray the game makes every question, and a visit never asks the same one
 * twice (`freshCookies`).
 */
export function stageTasks(skill, items, random = Math.random, learner = null) {
  const entry = MAP[skill];
  if (!entry) return [];
  const levelOf = (item) => Math.max(1, Math.min(entry.levels.length, (item.difficulty ?? 1) - (item.eased ? 1 : 0)));
  if (entry.stage !== 'cookies') {
    return items.map((item, i) => {
      const level = levelOf(item);
      const { steps, at } = entry.levels[level - 1];
      const step = steps[i % steps.length];
      return { step, at, item, level, guess: STEP_GUESS[step] ?? 1 / 3 };
    });
  }
  const seen = new Set();
  const tasks = items.map((item, i) => {
    const level = levelOf(item);
    const at = entry.levels[level - 1];
    const step = at.steps[i % at.steps.length];
    // The questions of the last visits and rounds come last (core/asked.js).
    const group = `stage:${skill}`;
    const { same, ...task } = freshCookies(entry, step, level, seen, random, askedKeys(learner, group), (k) =>
      noteAsked(learner, group, hashKey(k)),
    );
    return { step, ...task, item, level };
  });
  // The number cards go up to 6, or to the most cookies of the visit (src/stages/src/practice/cookie-stage.js).
  const cards = Math.max(6, ...tasks.map((t) => t.cookies));
  return tasks.map((t) => ({ ...t, guess: TWO_WAY.has(t.step) ? 1 / 2 : t.step === 'match' ? 0 : 1 / cards }));
}

/**
 * One answer on the stage as a result for the learner model, the way a sheet reports it
 * (app.recordSheet). The stage has one try per question and no help ladder: an answer that fits is
 * clean; one that does not is not solved, because the stage then shows the right answer itself.
 */
// `hinted`: the first answer did not fit, a hint followed (at the gate) and the second
// answer is this one. Right after the hint the question is solved with help: one mistake, help level 1 (HINT).
// `ms` runs from the start of the question; `answerMs` (where the stage gives it) from the moment the child could
// first answer, which is the answer time the learner model keeps (as a sheet's `firstMs`).
export function stageResult(skill, { fits, hinted = false, task, ms, answerMs = null }) {
  return {
    skill,
    taskType: `station.${MAP[skill]?.stage}.${task.step}`,
    difficulty: task.item.difficulty,
    solved: Boolean(fits),
    mistakes: fits && !hinted ? 0 : 1,
    maxHelp: hinted ? 1 : 0,
    eased: Boolean(task.item.eased),
    review: Boolean(task.item.review),
    obstacle: 'station',
    guess: task.guess,
    seconds: Math.round(ms / 1000),
    ms: answerMs ?? ms,
  };
}

/** The view a stage answer counts for: the world plays the answer out, so the child applies the idea. */
export const STAGE_VIEW = 'apply';
