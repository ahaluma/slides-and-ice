// The building corner (docs/stages.md): a stage with no story, like the cookie tray, for symmetry,
// solids and chance. Pure: no DOM and no storage, so the order, the levels and the tasks can be tested.
//
// Symmetry (G7): which half makes the picture whole; the halves meet in the middle or they do not. Solids (G8):
// which block rolls away, which one stays on the tower; the slope and the tower decide. Chance (G13): can a
// marble roll into a cup, into which cup do more roll; the marbles show it.
import { makeLevels, any, shuffle } from '../practice/levels.js';

// Ids never change once released: the child's progress hangs on them.
export const STEPS = [
  { id: 'solids', skill: 'solids' },
  { id: 'mirror', skill: 'mirror' },
  { id: 'chance', skill: 'chance' },
];
export const { SKILLS, fresh, level, secure, record, planRun } = makeLevels(STEPS, 'building corner');

// Symmetry: half a picture on a grid (rows x cols), the other half to choose. A cell is a colour or null.
// Level 0: 3 x 2, two choices (the mirror image, and the same half only moved over). Level 1: 4 x 3, three
// choices (also one with a cell changed). Level 2: 4 x 3 in two colours, three choices.
const MIRROR = [
  { rows: 3, cols: 2, colours: 1, choices: 2 },
  { rows: 4, cols: 3, colours: 1, choices: 3 },
  { rows: 4, cols: 3, colours: 2, choices: 3 },
];
const PAINT = ['#3D7FD9', '#E5534B'];
export const mirrorOf = (half) => half.map((row) => [...row].reverse());
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function mirrorTask(state, random = Math.random) {
  const m = MIRROR[level(state, 'mirror')];
  let half,
    tries = 0;
  // A half whose mirror image is not the same as the half itself, so moving it over does not fit.
  do {
    half = Array.from({ length: m.rows }, () =>
      Array.from({ length: m.cols }, () => (random() < 0.5 ? PAINT[Math.floor(random() * m.colours)] : null)),
    );
    if (++tries > 40)
      half = Array.from({ length: m.rows }, (_, r) =>
        Array.from({ length: m.cols }, (__, c) => (c === r % m.cols ? PAINT[(r + c) % m.colours] : null)),
      );
  } while (same(mirrorOf(half), half) || half.flat().filter(Boolean).length < 2);
  const right = mirrorOf(half);
  const options = [right, half.map((r) => [...r])];
  if (m.choices === 3) {
    let changed;
    let n = 0;
    do {
      changed = right.map((r) => [...r]);
      if (++n > 40) {
        changed[0][0] = changed[0][0] === PAINT[0] ? null : PAINT[0];
        changed[m.rows - 1][0] = changed[m.rows - 1][0] ? null : PAINT[0];
      }
      const r = Math.floor(random() * m.rows),
        c = Math.floor(random() * m.cols);
      changed[r][c] = changed[r][c] ? null : PAINT[0];
    } while (options.some((o) => same(o, changed)));
    options.push(changed);
  }
  const cards = shuffle(options, random);
  return { half, right, cards, answer: cards.findIndex((c) => same(c, right)) };
}
// The cells where the chosen half does not meet the picture's half in the mirror.
export const mirrorBreaks = (half, chosen) => {
  const want = mirrorOf(half),
    bad = [];
  want.forEach((row, r) =>
    row.forEach((v, c) => {
      if (chosen[r][c] !== v) bad.push([r, c]);
    }),
  );
  return bad;
};

// Solids: which block rolls away on the slope, which one stays on the tower.
// Level 0: on the slope, ball or cube. Level 1: on top of the tower, ball or cube. Level 2: on the slope,
// cube, pyramid or roll (a cylinder lying on its side).
export const ROLLS = { ball: true, roll: true, cube: false, pyramid: false };
const SOLIDS = [
  { where: 'slope', blocks: ['ball', 'cube'] },
  { where: 'tower', blocks: ['ball', 'cube'] },
  { where: 'slope', blocks: ['cube', 'pyramid', 'roll'] },
];
export function solidsTask(state, random = Math.random) {
  const s = SOLIDS[level(state, 'solids')];
  const blocks = shuffle(s.blocks, random);
  // On the slope the one that rolls is wanted; on the tower the one that stays.
  const answer = blocks.findIndex((b) => (s.where === 'slope' ? ROLLS[b] : !ROLLS[b]));
  return { where: s.where, blocks, answer };
}

// Chance: a marble run splits into channels that end in cups. Level 0: two cups, the way to one may be shut by
// a bar; can a marble roll into the cup that is asked about? Level 1: three cups, one way shut. Level 2: three
// channels, two of them end in the blue cup and one in the red cup: into which cup do more marbles roll?
export const CUPS = ['red', 'blue', 'yellow'];
export function chanceTask(state, random = Math.random) {
  const l = level(state, 'chance');
  if (l < 2) {
    const n = l === 0 ? 2 : 3;
    const cups = CUPS.slice(0, n);
    // Even and odd turns: the cup asked about is shut in about half the questions.
    const shut = Math.floor(random() * n);
    const asked =
      random() < 0.5
        ? shut
        : any(
            cups.map((_, i) => i).filter((i) => i !== shut),
            random,
          );
    // The marbles that roll: each one takes an open way; all open ways get some.
    const open = cups.map((_, i) => i).filter((i) => i !== shut);
    const marbles = shuffle([...open, ...open, any(open, random)], random);
    return {
      kind: 'can',
      cups,
      channels: cups.map((_, i) => i),
      shut,
      asked,
      answer: asked === shut ? 'no' : 'yes',
      marbles,
    };
  }
  // Two channels to blue, one to red; six marbles, four into blue and two into red.
  const channels = shuffle([1, 1, 0], random);
  const toBlue = channels.flatMap((c, i) => (c === 1 ? [i] : []));
  const toRed = channels.indexOf(0);
  const marbles = shuffle([toBlue[0], toBlue[1], toBlue[0], toBlue[1], toRed, toRed], random);
  return { kind: 'more', cups: ['red', 'blue'], channels, marbles, answer: 'blue' };
}
