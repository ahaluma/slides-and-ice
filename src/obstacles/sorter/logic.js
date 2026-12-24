import { guessChoice } from '../../core/piko.js';

/**
 * The sorting automat, without pictures: three slots, each marked with what it takes, a glass
 * compartment under each that wants a number of pieces, and a tray of mixed pieces beside it. The
 * child drops pieces into the slots one by one; each is looked at as it goes in.
 *
 * - Into the slot that takes it, and the compartment has room: it stays. When every compartment
 *   is full, the door opens.
 * - Into a slot that does not take it: it jumps back onto the tray. It counts as a mistake, and
 *   the pieces rest for a moment (`REST_MS`), so trying every slot does not win.
 * - Into a full compartment of the right kind: it jumps back, but that is no mistake. (The task lays
 *   out only as many pieces as fit, so this is only a safeguard.)
 *
 * state: { feature, values, per, pieces, inside: [[ids], [ids], [ids]], mistakes, open }
 * The task type (src/tasks/sort) makes the params.
 */
export const REST_MS = 1200;

export function createSorter({ feature, values, per, pieces }) {
  return {
    feature,
    values: values.slice(),
    per,
    pieces: pieces.map((p) => ({ ...p })),
    inside: values.map(() => []),
    mistakes: 0,
    open: false,
  };
}

const pieceOf = (s, id) => s.pieces.find((p) => p.id === id);
const isInside = (s, id) => s.inside.some((ids) => ids.includes(id));

/** The compartment that takes a piece (by its feature), or -1. */
export function homeOf(s, id) {
  const p = pieceOf(s, id);
  return p ? s.values.indexOf(p[s.feature]) : -1;
}

/**
 * A piece goes into the slot at `index`. Returns { result: 'in' | 'wrong' | 'full', open }.
 */
export function putIn(s, id, index) {
  if (s.open || isInside(s, id) || !pieceOf(s, id) || index < 0 || index >= s.values.length)
    return { result: 'none', open: s.open };
  if (homeOf(s, id) !== index) {
    s.mistakes += 1;
    return { result: 'wrong', open: false };
  }
  if (s.inside[index].length >= s.per) return { result: 'full', open: false };
  s.inside[index].push(id);
  s.open = s.inside.every((ids) => ids.length >= s.per);
  return { result: 'in', open: s.open };
}

/** The pieces on the tray that still have a place. */
export function stillWanted(s) {
  return s.pieces.filter((p) => !isInside(s, p.id) && s.inside[homeOf(s, p.id)].length < s.per).map((p) => p.id);
}

/** Help level 1: a piece and the slot that takes it (Piko's hand knows where). */
export function showOne(s) {
  const id = stillWanted(s)[0];
  return id === undefined ? null : { id, index: homeOf(s, id) };
}

/** Help level 2: Piko puts one piece in himself; he picks the right slot only about half the time. */
export function pikoPicks(s, random = Math.random) {
  const one = showOne(s);
  if (!one) return null;
  return {
    id: one.id,
    index: guessChoice(
      one.index,
      s.values.map((v, i) => i),
      { random },
    ),
  };
}

/** Help level 3, only when there is no other way: all wanted pieces but the last go in by themselves. Returns [{ id, index }]. */
export function rescuePieces(s) {
  const left = stillWanted(s);
  const need = s.inside.reduce((sum, ids) => sum + (s.per - ids.length), 0);
  const plan = [];
  const room = s.inside.map((ids) => s.per - ids.length);
  for (const id of left) {
    const i = homeOf(s, id);
    if (room[i] > 0 && plan.length < need - 1) {
      plan.push({ id, index: i });
      room[i] -= 1;
    }
  }
  return plan;
}
