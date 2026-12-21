/**
 * The everyday scenes of the practice app: the same task of the game (its generator and checker),
 * shown as a small scene from a child's day and asked from one view (Sicht):
 * - say (sagen): the child says what it sees, by picking a card;
 * - apply (anwenden): the child does it, by laying things (`lay`);
 * - check (prüfen): the question states a claim, the child answers with thumbs up or down;
 * - predict (vorhersagen): the child says what will happen, then the picture plays it.
 * A block only gets the views that fit it naturally. A block without scenes keeps its sheet
 * (types/*.js) as its one view, `say`.
 *
 * A scene: { id, skill, view, game, fits?(params), sheet(params, rng, args), scene(step), card?(step, i), play? }.
 * Its sheet is a step as main.js shows it; `thumbs: true` asks yes (0) or no (1); `lay` lays things.
 */
import { TYPES } from '../types/index.js';
import * as sort from './sort.js';
import * as numeralSet from './numeral-set.js';
import * as matchSets from './match-sets.js';
import * as double from './double.js';
import * as patternError from './pattern-error.js';
import * as split from './split.js';

export const VIEWS = ['say', 'apply', 'check', 'predict'];

const SCENES = Object.fromEntries(
  [sort, numeralSet, matchSets, double, patternError, split].map((m) => [m.scenes[0].skill, m.scenes]),
);

/** The scenes of a block: its everyday scenes, or its sheet as the one view `say`. */
export function scenesOf(skill) {
  if (SCENES[skill]) return SCENES[skill];
  const type = TYPES[skill];
  return type ? [{ ...type, id: skill, view: 'say' }] : [];
}

/** The views a block has, in the order of VIEWS. */
export const viewsOf = (skill) => VIEWS.filter((v) => scenesOf(skill).some((s) => s.view === v));
