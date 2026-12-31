import { RIVER } from './generator.js';

/**
 * Where the things of a mission are on the map, in world pixels. Pure geometry, so the map view
 * and the tests agree on it: places, the curved ways between them, rivers, and the frame around
 * everything.
 */
export const UNIT = 170; // world pixels per grid unit of the generator
const STEP = 8; // distance between the points of a way, in pixels

/**
 * The mission as the map shows it. The generator lays a round from left to right; on a screen held
 * upright (`upright`) it is turned a quarter, so the start is at the top and the shop at the bottom.
 * The turn keeps every length and bend, and the round itself (what is open, what comes next) still
 * goes by the mission.
 */
export function layOut(mission, upright = false) {
  if (!upright) return mission;
  return { ...mission, nodes: mission.nodes.map((n) => ({ ...n, ...turnPoint(n, true) })) };
}

/** Where a point of the map lies after the device was turned: `upright` says how it is held now. */
export const turnPoint = ({ x, y }, upright) => (upright ? { x: 0 - y, y: x } : { x: y, y: 0 - x });

export function placeOf(node) {
  return { x: node.x * UNIT, y: node.y * UNIT };
}

/** A small number from an id, the same every time, so a way keeps its bend. */
function bendOf(id) {
  let h = 7;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return (h / 997 - 0.5) * 0.3;
}

/**
 * The points of a way from its `from` place to its `to` place. Paths bend a little; a bridge is
 * straight, so the river runs square under it.
 */
export function wayPoints(mission, edge) {
  const byId = Object.fromEntries(mission.nodes.map((n) => [n.id, n]));
  const a = placeOf(byId[edge.from]);
  const b = placeOf(byId[edge.to]);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const bend = edge.type === 'bridge' ? 0 : bendOf(edge.id) * len;
  const c = { x: (a.x + b.x) / 2 - ((b.y - a.y) / len) * bend, y: (a.y + b.y) / 2 + ((b.x - a.x) / len) * bend };
  const n = Math.max(2, Math.ceil(len / STEP));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
  });
}

/** The points to walk along a route of node ids, in order. */
export function routePoints(mission, path) {
  const points = [];
  for (let i = 1; i < path.length; i++) {
    const edge = mission.edges.find(
      (e) => (e.from === path[i - 1] && e.to === path[i]) || (e.to === path[i - 1] && e.from === path[i]),
    );
    const way = wayPoints(mission, edge);
    if (edge.from !== path[i - 1]) way.reverse();
    points.push(...(points.length ? way.slice(1) : way));
  }
  return points;
}

export function lengthOf(points) {
  let sum = 0;
  for (let i = 1; i < points.length; i++)
    sum += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return sum;
}

/** The point `distance` pixels along the points (clamped to both ends), with the direction there. */
export function pointAt(points, distance) {
  let left = Math.max(0, distance);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= d && d > 0)
      return {
        x: a.x + ((b.x - a.x) * left) / d,
        y: a.y + ((b.y - a.y) * left) / d,
        dx: (b.x - a.x) / d,
        dy: (b.y - a.y) / d,
      };
    left -= d;
  }
  const last = points[points.length - 1];
  const prev = points[points.length - 2] ?? last;
  const d = Math.hypot(last.x - prev.x, last.y - prev.y) || 1;
  return { x: last.x, y: last.y, dx: (last.x - prev.x) / d, dy: (last.y - prev.y) / d };
}

/**
 * The river under a bridge: it crosses the middle of the bridge at a right angle.
 * Returns { x, y, angle, from, to, width }: the middle, the angle of the bridge, the two ends
 * of the river and how wide it is.
 */
export function riverOf(mission, bridge) {
  const byId = Object.fromEntries(mission.nodes.map((n) => [n.id, n]));
  const a = placeOf(byId[bridge.from]);
  const b = placeOf(byId[bridge.to]);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const dir = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const half = RIVER.half * UNIT;
  return {
    ...mid,
    angle: Math.atan2(dir.y, dir.x),
    from: { x: mid.x + dir.y * half, y: mid.y - dir.x * half },
    to: { x: mid.x - dir.y * half, y: mid.y + dir.x * half },
    width: RIVER.width * UNIT,
  };
}

/** The frame around all places: { x, y, width, height } with room for what stands on them. */
export function frameOf(mission, margin = { x: 250, top: 300, bottom: 190 }) {
  const places = mission.nodes.map(placeOf);
  for (const e of mission.edges.filter((x) => x.type === 'bridge')) {
    const r = riverOf(mission, e);
    places.push(r.from, r.to);
  }
  const xs = places.map((p) => p.x);
  const ys = places.map((p) => p.y);
  const x = Math.min(...xs) - margin.x;
  const y = Math.min(...ys) - margin.top;
  return { x, y, width: Math.max(...xs) + margin.x - x, height: Math.max(...ys) + margin.bottom - y };
}

export const MIN_ZOOM = 0.5; // smaller than this, a village is too small for a child's finger
export const MAX_ZOOM = 1.15;

/**
 * How the camera shows a frame on a screen of `width` x `height`: `zoom`, and `bounds`, the
 * part of the world the camera may show. A small round fits the screen as a whole. A big round
 * would get tiny, so the camera stays at the smallest zoom (`least`) and follows the child (`follows`).
 */
export function viewOf(frame, width, height, least = MIN_ZOOM) {
  const fit = Math.min(width / frame.width, height / frame.height);
  const zoom = Math.min(MAX_ZOOM, Math.max(least, fit));
  // The bounds are never smaller than the screen, so a small frame sits in the middle.
  const w = Math.max(frame.width, width / zoom);
  const h = Math.max(frame.height, height / zoom);
  const bounds = { x: frame.x - (w - frame.width) / 2, y: frame.y - (h - frame.height) / 2, width: w, height: h };
  return { zoom, bounds, follows: fit < least };
}

/** How close a point is to the nearest way, place or river (for placing trees and flowers). */
export function clearance(mission, p, ways) {
  let min = Infinity;
  for (const way of ways)
    for (let i = 0; i < way.length; i += 3) min = Math.min(min, Math.hypot(way[i].x - p.x, way[i].y - p.y));
  for (const e of mission.edges.filter((x) => x.type === 'bridge')) {
    const r = riverOf(mission, e);
    for (let t = 0; t <= 1; t += 0.1)
      min = Math.min(
        min,
        Math.hypot(r.from.x + (r.to.x - r.from.x) * t - p.x, r.from.y + (r.to.y - r.from.y) * t - p.y) - r.width / 2,
      );
  }
  return min;
}
