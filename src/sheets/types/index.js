/**
 * The task types of the practice sheets, one per skill. The stages play most skills
 * (docs/stages.md); the sheets are left only for the skills no stage plays: sorting, the magic machine, numerals with
 * sets, matching sets, doubling, the pattern mistake and splitting. Each type: { skill, maxLevel, game, sheet(params, rng), scene(sheet), card(sheet, i) }.
 * `game` is the game's own task type of the skill (its generator makes the task, its checker
 * finds the right card); only the sheet's picture and cards are the practice app's own.
 */
import * as sort from './sort.js';
import * as transform from './transform.js';
import * as numeralSet from './numeral-set.js';
import * as matchSets from './match-sets.js';
import * as double from './double.js';
import * as patternError from './pattern-error.js';
import * as split from './split.js';

export const TYPES = Object.fromEntries(
  [sort, transform, numeralSet, matchSets, double, patternError, split].map((t) => [t.skill, t]),
);
