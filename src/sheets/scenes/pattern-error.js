/**
 * Fehler im Muster (block 25) as everyday scenes, on the game's loom task (src/tasks/pattern-error):
 * a string of beads with one wrong bead; the first beads show how the pattern goes.
 * - say: find the wrong bead, then the right colour for it (two steps, as in the game).
 * - check: one bead has an arrow: "Is that right? The bead with the arrow is the wrong one."
 */
import * as type from '../types/pattern-error.js';
import { css } from '../../core/colors.js';
import { svg } from '../draw.js';
import { pointer } from '../art.js';
import { thumbs } from './kit.js';

const game = type.game;

export const say = {
  id: 'pattern-error.beads',
  skill: 'pattern-error',
  view: 'say',
  game,
  sheet(params, rng) {
    const s = type.sheet(params, rng);
    const [find, mend] = s.steps;
    const f = { ...find, prompt: 'uebung.scene.patternError.find' };
    const m = { ...mend, prompt: 'uebung.scene.patternError.mend' };
    return { ...s, ...f, steps: [f, m] };
  },
  // Beads, as the question says ("one bead on the string is wrong"), not the cards of the plain sheet.
  scene: (step) => type.scene(step, { bead: true }),
  card: (step, i) => type.card(step, i, { bead: true }),
};

export const check = {
  id: 'pattern-error.beads-claim',
  skill: 'pattern-error',
  view: 'check',
  game,
  sheet(params, rng) {
    const period = params.unit.length;
    const truth = rng.next() < 0.5;
    const others = params.cards.map((_, i) => i).filter((i) => i >= period && i !== params.wrong);
    const at = truth || !others.length ? params.wrong : rng.pick(others);
    return {
      prompt: 'uebung.scene.patternError.check',
      hint: 'uebung.patternError.findHint',
      row: params.cards,
      period,
      at,
      ...thumbs(at === params.wrong),
    };
  },
  scene: (step) => {
    const D = 36;
    const n = step.row.length;
    const beads = step.row
      .map(
        (c, i) =>
          `<circle cx="${i * D + D / 2}" cy="0" r="${D * 0.4}" fill="${css(c)}" stroke="#12343b" stroke-width="2.5"/>`,
      )
      .join('');
    const rule = `<rect x="2" y="${-D * 0.55}" width="${step.period * D - 4}" height="${D * 1.1}" rx="${D * 0.5}" fill="#fff8e1" stroke="#f9a825" stroke-width="3"/>`;
    return svg(
      `-6 -60 ${n * D + 12} 90`,
      `${rule}<path d="M0 0 H${n * D}" stroke="#8d6e63" stroke-width="3"/>${beads}${pointer(step.at * D + D / 2, -18, 1)}`,
    );
  },
};

export const scenes = [say, check];
