/**
 * How long the question gate's sheets wait without a tap before it helps, for each child from its own
 * answers: help comes when the child takes clearly longer than it usually does.
 *
 * There is no study that gives one right number for this. Research on wait time in class
 * (Rowe) shows that children answer more often and better when the adult waits at least 3 to 5
 * seconds; young children who count need longer. So: twice the child's usual time to the first
 * tap (the median of its last sheets), never under 6 and never over 15 seconds. Until there are
 * enough sheets (and for a guest), 9 seconds, as in the game.
 */
export const PACE = { start: 9000, min: 6000, max: 15000, factor: 2, sheets: 20, enough: 5 };

/** The times to the first tap of the last practice sheets, oldest first. */
export function firstTaps(learner) {
  return (learner?.history ?? [])
    .filter((h) => (h.obstacle === 'station' || h.obstacle === 'blatt') && Number.isFinite(h.ms) && h.ms >= 0)
    .slice(-PACE.sheets)
    .map((h) => h.ms);
}

/** Milliseconds without a tap before the help climbs one step. */
export function idleFor(learner) {
  const ms = firstTaps(learner);
  if (ms.length < PACE.enough) return PACE.start;
  const sorted = [...ms].sort((a, b) => a - b);
  const mid = sorted.length / 2;
  const median = sorted.length % 2 ? sorted[Math.floor(mid)] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Math.round(Math.min(PACE.max, Math.max(PACE.min, median * PACE.factor)) / 500) * 500;
}
