import { guessChoice } from '../../core/piko.js';

/**
 * The balance automat, without pictures: a balance on top of the machine. Balls lie in one pan
 * and stay there; weights with a digit hang on a shelf. The child puts weights into the other pan; each is weighed as it goes in (obstacles.json: checks "piece"), and the balance shows the
 * result with its body, never with a word.
 *
 * - As heavy as the balls: the balance lies level and the door opens.
 * - Lighter, and the pan has room for one more (levels 2 and 3): the left side stays down. That is no
 *   mistake, the child is still at it.
 * - Heavier, or lighter with the pan full: the balance tips, the weight slides back to the shelf.
 *   It counts as a mistake, and the weights rest for a moment (`REST_MS`), so trying every
 *   weight does not win.
 * The child may take a weight out of the pan again; that is no mistake.
 *
 * state: { target, weights, slots, pan: [ids], mistakes, open }
 * The task type (src/tasks/weigh) makes the params.
 */
export const REST_MS = 1200;

export function createScale({ target, weights, slots }) {
  return { target, weights: weights.map((w) => ({ ...w })), slots, pan: [], mistakes: 0, open: false };
}

const weightOf = (s, id) => s.weights.find((w) => w.id === id);
/** How heavy the weights in the pan are. */
export const load = (s, ids = s.pan) => ids.reduce((sum, id) => sum + (weightOf(s, id)?.n ?? 0), 0);
/** Positive: the weights are heavier and down. Negative: the balls are. 0: level. */
export const tilt = (s) => load(s) - s.target;
/** The weights still on the shelf. */
export const onShelf = (s) => s.weights.filter((w) => !s.pan.includes(w.id)).map((w) => w.id);

/**
 * A weight goes into the pan. Returns { result, diff }:
 *   'level'  as heavy as the balls: the door opens
 *   'more'   lighter, and the pan takes another weight: it stays, no mistake
 *   'wrong'  too heavy, or too light with the pan full: it goes back to the shelf (a mistake
 *            when `byChild`); `diff` is how the balance stood with it inside
 *   'none'   nothing happens (the door is open, the weight is in the pan already, the pan is full)
 */
export function putIn(s, id, { byChild = true } = {}) {
  if (s.open || !weightOf(s, id) || s.pan.includes(id) || s.pan.length >= s.slots)
    return { result: 'none', diff: tilt(s) };
  s.pan.push(id);
  const diff = tilt(s);
  if (diff === 0) {
    s.open = true;
    return { result: 'level', diff };
  }
  if (diff < 0 && s.pan.length < s.slots) return { result: 'more', diff };
  s.pan.pop();
  if (byChild) s.mistakes += 1;
  return { result: 'wrong', diff };
}

/** A weight is taken out of the pan, back onto the shelf. No mistake. */
export function takeOut(s, id) {
  if (s.open || !s.pan.includes(id)) return false;
  s.pan.splice(s.pan.indexOf(id), 1);
  return true;
}

/**
 * The next right step: { put: id } a weight from the shelf that leads to level, or { out: id }
 * when the weight in the pan has no partner left on the shelf. null when the door is open.
 */
export function nextStep(s) {
  if (s.open) return null;
  const way = completion(s);
  if (way) return { put: way[0] };
  return s.pan.length ? { out: s.pan[s.pan.length - 1] } : null;
}

/**
 * The fewest weights from the shelf that, with those in the pan, are as heavy as the balls and fit
 * into the pan; the heaviest first. null when there is none.
 */
export function completion(s) {
  const shelf = onShelf(s).sort((a, b) => weightOf(s, b).n - weightOf(s, a).n);
  const room = s.slots - s.pan.length;
  const need = s.target - load(s);
  for (let size = 1; size <= room; size++) {
    const pick = (from, left, k) => {
      if (k === 0) return left === 0 ? [] : null;
      for (let i = from; i < shelf.length; i++) {
        const n = weightOf(s, shelf[i]).n;
        if (n > left) continue;
        const rest = pick(i + 1, left - n, k - 1);
        if (rest) return [shelf[i], ...rest];
      }
      return null;
    };
    const way = pick(0, need, size);
    if (way) return way;
  }
  return null;
}

/** Help level 2: Piko puts a weight in himself; it is the right one only about half the time. */
export function pikoPicks(s, random = Math.random) {
  const step = nextStep(s);
  if (!step) return null;
  if (step.out !== undefined) return step;
  return { put: guessChoice(step.put, onShelf(s), { random }) };
}

/**
 * Help level 3, only when there is no other way: every step but the last is done by itself, and
 * the last weight blinks. Returns { steps: [{ put } | { out }], last: id }.
 */
export function rescuePlan(s) {
  const copy = { ...s, weights: s.weights, pan: [...s.pan] };
  const steps = [];
  for (let i = 0; i < 6; i++) {
    const step = nextStep(copy);
    if (!step) break;
    if (step.out !== undefined) {
      copy.pan.splice(copy.pan.indexOf(step.out), 1);
      steps.push(step);
      continue;
    }
    if (load(copy, [...copy.pan, step.put]) === copy.target) return { steps, last: step.put };
    copy.pan.push(step.put);
    steps.push(step);
  }
  return { steps, last: null };
}
