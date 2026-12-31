import { describe, it, expect } from 'vitest';
import { layOut, wayPoints, placeOf, clearance } from '../src/core/maplayout.js';
import { CORNER, CORNERS, BACKDROP, MEADOW, cornersOf, sceneryOf, animalsOf } from '../src/core/corners.js';
import { SCENERY, FAR, RAINBOW, sceneryTextures, sceneryKey, farKey } from '../src/view/sceneryart.js';
import { VOICE_NAMES } from '../src/core/sfx.js';
import { ANIMALS } from '../src/core/profiles.js';
import { generateMission } from '../src/core/generator.js';
import { practiceMission, practiceOptions } from '../src/core/practice.js';
import { createLearner, dayNumber } from '../src/core/learner.js';
import { content } from '../src/content.js';
import { STAGE } from '../src/obstacles/stage.js';
import colors from '../src/data/colors.json';

const { template, regions, catalog, skills } = content;
const DAY = dayNumber(new Date(2026, 0, 10));
const missionOf = (missions, seed) => {
  const learner = createLearner(skills);
  learner.missionsCompleted = missions;
  learner.stamina.size = missions >= 12 ? 4 : missions >= 7 ? 3 : missions >= 4 ? 2 : 1;
  learner.skills.sort.level = 2;
  return generateMission({ template, regions, learner, catalog, skills, seed, age: 6, day: DAY });
};
const MISSIONS = [0, 2, 7, 12].flatMap((missions) => Array.from({ length: 40 }, (_, i) => missionOf(missions, i + 1)));
const TAP = 96 * 1.25; // how near a place a tap still means the place (scenes/MapScene.js)

describe('the animal corners of the map', () => {
  it('every round has four different corners: the orchard beside the start, the ice corner beside the shop', () => {
    for (const m of MISSIONS) {
      const corners = cornersOf(m);
      expect(corners.map((c) => c.kind).sort()).toEqual(['dino', 'ice', 'orchard', 'outback']);
      expect(corners.find((c) => c.kind === 'orchard').left).toBe(true);
      expect(corners.find((c) => c.kind === 'ice').left).toBe(false);
      expect(new Set(corners.map((c) => `${c.left}${c.top}`)).size).toBe(4);
    }
  });

  it('the same round has the same corners, and which one is at the top changes between rounds', () => {
    expect(cornersOf(MISSIONS[3])).toEqual(cornersOf(MISSIONS[3]));
    expect(new Set(MISSIONS.map((m) => cornersOf(m).find((c) => c.kind === 'orchard').top)).size).toBe(2);
    expect(new Set(MISSIONS.map((m) => cornersOf(m).find((c) => c.kind === 'ice').top)).size).toBe(2);
  });

  it("the friend's own animal is never scenery: the mountain corner takes its place", () => {
    const m = MISSIONS[0];
    expect(
      cornersOf(m, 'dino')
        .map((c) => c.kind)
        .sort(),
    ).toEqual(['ice', 'mountain', 'orchard', 'outback']);
    expect(
      cornersOf(m, 'penguin')
        .map((c) => c.kind)
        .sort(),
    ).toEqual(['dino', 'mountain', 'orchard', 'outback']);
    // No other animal the parents can choose is drawn in a corner.
    const drawn = Object.values(CORNERS).flatMap((c) => c.animals.map(([picture]) => picture));
    for (const animal of ANIMALS) {
      const seen = cornersOf(m, animal).flatMap((c) => CORNERS[c.kind].animals.map(([picture]) => picture));
      expect(
        seen.some((picture) => picture.startsWith(animal)),
        animal,
      ).toBe(false);
    }
    expect(drawn).not.toContain('hedgehog');
  });

  it('a corner keeps away from every way, river and place, so a tap on the way is never caught', () => {
    for (const [mission, upright] of [false, true].flatMap((up) => MISSIONS.map((x) => [x, up]))) {
      const m = layOut(mission, upright);
      const corners = cornersOf(mission, null, upright);
      const ways = m.edges.map((e) => wayPoints(m, e));
      for (const c of corners) {
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
          const p = { x: c.x + Math.cos(a) * CORNER.rx, y: c.y + Math.sin(a) * CORNER.ry };
          expect(clearance(m, p, ways), `${m.seed} ${c.kind}`).toBeGreaterThanOrEqual(CORNER.room);
        }
      }
      for (const a of animalsOf(corners))
        for (const n of m.nodes) expect(Math.hypot(placeOf(n).x - a.x, placeOf(n).y - a.y)).toBeGreaterThan(TAP + 80);
    }
  });

  it('everything of a corner stands inside its ground', () => {
    for (const [kind, c] of Object.entries(CORNERS)) {
      for (const [picture, dx, dy] of [...c.things, ...c.animals]) {
        expect(SCENERY[picture], `${kind}: ${picture}`).toBeTruthy();
        expect((dx / CORNER.rx) ** 2 + ((dy - 60) / CORNER.ry) ** 2, `${kind}: ${picture}`).toBeLessThan(1);
      }
      expect(VOICE_NAMES, kind).toContain(c.voice);
    }
  });

  it('a parent practising one obstacle has no corners', () => {
    const o = practiceOptions(catalog, skills)[0];
    const m = practiceMission({ catalog, regions, template, kind: o.kind, type: o.type, level: o.levels[0], seed: 3 });
    expect(cornersOf(m)).toEqual([]);
    expect(animalsOf(cornersOf(m))).toEqual([]);
  });
});

describe('the background of a close-up', () => {
  it('a village shows the corner it lies in; the middle of the way and the bridges keep the meadow', () => {
    for (const m of MISSIONS) {
      const corners = cornersOf(m);
      const villages = m.nodes.filter((n) => n.type === 'village');
      const first = villages.reduce((a, b) => (b.x < a.x ? b : a));
      const last = villages.reduce((a, b) => (b.x > a.x ? b : a));
      expect(sceneryOf(m, first.id, corners)).toBe('orchard');
      expect(sceneryOf(m, last.id, corners)).toBe('ice');
      expect(sceneryOf(m, null, corners)).toBe(MEADOW);
      const seen = new Set(villages.map((v) => sceneryOf(m, v.id, corners)));
      // The way is a line: the first village shows the orchard, the last the ice corner; a detour's
      // villages may show another corner, the ones in the middle the meadow.
      expect(['orchard', 'ice'].every((k) => seen.has(k))).toBe(true);
      for (const k of seen) expect(['dino', 'ice', MEADOW, 'orchard', 'outback']).toContain(k);
      for (const v of villages) {
        const kind = sceneryOf(m, v.id, corners);
        if (kind === MEADOW) continue;
        const c = corners.find((x) => x.kind === kind);
        expect(c.left, `${m.seed} ${v.id}`).toBe(placeOf(v).x < (placeOf(first).x + placeOf(last).x) / 2);
      }
    }
  });

  it("with a dino or a penguin as the friend, no close-up shows that animal's corner", () => {
    const m = MISSIONS[5];
    for (const [animal, kind] of [
      ['dino', 'dino'],
      ['penguin', 'ice'],
    ]) {
      const corners = cornersOf(m, animal);
      for (const v of m.nodes) expect(sceneryOf(m, v.id, corners)).not.toBe(kind);
    }
  });

  it('every corner has a backdrop; its far shapes stand at the left edge or beyond the stage, never behind the pieces', () => {
    for (const kind of [MEADOW, ...Object.keys(CORNERS)]) {
      const set = BACKDROP[kind];
      expect(set, kind).toBeTruthy();
      for (const [picture, x, y, scale] of set.far) {
        expect(FAR, `${kind}: ${picture}`).toContain(picture);
        const half = (SCENERY[picture].width * scale) / 2;
        expect(x + half <= 330 || x - half >= STAGE.width, `${kind}: ${picture} at ${x}`).toBe(true);
        expect(y, `${kind}: ${picture}`).toBeLessThan(480); // on the far hill, over the heads of the two figures
      }
    }
  });
});

describe('the scenery pictures', () => {
  const pictures = sceneryTextures();
  const hexes = (text) => [...text.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toLowerCase());

  it('every picture and every far shape is there', () => {
    for (const name of Object.keys(SCENERY)) expect(pictures[sceneryKey(name)], name).toMatch(/^<svg /);
    for (const name of FAR) expect(pictures[farKey(name)], name).toMatch(/^<svg /);
  });

  it('no scenery uses one of the task colours, and the rainbow is pastel', () => {
    const task = Object.values(colors.colors).map((c) => c.toLowerCase());
    for (const [key, text] of Object.entries(pictures))
      for (const c of hexes(text)) expect(task, `${key}: ${c}`).not.toContain(c);
    expect(RAINBOW).toHaveLength(6);
    for (const c of RAINBOW) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
      expect(Math.min(r, g, b), c).toBeGreaterThanOrEqual(150); // light: much white in every band
    }
  });

  it('a far shape has one colour, no face and no small parts that could be counted', () => {
    for (const name of FAR) {
      const text = pictures[farKey(name)];
      expect(text, name).not.toMatch(/data-(face|detail|shadow)/);
      // The colour runs every picture carries in its <defs> are not drawn; the shape itself has one colour.
      const drawn = text.slice(text.indexOf('</defs>'));
      expect(new Set(hexes(drawn)).size, name).toBe(1);
    }
    // The apple tree far away has no apples: nothing to count beside a counting task.
    expect(pictures[farKey('appletree')]).not.toContain('#e4695f');
    expect(pictures[sceneryKey('appletree')]).toContain('#e4695f');
  });
});
