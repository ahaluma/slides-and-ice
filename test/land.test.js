import { describe, it, expect } from 'vitest';
import { NATURE, natureTextures, natureKey } from '../src/view/natureart.js';
import { LOOKS, tentKey, placesTextures, villageKey, villageDoorKey } from '../src/view/placesart.js';
import { LAND } from '../src/view/landpaint.js';
import { COLORS } from '../src/core/colors.js';
import { meadowHtml } from '../src/ui/scenery.js';
import { STAGE } from '../src/obstacles/stage.js';

const pictures = { ...natureTextures(), ...placesTextures() };

describe('the painted land', () => {
  it('has every picture the scenes ask for', () => {
    for (const name of Object.keys(NATURE)) expect(pictures[natureKey(name)], name).toBeTruthy();
    // Any number of villages finds a look.
    for (let look = 0; look < 3 * LOOKS; look++) expect(pictures[villageKey(look)], `look ${look}`).toBeTruthy();
    for (const key of [villageDoorKey(true), villageDoorKey(false), tentKey(true), tentKey(false)])
      expect(pictures[key], key).toBeTruthy();
  });

  it('every picture is whole: numbers everywhere, and each gradient it uses is defined in it', () => {
    for (const [key, text] of Object.entries(pictures)) {
      expect(text, key).not.toMatch(/NaN|undefined|\[object/);
      for (const [, id] of text.matchAll(/url\(#([^)]+)\)/g)) expect(text, `${key}: ${id}`).toContain(`id="${id}"`);
    }
  });

  it('nature carries no task colour', () => {
    const named = Object.values(COLORS);
    for (const [name, { body }] of Object.entries(NATURE))
      for (const c of named) expect(body, `${name}: ${c}`).not.toContain(c);
  });

  it('the painted land of a close-up covers the stage and wide screens around it', () => {
    expect(LAND.x).toBeLessThanOrEqual(-STAGE.width / 2);
    expect(LAND.x + LAND.width).toBeGreaterThanOrEqual(STAGE.width * 1.5);
    expect(LAND.low).toBeGreaterThan(STAGE.height);
    expect(LAND.ground).toBeLessThan(540);
  });

  it('the landing page shows the same nature, with every gradient it needs', () => {
    const html = meadowHtml();
    for (const [, id] of html.matchAll(/url\(#([^)]+)\)/g)) expect(html, id).toContain(`id="${id}"`);
  });
});
