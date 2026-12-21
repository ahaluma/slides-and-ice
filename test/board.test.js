import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import { BASE, UNIT, THICK, ROCK, boardAt, deckLayout, rowsLayout } from '../src/obstacles/board/layout.js';
import { STAGE } from '../src/obstacles/stage.js';
import { boardTextures, boardKey } from '../src/view/boardart.js';

const type = content.catalog.taskType('compare-length');
const tasks = function* () {
  for (let level = 1; level <= 3; level++)
    for (let seed = 0; seed < 100; seed++)
      yield { level, params: type.generate({ difficulty: level, rng: createRng(seed) }) };
};

describe('the board bridge: where things are', () => {
  it('the stream lies between the boards and the slide, and a board that holds reaches both banks', () => {
    for (const { params: p } of tasks()) {
      const at = boardAt(p);
      expect(at.right - at.left).toBe(p.gap * UNIT);
      expect(at.right).toBeLessThan(at.slide.x - 10);
      const deck = deckLayout(at);
      const fit = p.boards.find((b) => type.check(p, 0, b.id));
      expect(deck.spots[0].x - (fit.len * UNIT) / 2).toBeLessThan(at.left);
      expect(deck.spots[0].x + (fit.len * UNIT) / 2).toBeGreaterThan(at.right);
      if (p.rock) {
        // The board that fits stays off the stone, every longer one hits it; the stone stands before the slide.
        expect(deck.spots[0].x + (fit.len * UNIT) / 2).toBeLessThanOrEqual(at.rock);
        for (const b of p.boards)
          if (b.len > fit.len) expect(deck.spots[0].x + (b.len * UNIT) / 2).toBeGreaterThan(at.rock);
        expect(at.rock + ROCK.width).toBeLessThan(at.slide.x + 20);
      } else expect(at.rock).toBeNull();
    }
  });

  it('each board lies in its own row on the meadow, apart from the others, the child and the way', () => {
    for (const { params: p } of tasks()) {
      const rows = rowsLayout(p);
      rows.spots.forEach((s, i) => {
        const len = p.boards[i].len * UNIT;
        expect(s.x).toBeGreaterThanOrEqual(BASE.field.from - 0.01);
        expect(s.x + len).toBeLessThanOrEqual(BASE.field.to + 0.01);
        expect(s.x).toBeGreaterThan(BASE.child.x + 110); // a clear gap to the child's figure
        expect(s.y + THICK / 2).toBeLessThan(STAGE.ground - 24); // above the sandy way
        expect(s.y - THICK / 2).toBeGreaterThan(300);
        if (i) expect(s.y - rows.spots[i - 1].y - THICK).toBeGreaterThanOrEqual(30); // room for a finger
      });
      if (p.aligned) rows.spots.forEach((s) => expect(s.x).toBe(BASE.field.from));
    }
  });

  it('there is a picture for every board', () => {
    for (const { params: p } of tasks()) {
      const pictures = boardTextures(p);
      for (const b of p.boards) expect(pictures[boardKey(b.len)]).toContain('<svg');
    }
  });
});
