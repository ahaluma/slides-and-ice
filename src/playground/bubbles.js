import { shapeOf, COLORS } from './symbols.js';

/**
 * The bubbles, the third game of the playground, for the child alone: bubbles hang from the top of
 * the table; the child shoots one up from below, and where three or more of a kind touch, they pop.
 * What then hangs on nothing falls down. When no bubble is left, the game is won.
 *
 * The game cannot be lost, and no child gets stuck in it:
 *
 * - Nothing moves down and there is no clock and no last bubble.
 * - A bubble that would hang too low (`keep` rows) and pops nothing bursts instead of staying.
 * - The child holds two bubbles, the loaded one and the next, and may swap them. Whenever some kind
 *   can pop something from where the child shoots, one of the two is of such a kind.
 * - After `RAINBOW_AFTER` shots in a row that popped nothing the rainbow bubble comes: it pops
 *   whatever it touches, with everything of the same kind around it. If it touches nothing, it flies
 *   on to the nearest bubble, so every rainbow makes the board smaller.
 *
 * - After `TIDY_AFTER` shots a bubble stays only beside one of its kind; any other bursts. So the
 *   board no longer fills up, and every game ends, however the child shoots.
 *
 * Lengths are in bubbles: a bubble is 1 wide, x goes from 0 to `width`, y down from the top. Rows are
 * packed as honeycomb, every second one half a bubble to the right. Angles are in radians from
 * straight up, to the right positive. Pure: randomness only from `rng`.
 *
 * - Level 1: 3 kinds, 3 rows of big bubbles, many of a kind side by side.
 * - Level 2: 4 kinds, 4 rows.
 * - Level 3: 4 kinds, 5 rows of smaller bubbles, well mixed; the line of the shot ends at the first
 *   wall (`line`), so the child has to think where it goes on.
 */
export const BUBBLES_LEVELS = [
  { kinds: 3, cols: 10, rows: 3, keep: 5, clump: 0.6, help: 0.85, line: 'whole' },
  { kinds: 4, cols: 11, rows: 4, keep: 6, clump: 0.45, help: 0.75, line: 'whole' },
  { kinds: 4, cols: 13, rows: 5, keep: 7, clump: 0.3, help: 0.6, line: 'wall' },
];

/** What a bubble can be: a colour and a shape that always go together, so no child needs the colour. */
export const KINDS = ['heart', 'square', 'triangle', 'star'].map((shape, i) => shapeOf(shape, COLORS[i]));
export const RAINBOW = 'rainbow';
export const RAINBOW_AFTER = 3;
export const TIDY_AFTER = 25;
export const POP = 3; // so many of a kind pop
export const ROW = Math.sqrt(3) / 2; // from one row to the next
export const MAX_ANGLE = (78 * Math.PI) / 180;

const TOUCH = 0.88; // a flying bubble slips through a gap a little narrower than itself
const SWEEP = 90; // so many directions are tried to know what the child can reach

export const widthOf = (cols) => cols + 0.5;
/** The middle of a cell. */
export const cellAt = (row, col) => ({ x: col + 0.5 + (row % 2) * 0.5, y: row * ROW + 0.5 });

/** The cells around a cell, also those outside the table. */
export function around(row, col) {
  const side = row % 2 ? 0 : -1;
  return [
    [row, col - 1],
    [row, col + 1],
    [row - 1, col + side],
    [row - 1, col + side + 1],
    [row + 1, col + side],
    [row + 1, col + side + 1],
  ].map(([r, c]) => ({ row: r, col: c }));
}

/** The bubbles of a new game: rows of kind indexes (into KINDS). Every kind of the game hangs somewhere. */
export function dealBubbles(level, rng) {
  const plan = BUBBLES_LEVELS[level - 1];
  const kinds = rng.shuffle(KINDS.map((_, i) => i)).slice(0, plan.kinds);
  const rows = [];
  for (let row = 0; row < plan.rows; row++) {
    rows.push([]);
    for (let col = 0; col < plan.cols; col++) {
      const near = around(row, col)
        .map((n) => rows[n.row]?.[n.col])
        .filter((k) => k !== undefined);
      rows[row].push(near.length && rng.next() < plan.clump ? rng.pick(near) : rng.pick(kinds));
    }
  }
  kinds.forEach((kind, i) => {
    if (!rows.flat().includes(kind)) rows[plan.rows - 1][i * 2] = kind;
  });
  return { level, kinds, rows };
}

/** One game. `shoot(angle)` plays a shot and says what happened. */
export class Bubbles {
  /** `launchY`: how far below the top the child shoots from (the scene knows its table). */
  constructor(deal, rng, launchY = launchOf(deal.level)) {
    this.plan = BUBBLES_LEVELS[deal.level - 1];
    this.rng = rng;
    this.width = widthOf(this.plan.cols);
    this.start = { x: this.width / 2, y: launchY };
    // One row more than may stay: there a bubble can still pop something.
    this.cells = Array.from({ length: this.plan.keep + 1 }, (_, r) =>
      Array.from({ length: this.plan.cols }, (_, c) => deal.rows[r]?.[c] ?? null),
    );
    this.shots = 0;
    this.misses = 0; // shots in a row that popped nothing
    this.loaded = null;
    this.next = null;
    this.feed();
  }

  kindAt({ row, col }) {
    return this.cells[row]?.[col] ?? null;
  }

  /** Every bubble that hangs: [{ row, col, kind }]. */
  hanging() {
    return this.cells.flatMap((line, row) => line.flatMap((kind, col) => (kind === null ? [] : [{ row, col, kind }])));
  }

  get done() {
    return this.hanging().length === 0;
  }

  /**
   * The way of a shot: { path, bounces, cell }: the points it passes (the start, each wall, the
   * end), and the free cell where it stops.
   */
  trace(angle) {
    const a = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle));
    const bubbles = this.hanging().map((b) => cellAt(b.row, b.col));
    let { x, y } = this.start;
    let dx = Math.sin(a);
    const dy = -Math.cos(a);
    const path = [{ x, y }];
    for (;;) {
      // From wall to wall: the first of the top, the wall and a bubble on the way ends the line.
      const wall = dx > 0 ? (this.width - 0.5 - x) / dx : dx < 0 ? (0.5 - x) / dx : Infinity;
      const top = (0.5 - y) / dy;
      let way = Math.min(wall, top);
      let ends = top <= wall;
      for (const b of bubbles) {
        const along = (b.x - x) * dx + (b.y - y) * dy;
        const aside = (b.x - x) ** 2 + (b.y - y) ** 2 - along ** 2;
        if (along <= 0 || aside >= TOUCH ** 2) continue;
        const hit = Math.max(0, along - Math.sqrt(TOUCH ** 2 - aside));
        if (hit <= way) [way, ends] = [hit, true];
      }
      x = Math.max(0.5, Math.min(this.width - 0.5, x + dx * way));
      y += dy * way;
      path.push({ x, y });
      if (ends) break;
      dx = -dx;
    }
    return { path, bounces: path.length - 2, cell: this.freeCell(x, y) };
  }

  /** The free cell nearest to a point where a bubble can hang: at the top or beside another one. */
  freeCell(x, y) {
    let best = null;
    this.cells.forEach((line, row) => {
      if (Math.abs(cellAt(row, 0).y - y) > 1) return; // too far up or down: it stopped beside its cell
      line.forEach((kind, col) => {
        if (kind !== null) return;
        if (row > 0 && !around(row, col).some((n) => this.kindAt(n) !== null)) return;
        const at = cellAt(row, col);
        const d = Math.hypot(at.x - x, at.y - y);
        if (!best || d < best.d) best = { row, col, d };
      });
    });
    return { row: best.row, col: best.col };
  }

  /** The bubble that hangs nearest to a cell. */
  nearest(cell) {
    const from = cellAt(cell.row, cell.col);
    const far = (b) => Math.hypot(cellAt(b.row, b.col).x - from.x, cellAt(b.row, b.col).y - from.y);
    return this.hanging().reduce((a, b) => (far(b) < far(a) ? b : a));
  }

  /** The bubbles of `kind` that hang together with a cell, the cell itself first. */
  group(cell, kind) {
    const found = [cell];
    const known = new Set([`${cell.row},${cell.col}`]);
    for (const at of found)
      for (const n of around(at.row, at.col)) {
        const key = `${n.row},${n.col}`;
        if (known.has(key) || this.kindAt(n) !== kind) continue;
        known.add(key);
        found.push(n);
      }
    return found;
  }

  /** What pops when a bubble of `kind` stops at a cell, without that bubble itself. */
  pops(cell, kind) {
    if (kind !== RAINBOW) {
      const group = this.group(cell, kind);
      return group.length >= POP ? group.slice(1) : [];
    }
    const all = new Map();
    for (const n of around(cell.row, cell.col))
      if (this.kindAt(n) !== null) for (const b of this.group(n, this.kindAt(n))) all.set(`${b.row},${b.col}`, b);
    return [...all.values()];
  }

  /** The bubbles that hang on nothing: no way from bubble to bubble leads up to the top. */
  loose() {
    const held = new Set();
    const queue = this.hanging().filter((b) => b.row === 0);
    for (const b of queue) held.add(`${b.row},${b.col}`);
    for (const b of queue)
      for (const n of around(b.row, b.col)) {
        const key = `${n.row},${n.col}`;
        if (held.has(key) || this.kindAt(n) === null) continue;
        held.add(key);
        queue.push(n);
      }
    return this.hanging().filter((b) => !held.has(`${b.row},${b.col}`));
  }

  /**
   * Shoots the loaded bubble. Returns { kind, path, cell, result, popped, dropped }: `result` is
   * 'pop', 'stay' (it hangs now) or 'burst' (it would hang too low, or alone late in a game). `popped` and `dropped` are the bubbles that go, without the one that was shot.
   */
  shoot(angle) {
    const kind = this.loaded;
    const { path, cell } = this.trace(angle);
    let popped = this.pops(cell, kind);
    if (kind === RAINBOW && !popped.length) {
      const near = this.nearest(cell);
      path.push(cellAt(near.row, near.col));
      popped = this.group(near, near.kind);
    }
    for (const b of popped) this.cells[b.row][b.col] = null;
    const dropped = popped.length ? this.loose() : [];
    for (const b of dropped) this.cells[b.row][b.col] = null;
    const tidy = this.shots >= TIDY_AFTER && this.group(cell, kind).length === 1;
    const stays = !popped.length && !tidy && cell.row < this.plan.keep;
    if (stays) this.cells[cell.row][cell.col] = kind;
    this.shots += 1;
    this.misses = popped.length ? 0 : this.misses + 1;
    this.loaded = this.next;
    this.next = null;
    this.feed();
    return { kind, path, cell, result: popped.length ? 'pop' : stays ? 'stay' : 'burst', popped, dropped };
  }

  /** The loaded bubble and the next one change places. */
  swap() {
    [this.loaded, this.next] = [this.next, this.loaded];
  }

  /** The kinds that can pop something now, from where the child shoots. */
  useful() {
    const present = [...new Set(this.hanging().map((b) => b.kind))];
    const cells = new Map();
    for (let i = 0; i <= SWEEP; i++) {
      const { cell } = this.trace(-MAX_ANGLE + (2 * MAX_ANGLE * i) / SWEEP);
      cells.set(`${cell.row},${cell.col}`, cell);
    }
    return present.filter((kind) => [...cells.values()].some((cell) => this.pops(cell, kind).length));
  }

  /** Fills the child's two bubbles: only kinds that still hang, and a useful one among them. */
  feed() {
    const present = [...new Set(this.hanging().map((b) => b.kind))];
    if (!present.length) {
      this.loaded = this.next = null;
      return;
    }
    const useful = this.useful();
    const draw = () => this.rng.pick(useful.length && this.rng.next() < this.plan.help ? useful : present);
    const good = (kind) => kind === RAINBOW || useful.includes(kind);
    const fits = (kind) => kind === RAINBOW || present.includes(kind);
    if (!fits(this.loaded)) this.loaded = draw();
    if (!fits(this.next)) this.next = draw();
    if (useful.length && !good(this.loaded) && !good(this.next)) this.next = this.rng.pick(useful);
    if (this.misses >= RAINBOW_AFTER && this.next !== RAINBOW) this.loaded = RAINBOW;
  }
}

/** The table of the scene in pixels: the field, and how far above its bottom edge the child shoots. */
export const FIELD = { x: 216, y: 92, width: 848, height: 568, launch: 62 };
/** How wide a bubble is on the table, in pixels. */
export const sizeOf = (level) => FIELD.width / widthOf(BUBBLES_LEVELS[level - 1].cols);
export const launchOf = (level) => (FIELD.height - FIELD.launch) / sizeOf(level);
