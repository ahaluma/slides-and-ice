import { STAGE } from '../stage.js';

/**
 * Where everything of the jar automat is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child, the machine with
 * its glass jars in a row (small to large, each with a lamp on top), the door and the slide behind
 * it. Door and slide stand where they stand at the egg automat. The bowls of balls stand on a board
 * that hangs high over the machine, as the planks over a bridge: each bowl is taken down onto a
 * jar. The machine is cut into one catching part per jar (jarAt).
 */
export { STAGE };

export const AT = {
  piko: { x: 96, y: 650 },
  child: { x: 222, y: 648 },
  // The hanging board with the bowls: its middle, over the middle of the machine, and its top.
  board: { x: 564, top: 178 },
  machine: { x: 340, y: 250, width: 448, height: 390 },
  jarFloor: 590, // where the jars stand inside the machine (their bottom)
  floor: { x: 700, y: STAGE.ground + 8 },
  door: { x: 860, top: 436, width: 120 },
  lamp: { x: 860, y: 408 },
  sign: { x: 860, y: 352 },
  slide: { x: 884, y: 273 },
};

/** A ball: 24 across in a jar, 22 in a bowl. */
export const BALL = { jar: 24, bowl: 22 };

/**
 * The jars by size: how many balls lie side by side in one, and its inner height. The small one is
 * clearly smaller than the large one in width and height, so "small" and "large" are seen at a
 * glance; the middle one only comes with three bowls.
 */
export const JAR_SIZES = {
  small: { cols: 2, height: 110 },
  middle: { cols: 3, height: 140 },
  large: { cols: 4, height: 172 },
};
export const JAR_WALL = 8; // the glass around the inside, on every side but the top
const JAR_GAP = { 2: 60, 3: 40 }; // wide gaps: a bowl let go between two jars pours into neither

/** The sizes of the jars for `count` bowls, from left to right: small to large. */
export const jarSizes = (count) => (count === 3 ? ['small', 'middle', 'large'] : ['small', 'large']);

/** The jars from left to right: { size, x (middle), bottom, width, height (inside), cols, top (mouth) }. */
export function jars(count) {
  const sizes = jarSizes(count).map((size) => {
    const s = JAR_SIZES[size];
    return { size, cols: s.cols, width: s.cols * BALL.jar + 12, height: s.height };
  });
  const outer = (j) => j.width + 2 * JAR_WALL;
  const total = sizes.reduce((a, j) => a + outer(j), 0) + JAR_GAP[count] * (count - 1);
  let x = AT.machine.x + (AT.machine.width - total) / 2;
  return sizes.map((j) => {
    const mid = x + outer(j) / 2;
    x += outer(j) + JAR_GAP[count];
    return { ...j, x: mid, bottom: AT.jarFloor, top: AT.jarFloor - j.height };
  });
}

/** Where the k-th ball lies in a jar, filled row by row from the bottom: { x, y }. More than fit pile up over the rim. */
export function jarSpot(jar, k) {
  const row = Math.floor(k / jar.cols);
  const col = k % jar.cols;
  const d = BALL.jar;
  return { x: jar.x + (col - (jar.cols - 1) / 2) * d, y: jar.bottom - JAR_WALL - d / 2 - row * (d - 1) };
}

/** A bowl: 70 high, it stands on its bottom; two bowls are wide, three narrower so they fit on the shelf. */
export const BOWL = { height: 70, gap: 6 };
export const bowlWidth = (count) => (count === 3 ? 136 : 196);

/** Where the bowls stand on the hanging board, from left to right: their bottom middle. */
export function bowlSpots(count) {
  const step = bowlWidth(count) + BOWL.gap;
  return Array.from({ length: count }, (_, i) => ({ x: AT.board.x + (i - (count - 1) / 2) * step, y: AT.board.top }));
}

/** The board under `count` bowls: { x, width, top }. */
export const boardOf = (count) => ({
  x: AT.board.x,
  width: count * (bowlWidth(count) + BOWL.gap) + 24,
  top: AT.board.top,
});

/** The room in a bowl for balls, relative to its bottom middle. */
export function bowlRoom(count) {
  const half = bowlWidth(count) / 2 - 8;
  return { left: -half, right: half, top: -62, bottom: -12 };
}

/**
 * The balls of a bowl (one of `count` bowls), relative to its bottom middle: [{ x, y }].
 * - 'die': as on a die (up to 6), so a small amount is seen at a glance.
 * - 'row': in one row; `spread` (0 to 1) says how far apart, 0 packed, 1 over the whole bowl.
 * - 'scattered': on random places of a grid of 5 x 2, a little off the grid (`rng`).
 */
export function bowlBalls(n, look, { count = 2, spread = 0, rng = null } = {}) {
  const d = BALL.bowl;
  const room = bowlRoom(count);
  const mid = (room.top + room.bottom) / 2;
  if (look === 'die') {
    const sx = 26;
    const sy = 14;
    const DIE = {
      1: [[0, 0]],
      2: [
        [-1, -1],
        [1, 1],
      ],
      3: [
        [-1, -1],
        [0, 0],
        [1, 1],
      ],
      4: [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ],
      5: [
        [-1, -1],
        [1, -1],
        [0, 0],
        [-1, 1],
        [1, 1],
      ],
      6: [
        [-1, -1],
        [0, -1],
        [1, -1],
        [-1, 1],
        [0, 1],
        [1, 1],
      ],
    };
    return (DIE[n] ?? []).map(([a, b]) => ({ x: a * sx, y: mid + b * sy }));
  }
  if (look === 'row') {
    const packed = d;
    const widest = n > 1 ? (room.right - room.left - d) / (n - 1) : 0;
    const step = Math.max(packed, packed + (widest - packed) * spread);
    return Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * step, y: mid }));
  }
  // scattered
  const cells = Array.from({ length: 10 }, (_, i) => i);
  const picked = rng ? rng.shuffle(cells).slice(0, n) : cells.slice(0, n);
  const jitter = () => (rng ? rng.range(-2, 2) : 0);
  return picked.map((c) => ({ x: -46 + (c % 5) * 23 + jitter(), y: mid - 11.5 + Math.floor(c / 5) * 23 + jitter() }));
}

/**
 * Which jar a bowl let go with its middle at (x, y) is poured into: its index, or -1 (it goes back
 * to the board, and that is no mistake).
 *
 * The whole machine catches, not only the glass: small hands need not bring the bowl down to the
 * mouth of a jar. The machine is cut from top to bottom into one part per jar (the cuts lie in the
 * middle between two jars), and each part catches for its jar, from a good way over the machine
 * down to its floor. Over the board and beside the machine nothing catches.
 */
export const CATCH_MARGIN = 8;
export const CATCH_TOP = 160; // a bowl's middle below this line is over the machine (the board's bowls have theirs at 75)
export function jarParts(count) {
  const js = jars(count);
  const cuts = [AT.machine.x];
  for (let i = 1; i < count; i++) cuts.push((js[i - 1].x + js[i - 1].width / 2 + js[i].x - js[i].width / 2) / 2);
  cuts.push(AT.machine.x + AT.machine.width);
  return js.map((j, i) => ({ left: cuts[i], right: cuts[i + 1], top: CATCH_TOP, bottom: AT.jarFloor + CATCH_MARGIN }));
}
export function jarAt(x, y, count) {
  return jarParts(count).findIndex((p) => x >= p.left && x < p.right && y >= p.top && y <= p.bottom);
}

/** Where a bowl is aimed to pour into a jar: the middle of the jar. */
export const aimOf = (jar) => ({ x: jar.x, y: (jar.top + jar.bottom) / 2 });
