import { describe, it, expect } from 'vitest';
import { SLIDES, CELL, slideUse, pathText, pathPoints } from '../src/playthings/slide/shapes.js';
import { slideKeys, slidePictures, slideSign, slideTextures } from '../src/view/slideart.js';
import playthings from '../src/data/playthings.json';

const KINDS = playthings.slide.kinds;

describe('the slides', () => {
  it('there are eighteen, and every kind the generator can choose has a shape', () => {
    expect(KINDS).toHaveLength(18);
    expect(Object.keys(SLIDES).sort()).toEqual([...KINDS].sort());
  });

  it('every chute is one unbroken line that fits the cell', () => {
    for (const kind of KINDS) {
      for (const chute of SLIDES[kind].chutes) {
        expect((chute.path.length - 2) % 6, `${kind}: whole curve pieces`).toBe(0);
        const points = pathPoints(chute.path);
        for (let i = 1; i < points.length; i++)
          expect(
            Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y),
            `${kind}: no jump`,
          ).toBeLessThan(14);
        for (const p of points) {
          expect(p.x).toBeGreaterThan(0);
          expect(p.x).toBeLessThan(CELL.width);
          expect(p.y).toBeGreaterThan(0);
          expect(p.y).toBeLessThan(CELL.height);
        }
      }
    }
  });

  it('a ride starts at the platform the ladder leads to and ends on the sand', () => {
    for (const kind of KINDS) {
      const use = slideUse(kind);
      expect(use.climb.base).toBe(CELL.ground);
      expect(use.climb.top).toBeLessThan(CELL.ground - 100);
      for (const ride of use.rides) {
        const start = ride[0];
        const end = ride[ride.length - 1];
        expect(Math.abs(start.y - use.climb.top), `${kind}: starts at the platform`).toBeLessThan(40);
        expect(Math.abs(start.x - use.climb.x), `${kind}: starts beside the ladder`).toBeLessThan(110);
        expect(Math.abs(end.y - CELL.ground), `${kind}: ends on the ground`).toBeLessThan(30);
        expect(Math.hypot(end.x - use.land.x, end.y - use.land.y), `${kind}: ends at the sand`).toBeLessThan(60);
        expect(end.y).toBeGreaterThan(start.y + 150);
      }
    }
  });

  it('only the double slide has a chute for each of the two', () => {
    for (const kind of KINDS) expect(slideUse(kind).rides.length).toBe(kind === 'double' ? 2 : 1);
  });

  it('only in the tunnel, the hollow trunk and the snail shell a rider is out of sight, and comes out again before the end', () => {
    for (const kind of KINDS) {
      const { hidden } = slideUse(kind);
      if (!['tunnel', 'log', 'snail'].includes(kind)) expect(hidden).toBeNull();
      else {
        expect(hidden[0]).toBeGreaterThan(0.02);
        expect(hidden[1]).toBeLessThan(0.85);
        expect(hidden[1] - hidden[0]).toBeGreaterThan(0.3);
      }
    }
  });

  it('every slide has its pictures, a front only where something lies over the riders, and a sign', () => {
    for (const kind of KINDS) {
      const { back, front } = slidePictures(kind);
      const keys = slideKeys(kind);
      expect(Object.keys(slideTextures(kind)).sort()).toEqual(Object.values(keys).filter(Boolean).sort());
      expect(Boolean(front), kind).toBe(Boolean(keys.front));
      for (const picture of [back, front, slideSign(kind)].filter(Boolean)) {
        expect(picture, kind).not.toMatch(/NaN|undefined|null/);
        const ids = [...picture.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
        for (const [, id] of picture.matchAll(/url\(#([^)]+)\)/g)) expect(ids, `${kind}: ${id}`).toContain(id);
      }
    }
  });

  it('writes a chute as SVG path text', () => {
    expect(pathText([1, 2, 3, 4, 5, 6, 7, 8])).toBe('M1 2 C3 4 5 6 7 8');
  });
});
