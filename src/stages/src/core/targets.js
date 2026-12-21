// Places to drag a thing to, as boxes { x, y, w, h } on the stage. Pure, so it is tested without a page.
//
// The rule for every stage with more than one place: no place lies on the way to another one. A thing let go
// a little early on its way must not land in a place it was not meant for. So with one place, the place pulls
// from a generous distance (MAGNET); with several, only from close by (NEAR), and the stages put the thing to
// take where no straight way to a place crosses another place (`crossedWays`).

export const MAGNET = 110;
export const NEAR = 24;

/** How far the places pull a thing let go near them: far for a single place, close for several. */
export const pullOf = (targets) => ((targets?.length ?? 0) > 1 ? NEAR : MAGNET);

/** The distance from p to the box r (0 inside it). */
export const distanceTo = (r, p) =>
  Math.hypot(Math.max(r.x - p.x, 0, p.x - r.x - r.w), Math.max(r.y - p.y, 0, p.y - r.y - r.h));

/** The place nearest to p within m, as its index, or null. */
export function targetAt(targets, p, m) {
  let best = null,
    bd = Infinity;
  (targets ?? []).forEach((r, i) => {
    const d = distanceTo(r, p);
    if (d <= m && d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}

/**
 * The straight ways from `from` (a point) to the middle of each place that pass another place on the way,
 * with the pull the stage uses: [{ target, crosses }]. Empty when the rule holds.
 */
export function crossedWays(from, targets, m = pullOf(targets)) {
  const out = [];
  targets.forEach((t, ti) => {
    const to = { x: t.x + t.w / 2, y: t.y + t.h / 2 };
    const crosses = new Set();
    for (let k = 0; k <= 200; k++) {
      const q = targetAt(
        targets,
        { x: from.x + ((to.x - from.x) * k) / 200, y: from.y + ((to.y - from.y) * k) / 200 },
        m,
      );
      if (q !== null && q !== ti) crosses.add(q);
    }
    if (crosses.size) out.push({ target: ti, crosses: [...crosses] });
  });
  return out;
}
