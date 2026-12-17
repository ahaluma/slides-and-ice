/**
 * The change automat, without pictures: a display that wants an amount, a slot, a glass tray
 * that is a ten-frame (two rows of five), a button, and the door. On the shelf lie five-rods
 * (worth five) and single balls. The child puts pieces in and presses the button.
 *
 * In the tray the rods always fill whole rows from the top, the singles fill the cells after them,
 * so the tray shows the amount as "full rows and some more". A piece that would not fit (more than
 * ten) bounces back; that is no mistake. A piece in the tray can be tapped to take it out again.
 *
 * - Button, right amount: the door opens.
 * - Button, not right: the cells the display wants light up; what is too many wobbles, what is
 *   missing blinks, and every piece goes back to the shelf. It counts as a mistake, and the pieces
 *   rest for a moment (`REST_MS`).
 *
 * state: { target, pieces: [{ id, kind: 'rod' | 'one', value }], inside: [ids], mistakes, open }
 */
export const REST_MS = 1500;
export const FRAME = 10;

export function createChange({ target, rods, ones }) {
  const pieces = [
    ...Array.from({ length: rods }, (_, i) => ({ id: `r${i}`, kind: 'rod', value: 5 })),
    ...Array.from({ length: ones }, (_, i) => ({ id: `o${i}`, kind: 'one', value: 1 })),
  ];
  return { target, pieces, inside: [], mistakes: 0, open: false };
}

const piece = (change, id) => change.pieces.find((p) => p.id === id);

/** How many balls are in the tray. */
export function amount(change) {
  return change.inside.reduce((sum, id) => sum + piece(change, id).value, 0);
}

/** A piece is put in. Returns { result: 'in' } or { result: 'full' } (it does not fit, no mistake). */
export function putIn(change, id) {
  const p = piece(change, id);
  if (!p || change.open || change.inside.includes(id)) return null;
  if (amount(change) + p.value > FRAME) return { result: 'full' };
  change.inside.push(id);
  return { result: 'in' };
}

/** A piece in the tray is taken out again (no mistake). */
export function takeOut(change, id) {
  const i = change.inside.indexOf(id);
  if (i < 0 || change.open) return false;
  change.inside.splice(i, 1);
  return true;
}

/** Where each piece in the tray sits: { [id]: { row, cell } } for rods (cell 0) and singles. */
export function trayPlaces(change) {
  const rods = change.inside.filter((id) => piece(change, id).kind === 'rod');
  const ones = change.inside.filter((id) => piece(change, id).kind === 'one');
  const out = {};
  rods.forEach((id, r) => (out[id] = { row: r, cell: 0 }));
  ones.forEach((id, k) => {
    const n = rods.length * 5 + k;
    out[id] = { row: Math.floor(n / 5), cell: n % 5 };
  });
  return out;
}

/** The button. Right: { open: true }. Not right: { open: false, amount, missing, extra }, and the tray is emptied. */
export function press(change) {
  if (change.open) return { open: true };
  const n = amount(change);
  if (n === change.target) {
    change.open = true;
    return { open: true, amount: n };
  }
  change.mistakes += 1;
  change.inside = [];
  return { open: false, amount: n, missing: Math.max(0, change.target - n), extra: Math.max(0, n - change.target) };
}

/** The pieces for an amount, rods first: what the help puts in (Piko's guess or the rescue). */
export function piecesFor(change, n) {
  const rods = change.pieces.filter((p) => p.kind === 'rod');
  const ones = change.pieces.filter((p) => p.kind === 'one');
  const useRods = Math.min(rods.length, Math.floor(n / 5));
  const rest = n - useRods * 5;
  if (rest > ones.length) return null;
  return [...rods.slice(0, useRods), ...ones.slice(0, rest)].map((p) => p.id);
}
