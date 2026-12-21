/**
 * Every task can be solved, by design (docs/ux-guide.md, rule 31).
 *
 * The generator builds a task from a solution. Before the child sees the task, that solution (the
 * witness) is played on the obstacle's own model, the same code that judges the child: it must
 * open the way with no mistake. Only then is the task shown. If it does not, the generator tries
 * again; the tests make sure that never happens.
 *
 * The model judges an answer by the task's rule (does the plank fit the gap, is the pattern whole,
 * do both sides weigh the same), never by comparing with the one answer the generator had in mind.
 * So every right answer counts, however many there are.
 *
 * Pure logic, no Phaser: `solves(kind, type, params)` says whether the witness opens the obstacle.
 */
import { createDoor, throwIn, press } from '../obstacles/door/logic.js';
import { createBalls, turn, whole, rescueChooses } from '../obstacles/balls/logic.js';
import { createFlash, choose } from '../obstacles/flash/logic.js';
import { createFunnels, dropIn, press as pressFunnels, rightSplit } from '../obstacles/funnels/logic.js';
import { createSorter, putIn, homeOf } from '../obstacles/sorter/logic.js';
import { createLockers, tapDoor } from '../obstacles/lockers/logic.js';
import { createChange, putIn as putInChange, press as pressChange, piecesFor } from '../obstacles/change/logic.js';
import { createScale, putIn as weighIn, nextStep } from '../obstacles/scale/logic.js';
import { createKnock, strike, press as pressKnock } from '../obstacles/knock/logic.js';
import { createPlugs, plugIn } from '../obstacles/plugs/logic.js';
import { createTrain, load } from '../obstacles/train/logic.js';
import { createSlots, place } from '../obstacles/slots.js';
import { createEggs, choose as chooseBasket } from '../obstacles/eggs/logic.js';
import { createJars, pour } from '../obstacles/jars/logic.js';
import { createSlope, putIn as putInSlope, pull, rungOf, judge } from '../obstacles/slope/logic.js';
import { createMagic, feed as feedMachine, revert, taken, rightPiece, transform } from '../machines/magic/logic.js';
import { taskKey, freshness } from './asked.js';

/**
 * Gives every place one piece that fits it, each piece used once (a search, so a piece that fits
 * two places never blocks another). Returns the piece ids in the order of the places, or null.
 */
export function matchAll(count, ids, fits) {
  const used = new Set();
  const out = [];
  const go = (k) => {
    if (k === count) return true;
    for (const id of ids)
      if (!used.has(id) && fits(k, id)) {
        used.add(id);
        out.push(id);
        if (go(k + 1)) return true;
        used.delete(id);
        out.pop();
      }
    return false;
  };
  return go(0) ? out : null;
}

/**
 * A bridge with places: the witness lays a fitting piece into every place, on the shared slots
 * model. With a machine (magic, minus 1, plus 1) the obstacle and its machine are one task: the
 * witness takes each piece the way help takes it (`rightPiece`: as it is, or through the machine),
 * and the check judges the piece as it is when it goes in, machine or not.
 * `objects`: the piece objects the machine changes in place; `at`: the stairs judge a piece by the
 * step it fills (`gaps[k]`), as StairsScene does.
 */
const slots =
  (count, objects, at = (p, k) => k) =>
  (type, p) => {
    const n = count(p);
    const pieces = objects(p).map((x) => x.id);
    const check = (params, k, id) => type.check(params, at(params, k), id);
    if (p.machine) {
      const b = createSlots(p, { count: n, pieces, check });
      const m = createMagic({ rules: p.machine.rules, pieces: objects(p) });
      for (let i = 0; i < 3 * n && b.open.length; i++) {
        const r = rightPiece(b, m);
        if (!r) return false;
        if (r.back) revert(m, r.id);
        if (r.via) feedMachine(m, r.id);
        if (!place(b, r.slot, r.id)?.fits) return false;
        taken(m, r.id);
      }
      return b.open.length === 0 && b.mistakes === 0;
    }
    const plan = matchAll(n, pieces, (k, id) => check(p, k, id));
    if (!plan) return false;
    const b = createSlots(p, { count: n, pieces, check });
    return plan.every((id, k) => place(b, k, id)?.fits) && b.mistakes === 0 && b.open.length === 0;
  };

/** For each obstacle: play the task's solution on the model; true when the way opens with no mistake. */
const WITNESS = {
  door: (type, p) => {
    const door = createDoor(p);
    for (let i = 0; i < p.target - p.already; i++) if (!throwIn(door)) return false;
    return press(door).open && door.mistakes === 0;
  },
  flash: (type, p) => {
    const f = createFlash(p);
    const i = p.cups.amounts.findIndex((_, k) => type.check(p, k));
    return i >= 0 && choose(f, i).open && f.mistakes === 0;
  },
  funnels: (type, p) => {
    const f = createFunnels(p);
    const n = rightSplit(f);
    for (const side of ['left', 'right']) for (let i = 0; i < n[side]; i++) dropIn(f, side);
    return pressFunnels(f).open && f.mistakes === 0;
  },
  sorter: (type, p) => {
    const s = createSorter(p);
    let open = false;
    for (const piece of p.pieces) open = putIn(s, piece.id, homeOf(s, piece.id)).open || open;
    return open && s.mistakes === 0;
  },
  scale: (type, p) => {
    const s = createScale(p);
    for (let i = 0; i < p.slots + 1 && !s.open; i++) {
      const step = nextStep(s);
      if (!step?.put && step?.put !== 0) return false;
      weighIn(s, step.put);
    }
    return (
      s.open &&
      s.mistakes === 0 &&
      type.level(
        p,
        s.pan.map((id) => p.weights[id].n),
      )
    );
  },
  lockers: (type, p) => {
    const l = createLockers(p);
    const i = p.numbers.findIndex((_, k) => type.check(p, k));
    return i >= 0 && tapDoor(l, i).open && l.mistakes === 0;
  },
  change: (type, p) => {
    const c = createChange(p);
    for (const id of piecesFor(c, p.target)) putInChange(c, id);
    return pressChange(c).open && c.mistakes === 0;
  },
  // The question gate asks the stations' own questions: each has a right answer by itself.
  gate: (type, p) => p.questions >= 1,
  knock: (type, p) => {
    const k = createKnock(p);
    for (let i = 0; i < p.target; i++) strike(k);
    return pressKnock(k).open && k.mistakes === 0;
  },
  plugs: (type, p) => {
    const plan = matchAll(
      p.left.length,
      p.right.map((_, j) => j),
      (i, j) => type.check(p, i, j),
    );
    if (!plan) return false;
    const g = createPlugs(p);
    return p.left.map((_, i) => plugIn(g, i, plan[i])).at(-1).open && g.mistakes === 0;
  },
  train: (type, p) => {
    const i = Array.from({ length: p.wagons }, (_, k) => k).find((k) => type.check(p, k));
    return i !== undefined && load(createTrain(p), i).open;
  },
  eggs: (type, p) => {
    const i = p.baskets.findIndex((_, k) => type.check(p, k));
    return i >= 0 && chooseBasket(createEggs(p), i).full;
  },
  jars: (type, p) => {
    const plan = matchAll(
      p.jars.length,
      p.bowls.map((_, i) => i),
      (j, i) => type.check(p, i, j),
    );
    if (!plan) return false;
    const g = createJars(p);
    return plan.map((bowl, jar) => pour(g, bowl, jar)).every((r) => r?.fits) && g.open && g.mistakes === 0;
  },
  lift: slots(
    (p) => p.gaps.length,
    (p) => p.pieces,
  ),
  planks: (type, p) => {
    // A plank that fits stays and a new one of its kind appears: every gap only needs its kind on
    // the board, as it hangs there or as it comes out of the plus-1 machine.
    const out = (t) => (p.machine ? transform({ token: t }, p.machine.rules).token : t);
    return p.gaps.every((g) => p.choices.some((t) => type.check(p, g, t) || type.check(p, g, out(t))));
  },
  seesaw: (type, p) => {
    const near = Object.entries(p.far).flatMap(([id, n]) => Array(n).fill(id));
    const pile = p.pile.slice();
    const fromPile = near.every((id) => {
      const k = pile.indexOf(id);
      return k >= 0 && pile.splice(k, 1);
    });
    return fromPile && near.every((id) => type.fits(p, id)) && type.solved(p, near) && type.tilt(p, near) === 0;
  },
  slope: (type, p) => {
    // The answer comes from the pile, and the far end then stands at the flag's rung.
    const s = createSlope(p, type);
    for (let i = 0; i < p.answer; i++) if (!putInSlope(s, p.item.id)?.fits) return false;
    pull(s);
    return rungOf(s) === p.target && judge(s).state === 'held';
  },
  balls: (type, p) => {
    const b = createBalls(p);
    for (let i = 0; i < 200 && !whole(b); i++)
      if (!turn(b, rescueChooses(b), { random: () => (i * 0.37) % 1 })) return false;
    return whole(b) && b.mistakes === 0;
  },
  plan: slots(
    (p) => p.plan.length,
    (p) => p.tiles,
  ),
  wings: slots(
    (p) => p.left.length,
    (p) => p.tiles,
  ),
  stairs: slots(
    (p) => p.gaps.length,
    (p) => p.blocks,
    (p, k) => p.gaps[k],
  ),
  board: slots(
    () => 1,
    (p) => p.boards,
  ),
  pier: slots(
    () => 2,
    (p) => p.planks,
  ),
  stones: slots(
    (p) => p.holes.length,
    (p) => p.stones,
  ),
};

export const witnessKinds = () => Object.keys(WITNESS);

/** Does the task's solution open obstacle `kind`, judged by the obstacle's own model? */
export function solves(kind, type, params) {
  if (type.solves) return type.solves(params) === true; // a stand-in type of a test plays its own witness
  const play = WITNESS[kind];
  if (!play) throw new Error(`witness: no solution player for the obstacle ${kind}`);
  try {
    return play(type, structuredClone(params)) === true;
  } catch {
    return false;
  }
}

/** Cases where the safe way out was taken; the game notes them, the tests make sure there are none. */
export const fallbacks = [];

const note = (what) => {
  fallbacks.push(what);
  console.warn('witness: safe way out', what);
};

/**
 * Makes a task that can be solved, in two separate steps.
 *
 * 1. The obstacle: the task type generates its task from a solution, knowing nothing of machines.
 *    The solution is played on the obstacle's model; the task is made again (the rng moves on)
 *    until it opens the way. If that fails `tries` times, the eased first level comes instead.
 * 2. The machine (`machine`: { level, kind }, or null), only when it is active: it takes the
 *    finished task and its solution, makes its rule from the solution, and puts its input pieces
 *    into the material instead of pieces of the solution (`type.withMachine`). The result is
 *    played again, this time through the machine. If that fails `tries` times, the task comes
 *    without the machine.
 *
 * `recent`: the keys of the questions of this task type asked lately, oldest first (core/asked.js).
 * A task that comes out as one of them is made again, within the same `tries`; when every try is
 * one of them, the one asked longest ago is taken. Without `recent` the first task that can be
 * solved is taken, as always.
 *
 * Each safe way out is noted (`fallbacks`, a warning); the child never sees a task without a
 * solution. Returns { params, machine, key } (machine null when it was left out; key the
 * question's key, of the task before the machine).
 */
export function solvableTask(kind, type, args, { machine = null, tries = 20, recent = null } = {}) {
  let params = null;
  let best = -Infinity;
  for (let i = 0; i < tries && best !== Infinity; i++) {
    const p = type.generate(args);
    if (!solves(kind, type, p)) continue;
    const score = recent?.length ? freshness(recent, taskKey(type, p)) : Infinity;
    if (score > best) [params, best] = [p, score];
  }
  if (!params) {
    params = type.generate({ ...args, difficulty: 1, eased: true });
    if (!solves(kind, type, params)) throw new Error(`witness: ${type.id} on ${kind} made no task that can be solved`);
    note({ type: type.id, kind, difficulty: args.difficulty, step: 'obstacle' });
  }
  const key = taskKey(type, params);
  if (!machine || !type.withMachine) return { params, machine: null, key };
  for (let i = 0; i < tries; i++) {
    const p = type.withMachine(structuredClone(params), { level: machine.level, rng: args.rng, kind: machine.kind });
    if (solves(kind, type, p)) return { params: p, machine, key };
  }
  note({ type: type.id, kind, difficulty: args.difficulty, machine, step: 'machine' });
  return { params, machine: null, key };
}
