import { describe, it, expect } from 'vitest';
import {
  UNIT,
  layOut,
  turnPoint,
  placeOf,
  wayPoints,
  routePoints,
  lengthOf,
  pointAt,
  riverOf,
  frameOf,
  viewOf,
  clearance,
  MIN_ZOOM,
} from '../src/core/maplayout.js';
import { generateMission } from '../src/core/generator.js';
import { createLearner, dayNumber } from '../src/core/learner.js';
import { Graph } from '../src/core/graph.js';
import { content } from '../src/content.js';

const { template, regions, catalog, skills } = content;
const DAY = dayNumber(new Date(2026, 0, 10));
const missionOf = (missions, seed) => {
  const learner = createLearner(skills);
  learner.missionsCompleted = missions;
  learner.stamina.size = missions >= 12 ? 4 : missions >= 7 ? 3 : missions >= 4 ? 2 : 1;
  learner.skills.sort.level = 2; // the bridges of the first branches are open
  return generateMission({ template, regions, learner, catalog, skills, seed, age: 6, day: DAY });
};
/** Missions of every size the generator makes, many seeds each. */
const MISSIONS = [0, 1, 2, 4, 7, 12].flatMap((missions) =>
  Array.from({ length: 40 }, (_, i) => missionOf(missions, i + 1)),
);
const near = (a, b, room = 0.01) => Math.hypot(a.x - b.x, a.y - b.y) <= room;

describe('ways on the map', () => {
  it('every way starts and ends exactly on its two places', () => {
    for (const m of MISSIONS) {
      const byId = Object.fromEntries(m.nodes.map((n) => [n.id, n]));
      for (const e of m.edges) {
        const way = wayPoints(m, e);
        expect(near(way[0], placeOf(byId[e.from]))).toBe(true);
        expect(near(way.at(-1), placeOf(byId[e.to]))).toBe(true);
      }
    }
  });

  it('a way has no jumps: its points lie close together', () => {
    for (const m of MISSIONS) {
      for (const e of m.edges) {
        const way = wayPoints(m, e);
        for (let i = 1; i < way.length; i++)
          expect(Math.hypot(way[i].x - way[i - 1].x, way[i].y - way[i - 1].y)).toBeLessThan(20);
      }
    }
  });

  it('a bridge is straight, a path may bend', () => {
    for (const m of MISSIONS) {
      for (const e of m.edges.filter((x) => x.type === 'bridge')) {
        const way = wayPoints(m, e);
        expect(lengthOf(way)).toBeCloseTo(Math.hypot(way.at(-1).x - way[0].x, way.at(-1).y - way[0].y), 3);
      }
    }
  });

  it('the same way has the same shape every time', () => {
    const m = MISSIONS[50];
    expect(wayPoints(m, m.edges[0])).toEqual(wayPoints(m, m.edges[0]));
  });

  it('a route runs through its places in order, forwards and backwards, without a jump', () => {
    for (const m of MISSIONS) {
      const byId = Object.fromEntries(m.nodes.map((n) => [n.id, n]));
      const everything = new Set(
        m.nodes
          .flatMap((n) => (n.obstacles ?? []).map((o) => o.taskId))
          .concat(m.edges.filter((e) => e.obstacle).map((e) => e.obstacle.taskId)),
      );
      const path = new Graph(m).findPath(m.start, m.goal, { solved: everything });
      for (const route of [path, [...path].reverse()]) {
        const points = routePoints(m, route);
        expect(near(points[0], placeOf(byId[route[0]]))).toBe(true);
        expect(near(points.at(-1), placeOf(byId[route.at(-1)]))).toBe(true);
        for (let i = 1; i < points.length; i++)
          expect(Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)).toBeLessThan(20);
        let from = 0;
        for (const id of route) {
          const at = points.findIndex((p, i) => i >= from && near(p, placeOf(byId[id])));
          expect(at, `route passes ${id}`).toBeGreaterThanOrEqual(from);
          from = at;
        }
      }
    }
  });
});

describe('the map held upright', () => {
  it('runs from the start at the top to the shop at the bottom', () => {
    for (const m of MISSIONS) {
      const map = layOut(m, true);
      const at = (id) => placeOf(map.nodes.find((n) => n.id === id));
      for (const n of map.nodes) {
        expect(placeOf(n).y).toBeGreaterThanOrEqual(at(m.start).y);
        expect(placeOf(n).y).toBeLessThanOrEqual(at(m.goal).y);
      }
      expect(at(m.goal).y - at(m.start).y).toBeGreaterThan(Math.abs(at(m.goal).x - at(m.start).x) * 3);
    }
  });

  it('is the same map turned a quarter: a way, its bend and a river turn with it, and back', () => {
    for (const m of MISSIONS) {
      const map = layOut(m, true);
      for (const [i, e] of m.edges.entries()) {
        const way = wayPoints(m, e);
        const turned = wayPoints(map, map.edges[i]);
        way.forEach((p, k) => expect(near(turnPoint(p, true), turned[k])).toBe(true));
        turned.forEach((p, k) => expect(near(turnPoint(p, false), way[k])).toBe(true));
        if (e.type === 'bridge') expect(near(turnPoint(riverOf(m, e).from, true), riverOf(map, e).from)).toBe(true);
      }
    }
  });

  it('leaves the mission as it is', () => {
    const m = MISSIONS[60];
    const before = JSON.stringify(m);
    layOut(m, true);
    expect(JSON.stringify(m)).toBe(before);
    expect(layOut(m)).toBe(m);
  });
});

describe('walking along points', () => {
  const line = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 50 },
  ];

  it('measures the length', () => {
    expect(lengthOf(line)).toBe(150);
    expect(lengthOf([line[0]])).toBe(0);
  });

  it('finds the point at a distance, with the direction there', () => {
    expect(pointAt(line, 40)).toMatchObject({ x: 40, y: 0, dx: 1, dy: 0 });
    expect(pointAt(line, 120)).toMatchObject({ x: 100, y: 20, dx: 0, dy: 1 });
  });

  it('stays on the way before the start and after the end', () => {
    expect(pointAt(line, -30)).toMatchObject({ x: 0, y: 0 });
    expect(pointAt(line, 999)).toMatchObject({ x: 100, y: 50, dx: 0, dy: 1 });
    expect(pointAt([{ x: 5, y: 5 }], 10)).toMatchObject({ x: 5, y: 5 });
  });
});

describe('rivers and the frame', () => {
  it('a river crosses the middle of its bridge at a right angle', () => {
    let seen = 0;
    for (const m of MISSIONS) {
      const byId = Object.fromEntries(m.nodes.map((n) => [n.id, n]));
      for (const e of m.edges.filter((x) => x.type === 'bridge')) {
        seen += 1;
        const r = riverOf(m, e);
        const a = placeOf(byId[e.from]);
        const b = placeOf(byId[e.to]);
        expect(near(r, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })).toBe(true);
        const dot = (b.x - a.x) * (r.to.x - r.from.x) + (b.y - a.y) * (r.to.y - r.from.y);
        expect(Math.abs(dot)).toBeLessThan(0.001);
        expect(r.width).toBeLessThan(Math.hypot(b.x - a.x, b.y - a.y));
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  it('no path runs through a river: only the bridge crosses the water', () => {
    for (const m of MISSIONS) {
      for (const bridge of m.edges.filter((x) => x.type === 'bridge')) {
        const r = riverOf(m, bridge);
        const along = Math.hypot(r.to.x - r.from.x, r.to.y - r.from.y);
        const ux = (r.to.x - r.from.x) / along;
        const uy = (r.to.y - r.from.y) / along;
        for (const e of m.edges.filter((x) => x !== bridge)) {
          for (const p of wayPoints(m, e)) {
            const t = (p.x - r.from.x) * ux + (p.y - r.from.y) * uy;
            const off = Math.abs((p.x - r.from.x) * uy - (p.y - r.from.y) * ux);
            expect(
              t > 0 && t < along && off < r.width / 2,
              `seed ${m.seed}: way ${e.id} in the river of ${bridge.id}`,
            ).toBe(false);
          }
        }
      }
    }
  });

  it('the frame holds every place, way and river end, with room around', () => {
    for (const m of MISSIONS) {
      const f = frameOf(m);
      const inside = (p, room) =>
        p.x >= f.x + room && p.x <= f.x + f.width - room && p.y >= f.y + room && p.y <= f.y + f.height - room;
      for (const n of m.nodes) expect(inside(placeOf(n), 180)).toBe(true);
      for (const e of m.edges)
        for (const p of wayPoints(m, e))
          expect(inside(p, 60), `seed ${m.seed}: way ${e.id} leaves the frame`).toBe(true);
    }
  });

  it('a small round shows as a whole, in the middle of the screen', () => {
    for (const m of MISSIONS.filter((x) => x.nodes.length <= 3)) {
      const f = frameOf(m);
      const v = viewOf(f, 1280, 720);
      expect(v.follows).toBe(false);
      expect(v.bounds.width * v.zoom).toBeCloseTo(Math.max(1280, f.width * v.zoom), 3);
      expect(v.bounds.x + v.bounds.width / 2).toBeCloseTo(f.x + f.width / 2, 3);
      expect(v.bounds.y + v.bounds.height / 2).toBeCloseTo(f.y + f.height / 2, 3);
    }
  });

  it('a place never gets too small for a finger: a big round is followed, not shrunk', () => {
    let followed = 0;
    for (const m of MISSIONS) {
      for (const [w, h] of [
        [1280, 720],
        [1560, 720],
        [960, 720],
      ]) {
        const f = frameOf(m);
        const v = viewOf(f, w, h);
        expect(v.zoom).toBeGreaterThanOrEqual(MIN_ZOOM);
        expect(v.follows).toBe(Math.min(w / f.width, h / f.height) < MIN_ZOOM);
        expect(v.bounds.width).toBeGreaterThanOrEqual(f.width - 0.001);
        expect(v.bounds.height).toBeGreaterThanOrEqual(f.height - 0.001);
        if (v.follows) followed += 1;
      }
    }
    expect(followed).toBeGreaterThan(0);
  });

  it('clearance is small on a way and big far away', () => {
    const m = MISSIONS[0];
    const ways = m.edges.map((e) => wayPoints(m, e));
    expect(clearance(m, ways[0][3], ways)).toBeLessThan(1);
    expect(clearance(m, { x: -5000, y: -5000 }, ways)).toBeGreaterThan(3000);
    expect(UNIT).toBe(170);
  });
});
