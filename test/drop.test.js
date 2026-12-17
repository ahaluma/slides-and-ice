import { describe, it, expect } from 'vitest';
import { target, findTarget } from '../src/core/drop.js';

describe('drop targets (drag-and-drop block)', () => {
  it('finds the nearest target that contains the point', () => {
    const a = target.circle('gap', () => ({ x: 0, y: 0 }), 75, { gap: 0 });
    const b = target.circle('gap', () => ({ x: 100, y: 0 }), 75, { gap: 1 });
    expect(findTarget([a, b], 30, 0).gap).toBe(0);
    expect(findTarget([a, b], 70, 0).gap).toBe(1);
    expect(findTarget([a, b], 50, 200)).toBeNull();
  });

  it('a box reads its place at drop time, so moving targets work', () => {
    let y = 0;
    const basket = target.box('basket', () => ({ x: 0, y, w: 100, h: 60 }));
    expect(findTarget([basket], 0, 20)?.id).toBe('basket');
    y = 200;
    expect(findTarget([basket], 0, 20)).toBeNull();
    expect(findTarget([basket], 40, 220)?.id).toBe('basket');
  });
});
