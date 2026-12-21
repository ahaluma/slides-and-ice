/**
 * How an amount is laid out as a picture. The arrangement changes with the level, so a child
 * learns to see an amount at a glance and not only to count it off:
 *
 * - `row`:       one line, the easiest to count off (up to 5)
 * - `dice`:      the picture of a die (1 to 6)
 * - `fives`:     rows of five, the five and ten that later sums are built on
 * - `scattered`: no order at all, the child has to keep track itself
 *
 * A layout that cannot show an amount (a die has no 7) falls back to rows of five.
 * Spots are centres in units of one ball: neighbours are at least GAP apart and the whole
 * picture is centred on 0, 0. The view scales it.
 */
export const LAYOUTS = ['row', 'dice', 'fives', 'scattered'];
export const GAP = 1.25;

const DICE = {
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
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ],
};

export function arrange(n, layout = 'row', rng = null) {
  if (n <= 0) return [];
  if (layout === 'row' && n <= 5) return centred(Array.from({ length: n }, (_, i) => ({ x: i * GAP, y: 0 })));
  if (layout === 'dice' && DICE[n]) return DICE[n].map(([x, y]) => ({ x: x * GAP, y: y * GAP }));
  if (layout === 'scattered' && rng) return scattered(n, rng);
  return centred(Array.from({ length: n }, (_, i) => ({ x: (i % 5) * GAP, y: Math.floor(i / 5) * GAP })));
}

/** Half width and half height of a layout, measured to the ball centres. */
export function extent(spots) {
  return { x: Math.max(0, ...spots.map((s) => Math.abs(s.x))), y: Math.max(0, ...spots.map((s) => Math.abs(s.y))) };
}

function centred(spots) {
  const xs = spots.map((s) => s.x);
  const ys = spots.map((s) => s.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return spots.map((s) => ({ x: s.x - cx, y: s.y - cy }));
}

/** Random places in a box that grows with the amount; no two balls touch. */
function scattered(n, rng) {
  const cols = Math.max(3, Math.ceil(Math.sqrt(n * 2)));
  const rows = Math.max(2, Math.ceil((n * 1.6) / cols));
  const w = cols * GAP;
  const h = rows * GAP;
  const spots = [];
  for (let tries = 0; spots.length < n && tries < 2000; tries++) {
    const p = { x: rng.range(0, w), y: rng.range(0, h) };
    if (spots.every((s) => Math.hypot(s.x - p.x, s.y - p.y) >= GAP * 0.92)) spots.push(p);
  }
  // A very unlucky run: fill up from a grid, which always fits.
  for (let i = 0; spots.length < n; i++) {
    const p = { x: (i % cols) * GAP, y: Math.floor(i / cols) * GAP };
    if (spots.every((s) => Math.hypot(s.x - p.x, s.y - p.y) >= GAP * 0.92)) spots.push(p);
  }
  return centred(spots);
}
