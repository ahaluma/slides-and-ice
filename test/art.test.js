import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { ART } from '../src/ui/art.js';
import { PICTURE_ANIMALS, BODY_COLORS, animalSvg } from '../src/ui/avatars.js';
import { ANIMALS } from '../src/core/profiles.js';

describe('bundled pictures', () => {
  it('every profile animal that is a picture is bundled, and nothing else', () => {
    for (const id of PICTURE_ANIMALS) {
      expect(ART[`animal-pack/${id}`], id).toBeTruthy();
      expect(ANIMALS).toContain(id);
    }
    expect(Object.keys(ART).sort()).toEqual(PICTURE_ANIMALS.map((id) => `animal-pack/${id}`).sort());
  });

  it('every pack keeps its CC0 license file and is listed in ASSETS.md', () => {
    const assets = readFileSync(new URL('../ASSETS.md', import.meta.url), 'utf8');
    for (const pack of new Set(Object.keys(ART).map((k) => k.split('/')[0]))) {
      const license = new URL(`../src/assets/kenney/${pack}/License.txt`, import.meta.url);
      expect(existsSync(license), pack).toBe(true);
      expect(readFileSync(license, 'utf8')).toMatch(/CC0/);
      expect(assets, pack).toContain(`src/assets/kenney/${pack}/`);
    }
  });

  it('every animal drawn in code has its own face and a shirt colour', () => {
    const drawn = ANIMALS.filter((id) => !PICTURE_ANIMALS.includes(id));
    const faces = drawn.map((id) => animalSvg(id));
    expect(new Set(faces).size).toBe(drawn.length);
    for (const id of ANIMALS) expect(BODY_COLORS[id], id).toBeTypeOf('number');
  });
});
