/**
 * What a child learns at each obstacle, for the parent area: one entry per automat and bridge
 * with the skills its task types train, automats first, then bridges. Built from the catalog, so
 * a new obstacle or task type shows up by itself. The magic machine is a tool, not a skill of the
 * tree, and has its own entry on the page.
 */
export function obstacleSkills(catalog, skills) {
  const list = [];
  for (const at of ['node', 'bridge']) {
    for (const [kind, o] of Object.entries(catalog.obstacles)) {
      if (o.at !== at) continue;
      const trained = catalog
        .taskTypes()
        .filter((type) => type.obstacles.includes(kind))
        .flatMap((type) => type.skills);
      list.push({ kind, at, skills: [...new Set(trained)].filter((id) => skills[id] && !skills[id].tool) });
    }
  }
  return list;
}
