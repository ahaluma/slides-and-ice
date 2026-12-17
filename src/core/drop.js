/** Drop targets for dragging things onto places. Pure, so it is tested without Phaser. */

/**
 * A drop target: `{ id, ...data, hit(x, y) }`, where `hit` returns the distance to the target's
 * centre when the point is inside, or null. Build them with `target.circle` and `target.box`;
 * the centre and size are read at drop time, so targets on a moving seesaw still work.
 */
export const target = {
  /** Inside a circle around `centre()`. */
  circle(id, centre, r, data = {}) {
    return {
      id,
      ...data,
      hit(x, y) {
        const c = centre();
        const d = Math.hypot(x - c.x, y - c.y);
        return d < r ? d : null;
      },
    };
  },
  /** Inside a box `{ x, y, w, h }` (centre and size) from `box()`. */
  box(id, box, data = {}) {
    return {
      id,
      ...data,
      hit(x, y) {
        const b = box();
        const inside = Math.abs(x - b.x) < b.w / 2 && Math.abs(y - b.y) < b.h / 2;
        return inside ? Math.hypot(x - b.x, y - b.y) : null;
      },
    };
  },
};

/** The nearest target that contains the point, or null. Pure, so it is tested without Phaser. */
export function findTarget(targets, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const t of targets) {
    const d = t.hit(x, y);
    if (d != null && d < bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}

/**
 * What a finger takes: the thing whose middle is nearest to the touch, within `reach`, or null.
 * Not the one that happens to lie on top: where things lie close, a touch beside the one meant
 * would otherwise take its neighbour. `things` are { x, y, ... }.
 */
export function nearest(things, x, y, reach) {
  let best = null;
  let bestD = reach;
  for (const t of things) {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}

/**
 * The rule for every place with more than one target: no target lies on the way to another one.
 * For each thing to take (`sources`, { x, y }) and each target (`targets`, { x, y }, the point the
 * child aims at), the straight way is walked in small steps, and `catchAt(x, y)` (the target that
 * would take a thing let go there: its index, or -1 or null for none) must never name another
 * target on the way. Returns the ways that break the rule: [{ source, target, crosses }]. Pure.
 */
export function crossedWays(sources, targets, catchAt, steps = 200) {
  const out = [];
  sources.forEach((s, si) =>
    targets.forEach((t, ti) => {
      const crosses = new Set();
      for (let k = 0; k <= steps; k++) {
        const c = catchAt(s.x + ((t.x - s.x) * k) / steps, s.y + ((t.y - s.y) * k) / steps);
        if (c != null && c >= 0 && c !== ti) crosses.add(c);
      }
      if (crosses.size) out.push({ source: si, target: ti, crosses: [...crosses] });
    }),
  );
  return out;
}
