// The button box (docs/stages.md): a stage with no story, like the cookie tray, for seeing amounts:
// at a glance, in rows of five, the same after spreading out, the difference, and a guess. Pure: no DOM and no
// storage, so the order, the levels and the tasks can be tested.
//
// At a glance (N2) and in rows of five (N13): the buttons show for a moment, the lid closes, the child says how
// many; the lid opens and they are counted. The same after spreading (N7): one row spreads out; the buttons
// slide back into pairs. The difference (N19): the pairs show which buttons have no partner. A guess (N22):
// the jar is poured out into rows of five and counted; the nearest card fits.
import { makeLevels, any, shuffle } from '../practice/levels.js';

// What the box holds in a visit: buttons, or for a change marbles or sweets. The math stays the same; only the
// picture and the word change.
export const THINGS = ['button', 'marble', 'sweet'];
export const thingFor = (random = Math.random) => THINGS[Math.min(THINGS.length - 1, Math.floor(random() * THINGS.length))];

// Ids never change once released: the child's progress hangs on them.
export const STEPS = [
  { id: 'glance', skill: 'glance' },
  { id: 'fives', skill: 'fives', after: ['glance'] },
  { id: 'keep', skill: 'keep' },
  { id: 'diff', skill: 'diff' },
  { id: 'guess', skill: 'guess', after: ['fives'] },
];
export const { SKILLS, fresh, level, secure, record, planRun } = makeLevels(STEPS, 'button box');

// At a glance. Level 0: 1 to 3 in a dice picture, 2 s. Level 1: 2 to 5 in a dice picture, 1.5 s. Level 2: 4
// to 6 as two small groups (2 and 3, 3 and 3, ...), 1.2 s.
const GLANCE = [{ n: [1, 2, 3], ms: 2000, groups: false }, { n: [2, 3, 4, 5], ms: 1500, groups: false }, { n: [4, 5, 6], ms: 1200, groups: true }];
export function glanceTask(state, random = Math.random) {
  const g = GLANCE[level(state, 'glance')];
  const n = any(g.n, random);
  const split = g.groups ? Math.max(1, Math.min(3, Math.floor(n / 2))) : 0;
  return { n, ms: g.ms, groups: g.groups ? [split, n - split] : [n] };
}
// Dice pictures: places in a 3 x 3 grid (0 to 8, row by row).
export const DICE = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

// In rows of five: a frame of two rows of five, filled from the left of the top row. Level 0: 5 to 7, 3 s.
// Level 1: 6 to 9, 2.5 s. Level 2: 6 to 10, 2 s.
const FIVES = [{ n: [5, 6, 7], ms: 3000 }, { n: [6, 7, 8, 9], ms: 2500 }, { n: [6, 7, 8, 9, 10], ms: 2000 }];
export function fivesTask(state, random = Math.random) {
  const f = FIVES[level(state, 'fives')];
  return { n: any(f.n, random), ms: f.ms };
}

// The same after spreading: two rows of n, pairs one under the other; then one row spreads out. The question
// is asked one of two ways, so the answer is not always the tick: "the same in both rows?" (yes) or "more in
// the long row?" (no). Level 0: 3 or 4. Level 1: 4 or 5. Level 2: 5 or 6, and the other row also pushed
// together.
const KEEP = [[3, 4], [4, 5], [5, 6]];
export function keepTask(state, random = Math.random) {
  const l = level(state, 'keep');
  const ask = random() < 0.5 ? 'same' : 'more';
  return { n: any(KEEP[l], random), spread: random() < 0.5 ? 'red' : 'blue', squeeze: l === 2, ask, answer: ask === 'same' ? 'yes' : 'no' };
}

// The difference: a red row of n, a blue row of m, m smaller. How many red ones more? Level 0: n up to 4,
// difference 1 or 2. Level 1: n up to 6, difference 1 to 3. Level 2: n up to 8, difference 2 to 4.
const DIFF = [{ n: [3, 4], d: [1, 2] }, { n: [4, 5, 6], d: [1, 2, 3] }, { n: [6, 7, 8], d: [2, 3, 4] }];
export function diffTask(state, random = Math.random) {
  const t = DIFF[level(state, 'diff')];
  const n = any(t.n, random), d = Math.min(any(t.d, random), n - 1);
  return { red: n, blue: n - d, answer: d };
}

// A guess: a jar of buttons shows for a moment; three or four cards. The card nearest to the real number fits.
// Level 0: 2 to 4 or 9 to 11, cards 3 and 10. Level 1: around 3, 10 or 20, cards 3, 10, 20. Level 2: around
// 5, 10, 15 or 20, cards 5, 10, 15, 20.
const GUESS = [{ cards: [3, 10], spread: 1 }, { cards: [3, 10, 20], spread: 1 }, { cards: [5, 10, 15, 20], spread: 1 }];
export function guessTask(state, random = Math.random) {
  const g = GUESS[level(state, 'guess')];
  const near = any(g.cards, random);
  const n = Math.max(2, Math.min(20, near + any([-g.spread, 0, g.spread], random)));
  return { n, cards: g.cards, answer: nearest(g.cards, n), ms: 2500 };
}
export const nearest = (cards, n) => cards.reduce((b, c) => (Math.abs(c - n) < Math.abs(b - n) ? c : b), cards[0]);

// Places of n buttons in rows of five: [column, row].
export const inFives = (n) => Array.from({ length: n }, (_, i) => [i % 5, Math.floor(i / 5)]);
export { shuffle };
