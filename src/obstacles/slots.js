import { guessChoice } from '../core/piko.js';

/**
 * A bridge with empty places in its deck, without pictures: the stone bridge (holes), the
 * building-plan bridge (fields), the stairs (steps). Pieces wait above the bridge, each can be
 * used once. A piece is checked the moment it is put into a place (obstacles.json: checks
 * "piece"): one that fits stays there, any other goes back and is a mistake. When no place is
 * left open, the bridge holds and the way is open.
 *
 * What fits is the task type's own `check(params, place, pieceId)`.
 */
export function createSlots(params, { count, pieces, check }) {
  return { params, check, open: Array.from({ length: count }, (_, i) => i), free: [...pieces], mistakes: 0 };
}

/** The place that comes next, from the near bank on; null when the bridge is whole. */
export const nextSlot = (b) => b.open[0] ?? null;
export const whole = (b) => b.open.length === 0;

/**
 * The child puts piece `id` into place `slot`. Returns { fits, whole }, or null when there is no
 * such open place or free piece (nothing happens then, and it is no mistake).
 */
export function place(b, slot, id) {
  if (!b.open.includes(slot) || !b.free.includes(id)) return null;
  if (!b.check(b.params, slot, id)) {
    b.mistakes += 1;
    return { fits: false, whole: false };
  }
  b.open.splice(b.open.indexOf(slot), 1);
  b.free.splice(b.free.indexOf(id), 1);
  return { fits: true, whole: whole(b) };
}

/** A helper puts a piece in: like `place`, but a piece that does not fit is not the child's mistake. */
export function helperPlaces(b, slot, id) {
  const mistakes = b.mistakes;
  const result = place(b, slot, id);
  b.mistakes = mistakes;
  return result;
}

/** The free piece that fits `slot`, or null. */
export const fitting = (b, slot) => b.free.find((id) => b.check(b.params, slot, id)) ?? null;

/** Piko's try for the next place: the piece that fits about every second time, otherwise another free one. */
export function pikoPicks(b, random = Math.random) {
  const slot = nextSlot(b);
  if (slot === null) return null;
  return { slot, id: guessChoice(fitting(b, slot), b.free, { random }) };
}

/** The rescue for the next place: the piece that fits. */
export function rescuePick(b) {
  const slot = nextSlot(b);
  return slot === null ? null : { slot, id: fitting(b, slot) };
}
