import { describe, it, expect } from 'vitest';
import { createBackpack, pick, take, pieces, BACKPACK_MAX } from '../src/core/backpack.js';

describe('the backpack', () => {
  it('holds the fruit as pieces, in the order picked', () => {
    const b = createBackpack();
    expect(pieces(b)).toBe(0);
    pick(b, 'apple');
    pick(b, 'berry');
    pick(b, 'apple');
    expect(b.fruit).toEqual(['apple', 'berry', 'apple']);
    expect(pieces(b)).toBe(3);
  });

  it('gives out pieces only when there are enough', () => {
    const b = createBackpack();
    pick(b, 'apple');
    expect(take(b, 2)).toBeNull();
    expect(pieces(b)).toBe(1);
    pick(b, 'berry');
    expect(take(b, 2)).toEqual(['apple', 'berry']);
    expect(take(b)).toBeNull();
    expect(take(b, 0)).toBeNull();
  });

  it('is full at some point', () => {
    const b = createBackpack();
    for (let i = 0; i < BACKPACK_MAX; i++) expect(pick(b, 'apple')).toBe(true);
    expect(pick(b, 'apple')).toBe(false);
    expect(pieces(b)).toBe(BACKPACK_MAX);
  });

  it('can be stored and read back', () => {
    const b = createBackpack();
    pick(b, 'berry');
    expect(JSON.parse(JSON.stringify(b))).toEqual(b);
  });
});
