import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { tick, cross, okSvg, TICK_POINTS, NO } from '../src/stages/src/stage/marks.js';
import { thumb, arrowNext } from '../src/sheets/art.js';
import { doorTextures } from '../src/view/doorart.js';

const TICK_D = `M${TICK_POINTS.map((p) => p.join(' ')).join(' L')}`;

describe('one mark for done, go on and yes, everywhere', () => {
  it('the sheets, the automats and the question gate draw the same green tick; no is the red cross', () => {
    expect(tick()).toContain(TICK_D);
    expect(okSvg()).toContain(TICK_D);
    expect(arrowNext()).toContain(TICK_D);
    expect(thumb(true)).toContain(TICK_D);
    expect(thumb(false)).toContain(NO);
    expect(thumb(false)).not.toContain(TICK_D);
    expect(cross()).toContain(NO);
    expect(Object.values(doorTextures()).join('')).toContain(TICK_D);
  });

  it('no stage keeps a tick of its own', () => {
    for (const file of ['practice/kit.js', 'practice/cookie-stage.js', 'workbench/stage.js']) {
      const src = readFileSync(`src/stages/src/${file}`, 'utf8');
      expect(src, file).not.toMatch(/M7 17l6 6L25 9/);
    }
  });
});
