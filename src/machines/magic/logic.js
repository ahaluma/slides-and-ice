import config from '../../data/tasks/magic.json';
import { guessChoice } from '../../core/piko.js';
import { nextSlot } from '../../obstacles/slots.js';

/**
 * The magic machine, without pictures. It stands beside an obstacle whose pieces have features
 * (colour, form, size) and changes exactly the features its rules name: a piece dropped into its
 * funnel comes out with that feature changed, the rest stays the same. A rule is
 * `{ feature: 'color', to: 0x1f3a9e }` (the feature becomes that value), `{ feature: 'n', add: -1,
 * min: 1 }` (a number grows or shrinks, never below `min` or above `max`) or `{ feature: 'n',
 * partner: 5 }` (a number becomes its partner); two rules are two machines one behind the other.
 *
 * Kinds (magic.json, `kinds`): `magic` changes colour and form (the stone bridge, levels 1 to 3);
 * `minus` takes one away from a number (the lift and the stairs); `plus` adds one
 * (the plank bridge with numbers). Both have one level.
 *
 * The machine is no task of its own and no obstacle: it is a tool that an obstacle can take on
 * (obstacles.json, `machine`). The obstacle lacks one or two of its pieces; instead raw pieces lie
 * there that the machine turns into the missing ones (the task type's `withMachine`).
 *
 * - Feeding is never a mistake: the child may try the machine as often as it likes.
 * - The piece that came out last waits at the machine's mouth. A changed piece that goes back to
 *   the board for any reason (it did not fit into a place, it was let go anywhere else, or another
 *   piece went in) goes back as it was before. So no piece is ever lost, the child can always undo
 *   the machine without a mistake, and the bridge can always be finished.
 *
 * state: { rules, pieces (the obstacle's piece objects, changed in place), orig, out, runs }
 */
export const MAGIC = config;

/** The machine level for a child's level of `transform`, within the levels there are. */
export function magicLevel(level) {
  return Math.max(1, Math.min(level, Object.keys(config.levels).length));
}

/** The levels of a kind of machine, as numbers: [1, 2, 3] for `magic`, [1] for `minus` and `plus`. */
export const machineLevels = (kind) => Array.from({ length: config.kinds[kind]?.levels ?? 0 }, (_, i) => i + 1);

/** Is there such a kind of machine? (Every child may meet each kind; the age plays no part.) */
export const machineOpen = (kind) => !!config.kinds[kind];

/** The rule of a counting machine of `kind` (minus, plus), without the feature it changes. */
export const kindRule = (kind) => config.kinds[kind]?.rule ?? null;

/** What one rule makes of the value `v`. */
export function change(r, v) {
  if (r.add != null) return Math.min(r.max ?? Infinity, Math.max(r.min ?? -Infinity, v + r.add));
  if (r.partner != null) return r.partner - v;
  return r.to;
}

/** What comes out when `piece` goes through the machines of `rules`, one after another. */
export function transform(piece, rules) {
  let p = { ...piece };
  for (const r of rules) {
    p = { ...p, [r.feature]: change(r, p[r.feature]) };
    if (r.feature === 'shape' && r.to === 'circle') p.angle = 0;
  }
  return p;
}

/** `pieces` are the obstacle's own piece objects; the machine changes them in place, so the obstacle's check sees them as they are now. */
export function createMagic({ rules, pieces }) {
  return { rules, pieces, orig: Object.fromEntries(pieces.map((p) => [p.id, { ...p }])), out: null, runs: 0 };
}

const pieceOf = (m, id) => m.pieces.find((p) => p.id === id);

/**
 * A piece goes in. Returns { id, piece, back, again } (back: the piece that waited at the mouth
 * and went back unchanged, or null; again: the piece had been through the machine already and
 * comes out as it went in), or null.
 *
 * A piece is changed once only: what comes out is always made from the piece as it was before the
 * machine. So a minus-1 machine never makes a 3 out of a 6, which would take the piece another
 * place needs, and the obstacle can always be finished.
 */
export function feed(m, id) {
  const p = pieceOf(m, id);
  if (!p) return null;
  const back = m.out !== null && m.out !== id ? m.out : null;
  if (back !== null) revert(m, back);
  const again = isChanged(m, id);
  Object.assign(p, transform(m.orig[id], m.rules));
  m.out = id;
  m.runs += 1;
  return { id, piece: p, back, again };
}

/** A piece goes back to the board as it was before the machine. */
export function revert(m, id) {
  const p = pieceOf(m, id);
  if (p) Object.assign(p, m.orig[id]);
  if (m.out === id) m.out = null;
}

/** The waiting piece was put into a place: the mouth is free again. */
export function taken(m, id) {
  if (m.out === id) m.out = null;
}

export const isChanged = (m, id) => {
  const p = pieceOf(m, id);
  return !!p && Object.keys(m.orig[id]).some((k) => p[k] !== m.orig[id][k]);
};

/** Would piece `id` fit place `slot` of the bridge model `b` after going through the machine (as it is now, or `fromStart`: as it was before the machine)? */
export function fitsAfter(b, m, slot, id, fromStart = false) {
  const p = pieceOf(m, id);
  if (!p) return false;
  const keep = { ...p };
  Object.assign(p, transform(fromStart ? m.orig[id] : p, m.rules));
  const fits = b.check(b.params, slot, id);
  Object.assign(p, keep);
  return fits;
}

/** Would piece `id` fit place `slot` as it was before the machine? */
export function fitsBefore(b, m, slot, id) {
  const p = pieceOf(m, id);
  if (!p) return false;
  const keep = { ...p };
  Object.assign(p, m.orig[id]);
  const fits = b.check(b.params, slot, id);
  Object.assign(p, keep);
  return fits;
}

/**
 * The right piece for the next place, and how it gets there: one that fits as it is; else a
 * changed one that fitted as it was (`back`: it goes back to the board first, as it was); else
 * one that fits after the machine (`via`); else a changed one that fits when it goes through the
 * machine once from what it was (`back` and `via`: a machine that counts, like minus 1, changes a
 * piece again each time it goes through). Every place has such a piece, whatever the child did
 * before (see `withMachine`, test/magic.test.js and test/minus.test.js), so help and the rescue
 * always get on.
 */
export function rightPiece(b, m, slot = nextSlot(b)) {
  if (slot === null) return null;
  const direct = b.free.find((id) => b.check(b.params, slot, id));
  if (direct !== undefined) return { slot, id: direct, via: false, back: false };
  const back = b.free.find((id) => isChanged(m, id) && fitsBefore(b, m, slot, id));
  if (back !== undefined) return { slot, id: back, via: false, back: true };
  const via = b.free.find((id) => fitsAfter(b, m, slot, id));
  if (via !== undefined) return { slot, id: via, via: true, back: false };
  const again = b.free.find((id) => isChanged(m, id) && fitsAfter(b, m, slot, id, true));
  return again !== undefined ? { slot, id: again, via: true, back: true } : null;
}

/** How piece `id` gets to fit `slot`: as it is, back as it was, through the machine, or back and then through it (`{ via, back }`; neither when it does not fit at all). */
export function wayOf(b, m, slot, id) {
  if (b.check(b.params, slot, id)) return { via: false, back: false };
  if (isChanged(m, id) && fitsBefore(b, m, slot, id)) return { via: false, back: true };
  if (fitsAfter(b, m, slot, id)) return { via: true, back: false };
  if (isChanged(m, id) && fitsAfter(b, m, slot, id, true)) return { via: true, back: true };
  return { via: false, back: false };
}

/** Piko's try: the right piece about every second time, otherwise another free one. A piece the machine makes fit goes through the machine. */
export function pikoPicksMagic(b, m, random = Math.random) {
  const right = rightPiece(b, m);
  if (!right) return null;
  const id = guessChoice(right.id, b.free, { random });
  return { slot: right.slot, id, ...wayOf(b, m, right.slot, id) };
}
