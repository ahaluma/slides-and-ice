import { describe, it, expect } from 'vitest';
import { dayPart, warmth, mix, sunOf, SUN } from '../src/core/daylight.js';

describe("the sun shows the day's play time", () => {
  it('rises at the left, stands highest in the middle and goes down at the right', () => {
    const w = 1280;
    const morning = sunOf(0, w);
    const noon = sunOf(0.5, w);
    const evening = sunOf(1, w);
    expect(morning.x).toBe(SUN.left);
    expect(evening.x).toBe(w - SUN.right);
    expect(noon.y).toBeLessThan(morning.y);
    expect(evening.y).toBeCloseTo(morning.y);
    for (let p = 0; p < 1; p += 0.05) expect(sunOf(p + 0.05, w).x).toBeGreaterThan(sunOf(p, w).x);
  });

  it('leaves the Home button free at every point of the day', () => {
    for (const w of [1280, 1600, 2400])
      for (let p = 0; p <= 1; p += 0.05) expect(sunOf(p, w).x + SUN.r + 17).toBeLessThan(w - 96 - 62);
  });

  it('is used up part by part and never beyond the end', () => {
    expect(dayPart(0, 20)).toBe(0);
    expect(dayPart(600, 20)).toBe(0.5);
    expect(dayPart(5000, 20)).toBe(1);
    expect(dayPart(100, 0)).toBe(0);
  });

  it('turns warm only in the evening, and then a little more every minute', () => {
    expect(warmth(0.5)).toBe(0);
    expect(warmth(SUN.evening)).toBe(0);
    expect(warmth(1)).toBe(1);
    expect(sunOf(0.5, 1280).light).toBe(0xffffff); // by day the map keeps its colours
    expect(sunOf(1, 1280).light).not.toBe(0xffffff);
    expect(sunOf(0.9, 1280).warmth).toBeGreaterThan(sunOf(0.8, 1280).warmth);
  });

  it('mixes colours channel by channel', () => {
    expect(mix(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    expect(mix(0xff0000, 0x0000ff, 0)).toBe(0xff0000);
    expect(mix(0xff0000, 0x0000ff, 1)).toBe(0x0000ff);
  });
});
