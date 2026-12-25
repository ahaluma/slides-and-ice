// The bead chain (docs/stages.md): a stage with no story, like the cookie tray, for patterns. Pure: no
// DOM and no storage, so the order, the levels and the tasks can be tested.
//
// The steps follow the learning trajectory for patterns (Clements and Sarama): sorting first (P1), then copying
// a chain (P2), then what comes next (P3), what is missing (P4), longer patterns (P5), the same pattern with
// other things (P6), and last the part that repeats (P7). Patterns are judged by prediction: the stage carries
// the chain on itself and shows what really comes.
import { makeLevels, any, shuffle } from '../practice/levels.js';
import { ANIMALS } from '../practice/animals.js';

// Ids never change once released: the child's progress hangs on them.
export const STEPS = [
  { id: 'sort', skill: 'sort' },
  { id: 'copy', skill: 'copy' },
  { id: 'next', skill: 'next' },
  { id: 'gap', skill: 'gap', after: ['next'] },
  { id: 'long', skill: 'long', after: ['next'] },
  { id: 'transfer', skill: 'transfer', after: ['copy'] },
  { id: 'core', skill: 'core', after: ['next', 'gap'] },
];
export const { SKILLS, fresh, level, secure, record, planRun } = makeLevels(STEPS, 'bead chain');

export const COLOURS = ['red', 'blue', 'yellow', 'green'];
export const SHAPES = ['circle', 'square', 'triangle'];
export { ANIMALS };

// A core as letters (ABB) made into beads: each letter gets its own kind.
export const fromCore = (core, kinds) => [...core].map((c) => kinds[c.charCodeAt(0) - 65]);
// A chain: the core repeated until it is `length` long.
export const chain = (core, length) => Array.from({ length }, (_, i) => core[i % core.length]);
const kindsFor = (core, pool, random) => shuffle(pool, random).slice(0, new Set(core).size);

// Sort: beads come one by one, each goes into its box. Level 0: two colours; level 1: two shapes (the box has
// a hole of that shape); level 2: three colours.
export function sortTask(state, random = Math.random) {
  const l = level(state, 'sort');
  const by = l === 1 ? 'shape' : 'colour';
  const kinds = shuffle(by === 'shape' ? SHAPES.slice(0, 2) : COLOURS, random).slice(0, l === 2 ? 3 : 2);
  const n = [4, 5, 6][l];
  // Every kind comes at least once.
  const beads = shuffle([...kinds, ...Array.from({ length: n - kinds.length }, () => any(kinds, random))], random);
  return { by, kinds, beads };
}

// Copy: a chain to make again, bead by bead, from a few kinds.
const COPY = [
  ['AB', 4],
  ['ABB', 6],
  ['ABC', 6],
];
export function copyTask(state, random = Math.random) {
  const [core, n] = COPY[level(state, 'copy')];
  const kinds = kindsFor(core, COLOURS, random);
  const model = chain(fromCore(core, kinds), n);
  const palette = shuffle(kinds.length < 3 ? [...kinds, COLOURS.find((c) => !kinds.includes(c))] : kinds, random);
  return { core, model, palette: [...new Set(palette)] };
}

// What comes next: the chain shows the core at least twice; the answer is the next bead. Level 0: AB; level 1:
// AB, the chain ending in the middle of the core; level 2: ABB or AAB.
const NEXT = [
  [['AB'], 4],
  [['AB'], 5],
  [['ABB', 'AAB'], 6],
];
// Longer patterns: cores of three and four.
const LONG = [
  [['ABC'], 6],
  [['AABB'], 8],
  [['ABCD', 'AABC'], 8],
];
function nextLike(l, table, random) {
  const [cores, n] = table[l];
  const core = any(cores, random);
  const kinds = kindsFor(core, COLOURS, random);
  const unit = fromCore(core, kinds);
  const shown = chain(unit, n);
  const right = unit[n % unit.length];
  // The choices: every kind of the chain, and one more colour when there are only two.
  const extra = kinds.length < 3 ? [COLOURS.find((c) => !kinds.includes(c))] : [];
  return { core, unit, shown, right, choices: shuffle([...kinds, ...extra], random) };
}
export const nextTask = (state, random = Math.random) => nextLike(level(state, 'next'), NEXT, random);
export const longTask = (state, random = Math.random) => nextLike(level(state, 'long'), LONG, random);

// What is missing: a chain with one empty place in it, never the first.
const GAP = [
  [['AB'], 6],
  [['ABB', 'AAB'], 6],
  [['ABC'], 7],
];
export function gapTask(state, random = Math.random) {
  const [cores, n] = GAP[level(state, 'gap')];
  const core = any(cores, random);
  const kinds = kindsFor(core, COLOURS, random);
  const full = chain(fromCore(core, kinds), n);
  const at = 1 + Math.floor(random() * (n - 2));
  const extra = kinds.length < 3 ? [COLOURS.find((c) => !kinds.includes(c))] : [];
  return { core, full, at, right: full[at], choices: shuffle([...kinds, ...extra], random) };
}

// The same pattern with other things: a chain of colours, made again with animals, one under each bead. The
// stage sets the first part (`given`), so it is seen once whole which animal goes with which colour; the child
// goes on.
const TRANSFER = [
  ['AB', 4],
  ['ABB', 6],
  ['ABC', 6],
];
export function transferTask(state, random = Math.random) {
  const [core, n] = TRANSFER[level(state, 'transfer')];
  const kinds = kindsFor(core, COLOURS, random);
  const animals = shuffle(ANIMALS, random);
  return {
    core,
    model: chain(fromCore(core, kinds), n),
    palette: shuffle(ANIMALS, random),
    given: fromCore(core, animals),
  };
}
// Whether `built` (animals) has the pattern of `model` (colours): place by place, the same colour goes with the
// same animal and another colour with another animal. Returns the places that break it (empty when it fits).
export function patternBreaks(model, built) {
  const map = new Map(),
    back = new Map(),
    bad = [];
  model.forEach((m, i) => {
    const b = built[i];
    if (b === undefined) {
      bad.push(i);
      return;
    }
    if (!map.has(m) && !back.has(b)) {
      map.set(m, b);
      back.set(b, m);
    }
    if (map.get(m) !== b || back.get(b) !== m) bad.push(i);
  });
  return bad;
}

// The part that repeats: a chain of three cores; three cards: the core, one bead too short, one bead too long.
const CORE = ['AB', 'ABB', 'ABC'];
export function coreTask(state, random = Math.random) {
  const core = CORE[level(state, 'core')];
  const kinds = kindsFor(core, COLOURS, random);
  const unit = fromCore(core, kinds);
  const shown = chain(unit, unit.length * 3);
  const cards = shuffle([unit, unit.slice(0, -1), [...unit, unit[0]]], random);
  return { core, unit, shown, cards, right: cards.indexOf(unit) };
}
// The card repeated under the chain: the places where it does not match (empty when it is the part).
export const coreBreaks = (shown, card) =>
  shown.map((b, i) => (b === card[i % card.length] ? -1 : i)).filter((i) => i >= 0);
