import { compare } from '../door/logic.js';

/**
 * The flash window, without pictures: a machine whose window shows some balls for a moment and
 * then closes its flap, three cups beside it, and the door. The child puts in the cup that has
 * as many as the window showed. The eye on the machine opens the window again, as often as the
 * child wants: looking again is no mistake.
 *
 * - Right: the door opens.
 * - Not right: the window opens, the balls and the cup's dots pair up one by one, so what is
 *   missing or left over shows, and the cup goes back. It counts as a mistake, and the cups
 *   rest for a moment (`REST_MS`), so tapping one cup after another does not win.
 *
 * state: { target, amounts, answer, mistakes, looks, open }
 * The task type (src/tasks/subitize) makes the params.
 */
export const REST_MS = 1500;

export function createFlash({ target, cups, answer }) {
  return { target, amounts: cups.amounts.slice(), answer, mistakes: 0, looks: 0, open: false };
}

/** The eye: the window opens once more. */
export function lookAgain(flash) {
  if (flash.open) return false;
  flash.looks += 1;
  return true;
}

/**
 * A cup is put in. Returns { open: true } or { open: false, amount, matched, missing, extra }:
 * ball for ball against the cup's dots.
 */
export function choose(flash, index) {
  if (flash.open) return { open: true };
  const amount = flash.amounts[index];
  if (amount === undefined) return null;
  if (amount === flash.target) {
    flash.open = true;
    return { open: true, amount };
  }
  flash.mistakes += 1;
  return { open: false, amount, ...compare(flash.target, amount) };
}

/** Help level 3, only when there is no other way: the right cup. */
export function rescueCup(flash) {
  return flash.answer;
}
