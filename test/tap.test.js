import { describe, it, expect } from 'vitest';
import { isTap } from '../src/core/tap.js';

describe('a real tap', () => {
  const down = { time: 1000, x: 100, y: 100 };
  it('is short and stays put', () => {
    expect(isTap(down, { time: 1200, x: 105, y: 98 })).toBe(true);
  });
  it("may be a small child's slow press that rolls a little", () => {
    expect(isTap(down, { time: 2100, x: 140, y: 120 })).toBe(true);
  });
  it('is not a thumb that rests on the screen while the hand holds the phone', () => {
    expect(isTap(down, { time: 2500, x: 100, y: 100 })).toBe(false);
  });
  it('is not a finger that slides over the button', () => {
    expect(isTap(down, { time: 1200, x: 180, y: 100 })).toBe(false);
  });
  it('needs both ends', () => {
    expect(isTap(null, { time: 1200, x: 100, y: 100 })).toBe(false);
  });
});
