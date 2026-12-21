/**
 * Learning progress per skill for the parent page: the last tasks of one skill, oldest first,
 * each with the level it was played at and how it went.
 *
 * outcome: 'alone' (solved without help), 'hint' (solved after help level 1),
 *          'help' (solved after help level 2 or 3), 'left' (the child took another way)
 */
export function skillProgress(history, skillId, limit = 20) {
  return history
    .filter((r) => r.skill === skillId)
    .slice(-limit)
    .map((r) => ({
      level: r.difficulty ?? 1,
      mistakes: r.mistakes ?? 0,
      at: r.at ?? null,
      outcome: !r.solved ? 'left' : !r.maxHelp ? 'alone' : r.maxHelp === 1 ? 'hint' : 'help',
    }));
}

/** Share of the last tasks solved without help, 0 to 1, or null without tasks. */
export function aloneShare(points) {
  if (!points.length) return null;
  return points.filter((p) => p.outcome === 'alone').length / points.length;
}

/**
 * Which way the child takes at a choice, over the last `limit` choices: the short way with the
 * harder task, or the detour with the easier ones. Many detours tell that the short task is
 * still too hard, or that the child does not want to risk it.
 */
export function routeChoices(history, limit = 10) {
  const last = history.filter((r) => r.route).slice(-limit);
  return {
    short: last.filter((r) => r.route === 'short').length,
    detour: last.filter((r) => r.route === 'detour').length,
  };
}
