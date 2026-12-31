/** How a screen shows a stage: landscape and portrait (core/view.js, obstacles/work.js, the stages' upright.js). */
import { describe, it, expect } from 'vitest';
import { baseOf, isUpright, stageView } from '../src/core/view.js';
import { STAGE } from '../src/obstacles/stage.js';
import { WORK } from '../src/obstacles/work.js';
import { CLOSE_UPS } from '../src/scenes/closeups.js';
import { geometry } from '../src/stages/src/practice/cookie-stage.js';
import { partOf, stageFit } from '../src/stages/src/practice/upright.js';

const PHONE = { width: 390, height: 844 };
const TABLET = { width: 768, height: 1024 };
/** The canvas EXPAND makes of a screen, and how big one game pixel is there. */
const canvasOf = (screen) => {
  const base = baseOf(screen);
  const px = Math.min(screen.width / base.width, screen.height / base.height);
  return { width: screen.width / px, height: screen.height / px, px };
};

describe('the view of a stage', () => {
  it('the smallest canvas turns with the device', () => {
    expect(baseOf(PHONE)).toEqual({ width: 720, height: 1280 });
    expect(baseOf({ width: 844, height: 390 })).toEqual({ width: 1280, height: 720 });
    expect(isUpright({ width: 700, height: 700 })).toBe(false);
  });

  it('in landscape the whole stage shows, whatever part is played in', () => {
    const wide = { width: 1558, height: 720 };
    expect(stageView(wide, STAGE, WORK.Door)).toEqual({ zoom: 1, x: 640, y: 360 });
  });

  it('every close-up names the part it is played in, and upright all of it is on the screen, big enough', () => {
    const keys = Object.values(CLOSE_UPS).map((c) => c.scene);
    expect(Object.keys(WORK).sort()).toEqual([...keys, 'IceCream'].sort());
    for (const [key, part] of Object.entries(WORK))
      for (const screen of [PHONE, TABLET]) {
        const canvas = canvasOf(screen);
        const v = stageView(canvas, STAGE, part);
        expect(v.x - canvas.width / 2 / v.zoom, key).toBeLessThanOrEqual(part.from + 0.001);
        expect(v.x + canvas.width / 2 / v.zoom, key).toBeGreaterThanOrEqual(part.to - 0.001);
        expect(canvas.height / v.zoom, key).toBeGreaterThanOrEqual(STAGE.height);
        // As on a phone held sideways in a browser tab (0.45); the widest bridge a little smaller.
        expect(v.zoom * canvas.px, key).toBeGreaterThan(0.38);
      }
  });
});

describe('the stages of the question gate, held upright', () => {
  it('the cookie tray: the plates lie one under the other and nothing overlaps', () => {
    for (const n of [5, 10])
      for (const bears of [false, true]) {
        const g = geometry(n, { upright: true, bears });
        const { tray, red, blue } = g.zones;
        expect(g.ui.nums.y).toBeGreaterThan(100); // under the way back
        expect(tray.y).toBeGreaterThan(g.table.y);
        expect(red.y).toBeGreaterThan(tray.y + tray.h);
        expect(blue.y).toBeGreaterThan(red.y + red.h);
        expect(g.size.h).toBeGreaterThan(blue.y + blue.h);
        for (const z of [tray, red, blue]) {
          expect(z.x).toBeGreaterThan(0);
          expect(z.x + z.w).toBeLessThan(g.size.w);
        }
      }
  });

  it('in landscape the cookie tray is what it was', () => {
    const g = geometry(10);
    expect(g.size).toEqual({ w: 1280, h: 720 });
    expect(g.zones.red.y).toBe(g.zones.blue.y);
  });

  it('the other stages show the part the question uses, and the cards get bigger where it is wide', () => {
    const fit = (cls, step, w, h) => stageFit({ w, h, W: 1280, H: 720, part: partOf(cls, step) });
    expect(fit('bd-stage', 'copy', 844, 390)).toMatchObject({ upright: false, cx: 640, cy: 360, big: 1 });
    for (const [cls, step] of [
      ['bd-stage', 'copy'],
      ['bs-stage', 'path'],
      ['wb-stage', 'compose'], // not listed: nearly the whole width
    ]) {
      const f = fit(cls, step, 390, 844);
      const part = partOf(cls, step);
      expect((part.to - part.from) * f.scale).toBeLessThanOrEqual(390.001);
      // A number card is at least about 50 pixels wide on the screen.
      expect(100 * f.big * f.scale, step).toBeGreaterThan(50);
    }
  });
});
