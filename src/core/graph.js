/**
 * The path network of a mission.
 *
 * Nodes: { id, type: 'start'|'goal'|'village'|'crossing'|'junction'|'playground', x, y, obstacles? }
 * Edges: { id, from, to, type: 'path'|'bridge', length, requires: [taskId], obstacle? }
 * Obstacle: { id, kind, taskId, reward, slide }
 *
 * An edge is open when every task in `requires` is solved. A bridge requires the task of its
 * own obstacle; every way to or from a village requires the tasks of the village's obstacles, so
 * no way leads past a village that is not solved. Edges work in both directions and stay open
 * once solved.
 */
export class Graph {
  constructor({ nodes, edges }) {
    this.nodes = new Map(nodes.map((n) => [n.id, n]));
    this.edges = edges;
    // Tasks that stand in a place: each way in or out of the place requires them.
    this.placeTasks = new Set(nodes.flatMap((n) => (n.obstacles ?? []).map((o) => o.taskId)));
  }

  node(id) {
    return this.nodes.get(id);
  }

  edgesOf(id) {
    return this.edges.filter((e) => e.from === id || e.to === id);
  }

  other(edge, id) {
    return edge.from === id ? edge.to : edge.from;
  }

  edgeBetween(a, b) {
    return this.edges.find((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a));
  }

  /** Length of a route given as node ids. */
  pathLength(path) {
    return path.slice(1).reduce((sum, id, i) => sum + this.edgeBetween(path[i], id).length, 0);
  }

  /** What the unsolved tasks on a way cost a route: half for a task of a place, whole for a bridge. */
  lockedCost(edge, solved, cost = 1000) {
    return (edge.requires ?? []).reduce((sum, t) => sum + (solved.has(t) ? 0 : this.placeTasks.has(t) ? cost / 2 : cost), 0);
  }

  isOpen(edge, solved) {
    return (edge.requires ?? []).every((t) => solved.has(t));
  }

  /**
   * Shortest route from `from` to `to`.
   * Locked edges are allowed but cost a lot, so an open route is preferred: each unsolved task
   * on a way costs `lockedCost`, a task of a place half of it on the way in and half on the way
   * out. So a route through a closed place costs as much as one bridge, and the cheapest route
   * is the one with the fewest tasks.
   * `avoidTask` makes every edge that requires that task impassable.
   * `open` is a set of edge ids that are open whatever they require (the way the child came
   * into a village it has not solved yet: it can always go back out).
   * Returns a list of node ids, or null.
   */
  findPath(from, to, { solved = new Set(), avoidTask = null, lockedCost = 1000, open = null } = {}) {
    const dist = new Map([[from, 0]]);
    const prev = new Map();
    const queue = new Set([from]);
    while (queue.size) {
      let cur = null;
      for (const id of queue) if (cur === null || dist.get(id) < dist.get(cur)) cur = id;
      queue.delete(cur);
      if (cur === to) break;
      for (const e of this.edgesOf(cur)) {
        const free = open?.has(e.id);
        if (avoidTask && !free && (e.requires ?? []).includes(avoidTask)) continue;
        const nxt = this.other(e, cur);
        const cost = dist.get(cur) + e.length + (free ? 0 : this.lockedCost(e, solved, lockedCost));
        if (!dist.has(nxt) || cost < dist.get(nxt)) {
          dist.set(nxt, cost);
          prev.set(nxt, cur);
          queue.add(nxt);
        }
      }
    }
    if (!dist.has(to)) return null;
    const path = [to];
    while (path[0] !== from) path.unshift(prev.get(path[0]));
    return path;
  }

  /**
   * The way home is free: a path from `from` to `to` on which every way is open and no place
   * still has an unsolved task. Returns that path, or null.
   */
  freePath(from, to, solved) {
    const path = this.findPath(from, to, { solved });
    if (!path) return null;
    const { walk } = this.walkable(path, solved);
    if (walk.length !== path.length) return null;
    const blocked = path.some((id) => this.openObstacle(id, solved));
    return blocked ? null : path;
  }

  /** The first obstacle of a node that is not solved yet, or null. */
  openObstacle(id, solved) {
    return this.node(id)?.obstacles?.find((o) => !solved.has(o.taskId)) ?? null;
  }

  /**
   * Splits a route at the first locked edge.
   * Returns { walk: node ids that can be walked, blockedBy: edge or null }.
   */
  walkable(path, solved, open = null) {
    const walk = [path[0]];
    for (let i = 1; i < path.length; i++) {
      const e = this.edgeBetween(path[i - 1], path[i]);
      if (!open?.has(e.id) && !this.isOpen(e, solved)) return { walk, blockedBy: e };
      walk.push(path[i]);
    }
    return { walk, blockedBy: null };
  }
}
