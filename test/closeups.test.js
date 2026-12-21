import { describe, it, expect } from 'vitest';
import obstacles from '../src/data/obstacles.json';
import { CLOSE_UPS } from '../src/scenes/closeups.js';
import { readFileSync } from 'node:fs';

describe('the one list of close-ups', () => {
  it('has a close-up for every obstacle and none without one', () => {
    expect(Object.keys(CLOSE_UPS).sort()).toEqual(Object.keys(obstacles).sort());
  });
  it('gives every obstacle its own scene', () => {
    const keys = Object.values(CLOSE_UPS).map((c) => c.scene);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('the story: friends who want ice cream', () => {
  const de = JSON.parse(readFileSync(new URL('../src/data/lang/de.json', import.meta.url)));
  it('says nothing at the start and nothing at the end of a round', () => {
    for (const key of Object.keys(de))
      expect(key.startsWith('intro.') || key.startsWith('end.') || key.startsWith('ice.'), key).toBe(false);
  });
});
