// The workbench (docs/stages.md): a stage with no story, like the cookie tray, for length and
// shapes. Pure: no DOM and no storage, so the order, the levels and the progress can be tested.
//
// The steps come in the order of the learning trajectories (Clements and Sarama): length first, compared directly
// (does a board reach across a gap), then measured with units (how many blocks long is the board), then several
// boards ordered by length (a staircase; it comes after measuring only so that measuring can use the board over
// the gap); then shapes
// (which block fits a hole); then weight on a scale, then capacity (pouring), then putting shapes together. Every step asks one skill and counts only for it.
//
// The rules of the run are the cookie tray's (src/practice/plan.js): two misses end it, a right answer gets only
// a short tick from the third run on, the child's own pace sets the waits.
export {
  MAX_MISSES,
  goesOn,
  freshTask,
  RUNS_WITH_CHECK,
  checksRight,
  finishRun,
  notePace,
  countWait,
  nudgeAfter,
} from '../practice/plan.js';

// Measuring comes right after the gap: as long as the board lying over the gap has a length of the child's
// level, the next question is about that board (fitsLength), and the stage changes only what it must.
export const STEPS = [
  { id: 'reach', skill: 'reach' },
  { id: 'measure', skill: 'measure' },
  { id: 'order', skill: 'order' },
  { id: 'fit', skill: 'fit' },
  { id: 'weigh', skill: 'weigh' },
  { id: 'pour', skill: 'pour' },
  { id: 'compose', skill: 'compose' },
];
// Ids never change once released: the child's progress hangs on them.
export const SKILLS = STEPS.map((s) => s.skill);

// Each skill has levels: a little harder each time. Two fitting answers in a row move it a level up; on the top
// level they make it secure. Two misses in a row move it a level down.
export const LEVELS = 3;
export const UP_AFTER = 2;
export const DOWN_AFTER = 2;
// How often a secure step still comes, as a short repetition.
export const REPEAT_SECURE = 0.25;

export const fresh = () => ({});
const of = (state, skill) => ({ fits: 0, misses: 0, level: 0, ...state?.[skill] });
export const level = (state, skill) => of(state, skill).level;
export const secure = (state, skill) => {
  const s = of(state, skill);
  return s.level === LEVELS - 1 && s.fits >= UP_AFTER;
};

// The state after one answer. fits: whether it fitted; null keeps the state (doing nothing is no mistake).
export function record(state, skill, fits) {
  if (!SKILLS.includes(skill)) throw new Error(`No such skill at the workbench: ${skill}`);
  if (fits === null || fits === undefined) return state;
  let { fits: f, misses: m, level: l } = of(state, skill);
  if (fits) {
    f += 1;
    m = 0;
    if (f >= UP_AFTER && l < LEVELS - 1) {
      l += 1;
      f = 0;
    }
  } else {
    f = 0;
    m += 1;
    if (m >= DOWN_AFTER && l > 0) {
      l -= 1;
      m = 0;
    }
  }
  return { ...state, [skill]: { fits: f, misses: m, level: l } };
}

// The steps of one run, in their order. A secure step mostly drops out and comes back now and then.
export function planRun(state, random = Math.random) {
  return STEPS.filter((s) => !secure(state, s.skill) || random() < REPEAT_SECURE).map((s) => s.id);
}

// Even and odd take turns from run to run (the cookie tray's rule): odd in the first run, even in the next.
const runs = (state) => state?.runs ?? 0;
const turn = (state, list) => {
  const odd = runs(state) % 2 === 0,
    same = list.filter((n) => (n % 2 === 1) === odd);
  return same.length ? same : list;
};
const any = (list, random) => list[Math.floor(random() * list.length)];

// Reach: a gap between two blocks, `gap` units wide, and two or three boards. Exactly one board is long enough
// (one unit longer than the gap, so it lies half a unit on each side); the others are shorter than the gap.
// Level 0: two boards, the short one a unit shorter than the gap, both lying flush at the left.
// Level 1: two boards, the short one only half a unit shorter, the boards lying shifted.
// Level 2: three boards, two of them too short (half a unit and a unit), shifted.
export const GAPS = [
  [2, 3],
  [2, 4],
  [3, 4],
];
export function reachTask(state, random = Math.random) {
  const l = level(state, 'reach'),
    gap = any(turn(state, range(...GAPS[l])), random);
  const long = gap + 1;
  const short = l === 0 ? [gap - 1] : l === 1 ? [gap - 0.5] : [gap - 0.5, gap - 1];
  const boards = shuffle([long, ...short], random);
  return { gap, boards, right: boards.indexOf(long), flush: l === 0 };
}

// Fit: a hole in the lid and three blocks; exactly one has the hole's shape.
// Level 0: circle, square and triangle. Level 1: the others come in too (a rectangle beside the square, a
// hexagon beside the circle). Level 2: as level 1, and the hole is turned: the block still fits, turned the same.
export const SHAPES = ['circle', 'square', 'triangle', 'rectangle', 'hexagon'];
const LOOKALIKE = {
  circle: 'hexagon',
  hexagon: 'circle',
  square: 'rectangle',
  rectangle: 'square',
  triangle: 'square',
};
export function fitTask(state, random = Math.random) {
  const l = level(state, 'fit');
  const pool = l === 0 ? SHAPES.slice(0, 3) : SHAPES;
  const hole = any(pool, random);
  const others =
    l === 0
      ? pool.filter((s) => s !== hole)
      : [
          LOOKALIKE[hole],
          any(
            pool.filter((s) => s !== hole && s !== LOOKALIKE[hole]),
            random,
          ),
        ];
  const blocks = shuffle([hole, ...others.slice(0, 2)], random);
  const turned =
    l === 2
      ? (any(
          [45, 90, 180].filter((a) => !(hole === 'circle' || (hole === 'square' && a === 90))),
          random,
        ) ?? 0)
      : 0;
  return { hole, blocks, right: blocks.indexOf(hole), turned };
}

// Measure: a board `length` blocks long, and the blocks in a rack of five a row (5x1, or 5x2 when more than five
// may be needed). The number cards go one past the board, at least to 5.
// Level 0: 2 to 4 blocks. Level 1: 3 to 5. Level 2: 5 to 8, and the blocks come in different colours.
export const LENGTHS = [
  [2, 4],
  [3, 5],
  [5, 8],
];
export const fitsLength = (state, length) =>
  length >= LENGTHS[level(state, 'measure')][0] && length <= LENGTHS[level(state, 'measure')][1];
export function measureTask(state, random = Math.random, given = null) {
  const l = level(state, 'measure');
  const length = given != null && fitsLength(state, given) ? given : any(turn(state, range(...LENGTHS[l])), random);
  const cards = Math.max(5, length + 1);
  return { length, cards, rack: cards <= 5 ? 5 : 10, colours: l === 2 };
}

function range(lo, hi) {
  const out = [];
  for (let n = lo; n <= hi; n++) out.push(n);
  return out;
}
function shuffle(list, random) {
  return list
    .map((x) => [random(), x])
    .sort((a, b) => a[0] - b[0])
    .map(([, x]) => x);
}

// Weigh: a scale held level by two blocks under its pans. Level 0: two things of very different weight, the
// heavy one also the bigger one (a stone and a feather); which is heavier? Level 1: the same question, but
// the size misleads (a big balloon and a small pebble). Level 2: blocks on the left pan (1 to 5); how many blocks
// go on the other side so that the scale is level? Weights only compare; they are no numbers the child sees.
export const THINGS = {
  feather: { weight: 1, size: 80 },
  leaf: { weight: 1, size: 80 },
  balloon: { weight: 1, size: 150 },
  pillow: { weight: 2, size: 150 },
  ball: { weight: 3, size: 80 },
  apple: { weight: 4, size: 80 },
  pebble: { weight: 6, size: 56 },
  stone: { weight: 8, size: 110 },
};
export const PAIRS = [
  [
    ['stone', 'feather'],
    ['apple', 'leaf'],
    ['stone', 'leaf'],
    ['ball', 'feather'],
  ],
  [
    ['pebble', 'balloon'],
    ['apple', 'pillow'],
    ['pebble', 'pillow'],
    ['ball', 'balloon'],
  ],
];
export const SCALE_BLOCKS = [1, 5];
export function weighTask(state, random = Math.random) {
  const l = level(state, 'weigh');
  if (l === 2) {
    const n = any(turn(state, range(...SCALE_BLOCKS)), random);
    return { kind: 'count', n, cards: Math.max(5, n + 1) };
  }
  const [heavy, light] = any(PAIRS[l], random);
  const heavyLeft = random() < 0.5;
  return {
    kind: 'pick',
    left: heavyLeft ? heavy : light,
    right: heavyLeft ? light : heavy,
    down: heavyLeft ? 'left' : 'right',
  };
}
// What the scale does: the heavier side goes down; the same weight keeps it level.
export const tilt = (left, right) => (left > right ? 'left' : right > left ? 'right' : 'level');

// Order: boards to lay as a staircase on a shelf of numbered rows, the longest at the bottom. A ball rolls down
// from the top board: it lands on each step only if the board below sticks out further. Lengths in px.
// Level 0: three boards far apart. Level 1: three boards closer. Level 2: four boards.
export const STAIRS = [
  [120, 240, 360],
  [180, 240, 300],
  [120, 180, 240, 300],
];
export function orderTask(state, random = Math.random) {
  const lengths = STAIRS[level(state, 'order')];
  return { lengths, lying: shuffle(lengths, random) };
}
// Where the ball falls off a staircase laid from the bottom row up: the row it rolls off with nothing below to
// land on, or null when it rolls down to the bench step by step.
export function fallsAt(rows) {
  for (let i = rows.length - 1; i > 0; i--) if (!(rows[i - 1] > rows[i])) return i;
  return null;
}

// Pour: two or three cups full of water; into which does the most fit? To see it, each is poured into a glass, and
// the glasses are all alike, so the highest water was the most. Sizes in px; what a cup holds is its width times
// its height (UNIT_AREA is one part).
// Level 0: two cups of the same width, one clearly taller. Level 1: three cups of the same height, one clearly
// wider. Level 2: the shape misleads: the tallest cup holds less than a short wide one.
export const UNIT_AREA = 3600;
export const GLASS = { w: 90, parts: 6 };
export const CUPS = [
  [
    [
      { w: 90, h: 80 },
      { w: 90, h: 200 },
    ],
    [
      { w: 90, h: 120 },
      { w: 90, h: 240 },
    ],
  ],
  [
    [
      { w: 60, h: 120 },
      { w: 90, h: 120 },
      { w: 150, h: 120 },
    ],
    [
      { w: 48, h: 150 },
      { w: 72, h: 150 },
      { w: 120, h: 150 },
    ],
  ],
  [
    [
      { w: 180, h: 100 },
      { w: 60, h: 180 },
      { w: 90, h: 80 },
    ],
    [
      { w: 150, h: 120 },
      { w: 48, h: 225 },
      { w: 90, h: 80 },
    ],
  ],
];
export const parts = (cup) => (cup.w * cup.h) / UNIT_AREA;
export function pourTask(state, random = Math.random) {
  const cups = shuffle(any(CUPS[level(state, 'pour')], random), random);
  const most = Math.max(...cups.map(parts));
  return { cups, right: cups.findIndex((c) => parts(c) === most) };
}

// Compose: a hole made of two parts (a square of two triangles, a long rectangle of two squares, a square of two
// halves). Polygons in px, in the hole's own box. The blocks to choose from: the part that fills the gap exactly,
// a smaller one that goes in but leaves room ('gaps'), and one that is too big and stays on the rim ('big').
// Level 0: one part already lies in the hole; which block fills the rest? Level 1: the same, but the blocks lie
// turned and turn as they go in. Level 2: the hole is empty and the child chooses two blocks, one after the other.
export const COMPOSITES = {
  square: {
    w: 160,
    h: 160,
    parts: [
      [
        [0, 0],
        [160, 0],
        [0, 160],
      ],
      [
        [160, 0],
        [160, 160],
        [0, 160],
      ],
    ],
    gaps: [
      [
        [0, 0],
        [80, 0],
        [80, 80],
        [0, 80],
      ],
    ],
    big: [
      [
        [0, 0],
        [160, 0],
        [160, 80],
        [0, 80],
      ],
    ],
  },
  long: {
    w: 240,
    h: 120,
    parts: [
      [
        [0, 0],
        [120, 0],
        [120, 120],
        [0, 120],
      ],
      [
        [120, 0],
        [240, 0],
        [240, 120],
        [120, 120],
      ],
    ],
    gaps: [
      [
        [0, 120],
        [120, 0],
        [120, 120],
      ],
    ],
    big: [
      [
        [0, 0],
        [240, 0],
        [240, 60],
        [0, 60],
      ],
    ],
  },
  halves: {
    w: 160,
    h: 160,
    parts: [
      [
        [0, 0],
        [160, 0],
        [160, 80],
        [0, 80],
      ],
      [
        [0, 80],
        [160, 80],
        [160, 160],
        [0, 160],
      ],
    ],
    gaps: [
      [
        [0, 80],
        [80, 80],
        [80, 160],
        [0, 160],
      ],
    ],
    big: [
      [
        [0, 0],
        [160, 160],
        [0, 160],
      ],
    ],
  },
};
export function composeTask(state, random = Math.random) {
  const l = level(state, 'compose'),
    kind = any(Object.keys(COMPOSITES), random),
    c = COMPOSITES[kind];
  const turned = l === 1 ? 90 : 0;
  if (l === 2) {
    // Both parts to choose, with one that leaves room and one that is too big.
    const blocks = shuffle(
      [
        { poly: c.parts[0], fits: 0 },
        { poly: c.parts[1], fits: 1 },
        { poly: c.gaps[0], fits: null, kind: 'gaps' },
        { poly: c.big[0], fits: null, kind: 'big' },
      ],
      random,
    );
    return { kind, laid: [], missing: [0, 1], blocks, turned: 0 };
  }
  const missing = random() < 0.5 ? 0 : 1,
    laid = [1 - missing];
  const blocks = shuffle(
    [
      { poly: c.parts[missing], fits: missing },
      { poly: c.gaps[0], fits: null, kind: 'gaps' },
      { poly: c.big[0], fits: null, kind: 'big' },
    ],
    random,
  );
  return { kind, laid, missing: [missing], blocks, turned };
}
// The box around a polygon: where a block lies in the hole, and how big it is.
export function bounds(poly) {
  const xs = poly.map((p) => p[0]),
    ys = poly.map((p) => p[1]);
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys),
  };
}

// Where a block lies when it is put into a gap (both polygons in the hole's box): the part that fits lies in its
// own place; a smaller block goes into a corner of the gap where it lies inside it; a block too big lies on the
// gap's box, on the rim.
const inside = (pt, poly) => {
  // On the edge counts as inside.
  let n = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i],
      [xj, yj] = poly[j];
    const cross = (pt[0] - xi) * (yj - yi) - (pt[1] - yi) * (xj - xi);
    if (
      Math.abs(cross) < 1e-6 &&
      pt[0] >= Math.min(xi, xj) &&
      pt[0] <= Math.max(xi, xj) &&
      pt[1] >= Math.min(yi, yj) &&
      pt[1] <= Math.max(yi, yj)
    )
      return true;
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) n = !n;
  }
  return n;
};
export function placeIn(gap, block) {
  const g = bounds(gap),
    b = bounds(block);
  const corners = [
    [g.x, g.y],
    [g.x + g.w - b.w, g.y],
    [g.x, g.y + g.h - b.h],
    [g.x + g.w - b.w, g.y + g.h - b.h],
  ];
  for (const [x, y] of corners) {
    const moved = block.map(([px, py]) => [px - b.x + x, py - b.y + y]);
    if (moved.every((p) => inside(p, gap))) return { x, y, inside: true };
  }
  return { x: g.x, y: g.y, inside: false };
}
