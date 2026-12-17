import { HELP } from './help.js';

/**
 * Which controls a child already masters, per obstacle kind (the automatic door, the plank
 * bridge, the seesaw bridge, ...). Each kind has its own way of playing: drag balls into the
 * slot and press the button, drag a plank into the gap, drag apples into the basket.
 *
 * While a child learns a control, the close-up shows how it works: the parts light up one after
 * another and an arrow stays where the next thing goes. Once the child has solved that kind
 * MASTERED times (today once) with its own hands, the lights and the arrow stay away: waiting for them
 * every time only bores the child. Instead a help button shows them once on a tap. Piko's help
 * after a pause or a mistake still comes, and with it the arrow.
 *
 * "With its own hands": solved, and Piko did no more than show the steps with his hand
 * (help level HINT). When Piko filled in or the right answer came by itself, it does not count.
 *
 * state: { [kind]: number of plays solved with the child's own hands }
 */
export const MASTERED = 1;

export function createControls() {
  return {};
}

/** A close-up is over. `result` is the round's result: { solved, maxHelp }. Returns the new count. */
export function recordControl(controls, kind, result) {
  if (!kind || !result?.solved || (result.maxHelp ?? 0) > HELP.HINT) return controls[kind] ?? 0;
  controls[kind] = (controls[kind] ?? 0) + 1;
  return controls[kind];
}

/** Does the close-up of this kind still show how its controls work? */
export function needsGuide(controls, kind) {
  return (controls?.[kind] ?? 0) < MASTERED;
}
