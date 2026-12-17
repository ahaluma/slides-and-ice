import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { CLOSE_UPS } from '../src/scenes/closeups.js';
import { createRng } from '../src/core/random.js';

/**
 * Pictures are made once and kept between close-ups (makeTextures keeps keys that exist), so a
 * key must always stand for the same picture. A key by place ("the first card") would show the
 * cards of an earlier round with the answers of this one: right looks wrong and wrong looks right.
 */
describe('picture keys of the close-ups', () => {
  const { catalog } = content;
  for (const type of catalog.taskTypes()) {
    for (const kind of catalog.obstaclesFor(type)) {
      it(`${type.id} on ${kind}: one key, one picture`, () => {
        const seen = new Map();
        for (const difficulty of [1, 2, 3, 4]) {
          for (let seed = 0; seed < 25; seed++) {
            for (const eased of [false, true]) {
              let params;
              try {
                params = type.generate({ difficulty, rng: createRng(seed * 7 + difficulty), eased, obstacle: kind });
              } catch {
                continue;
              }
              const pictures = CLOSE_UPS[kind].pictures({ params });
              for (const [key, text] of Object.entries(pictures)) {
                if (seen.has(key)) expect(text, key).toBe(seen.get(key));
                else seen.set(key, text);
              }
            }
          }
        }
      });
    }
  }
});
