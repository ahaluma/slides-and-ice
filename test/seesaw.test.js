import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import {
  createSeesaw,
  tilt,
  putIn,
  takeOut,
  difference,
  judge,
  emptyOut,
  pikoFills,
  rescueFills,
} from '../src/obstacles/seesaw/logic.js';
import {
  AT,
  BOARD,
  BASKET,
  ITEM,
  PILE,
  MAX_ANGLE,
  angleOf,
  onBoard,
  basketSpots,
  pileLayout,
  pileCounts,
} from '../src/obstacles/seesaw/layout.js';
import { STAGE } from '../src/obstacles/stage.js';
import { seesawSheet, seesawTextures, itemKey } from '../src/view/seesawart.js';

const type = content.catalog.taskType('balance');
const tasks = function* () {
  for (let level = 1; level <= content.skills[type.skills[0]].maxLevel; level++)
    for (let seed = 0; seed < 80; seed++)
      for (const region of Object.values(content.regions))
        yield { level, seed, params: type.generate({ difficulty: level, rng: createRng(seed), region, age: 6 }) };
};
const items = { apple: { id: 'apple', shape: 'apple', color: 1 }, berry: { id: 'berry', shape: 'berry', color: 2 } };
const one = () =>
  createSeesaw(
    { far: { apple: 3 }, count: 3, items, pile: ['apple', 'apple', 'berry', 'apple', 'apple', 'apple', 'berry'] },
    type,
  );
const two = () =>
  createSeesaw(
    {
      far: { apple: 2, berry: 3 },
      count: 5,
      items,
      pile: ['apple', 'apple', 'apple', 'apple', 'berry', 'berry', 'berry', 'berry', 'berry'],
    },
    type,
  );

describe('the seesaw bridge: weighing', () => {
  it('at the start the far side is down and nothing is judged a mistake', () => {
    const s = one();
    expect(tilt(s)).toBe(3);
    expect(judge(s)).toEqual({ state: 'few', mistake: false });
    expect(s.mistakes).toBe(0);
  });

  it('thing by thing the board comes level; the same on both sides is solved', () => {
    const s = one();
    for (let i = 0; i < 3; i++) expect(putIn(s, 'apple')).toEqual({ fits: true });
    expect(tilt(s)).toBe(0);
    expect(judge(s)).toEqual({ state: 'level', mistake: false });
    expect(s.pile).toHaveLength(4);
  });

  it('nothing stops at the right amount: one too many tips the board and is one mistake until the basket changes', () => {
    const s = one();
    for (let i = 0; i < 4; i++) putIn(s, 'apple');
    expect(tilt(s)).toBe(-1);
    expect(judge(s)).toEqual({ state: 'many', mistake: true });
    expect(judge(s)).toEqual({ state: 'many', mistake: false });
    expect(s.mistakes).toBe(1);
    expect(takeOut(s, 'apple')).toBe(true);
    expect(judge(s).state).toBe('level');
    expect(s.mistakes).toBe(1);
  });

  it('a kind the far basket does not hold does not stay, and is a mistake', () => {
    const s = one();
    expect(putIn(s, 'berry')).toEqual({ fits: false });
    expect(s.near).toEqual([]);
    expect(s.pile.filter((p) => p === 'berry')).toHaveLength(2);
    expect(s.mistakes).toBe(1);
  });

  it('what is not in the pile cannot be put in, what is not in the basket cannot be taken out', () => {
    const s = one();
    expect(putIn(s, 'pear')).toBe(null);
    expect(takeOut(s, 'apple')).toBe(false);
    expect(s.mistakes).toBe(0);
  });

  it('two kinds: as many things but not the same kinds is level and still not right', () => {
    const s = two();
    for (const id of ['apple', 'apple', 'apple', 'berry', 'berry']) putIn(s, id);
    expect(tilt(s)).toBe(0);
    expect(difference(s)).toEqual({ apple: 1, berry: -1 });
    expect(judge(s)).toEqual({ state: 'mixed', mistake: true });
    takeOut(s, 'apple');
    putIn(s, 'berry');
    expect(difference(s)).toEqual({});
    expect(judge(s).state).toBe('level');
  });

  it("a helper's wrong load is not the child's mistake, but the child's next wrong load is", () => {
    const s = one();
    for (let i = 0; i < 4; i++) putIn(s, 'apple');
    expect(judge(s, { byHelper: true })).toEqual({ state: 'many', mistake: false });
    expect(s.mistakes).toBe(0);
    putIn(s, 'apple');
    expect(judge(s).mistake).toBe(true);
  });

  it('emptying gives everything back to the pile', () => {
    const s = one();
    putIn(s, 'apple');
    putIn(s, 'apple');
    expect(emptyOut(s)).toBe(2);
    expect(s.near).toEqual([]);
    expect(s.pile).toHaveLength(7);
    expect(emptyOut(s)).toBe(0);
  });

  it('Piko is one off about every second time, never more than the pile has; the rescue is always right', () => {
    const s = one();
    expect(pikoFills(s, () => 0.1)).toEqual(['apple', 'apple', 'apple']);
    expect([2, 4]).toContain(pikoFills(s, () => 0.9).length);
    const rng = createRng(5);
    let right = 0;
    for (let i = 0; i < 400; i++) {
      const fill = pikoFills(s, () => rng.next());
      expect(fill.length).toBeGreaterThanOrEqual(1);
      expect(fill.length).toBeLessThanOrEqual(5);
      right += fill.length === 3;
    }
    expect(right).toBeGreaterThan(150);
    expect(right).toBeLessThan(250);
    expect(rescueFills(two())).toEqual(['apple', 'apple', 'berry', 'berry', 'berry']);
  });

  it('every generated seesaw comes level with the rescue, and tips over with the whole pile', () => {
    for (const { params, level, seed } of tasks()) {
      const s = createSeesaw(params, type);
      for (const id of rescueFills(s)) expect(putIn(s, id)?.fits, `level ${level} seed ${seed}`).toBe(true);
      expect(judge(s).state).toBe('level');
      expect(s.mistakes).toBe(0);
      const all = createSeesaw(params, type);
      for (const id of params.pile) if (type.fits(params, id)) putIn(all, id);
      expect(judge(all).state).toBe('many');
    }
  });
});

describe('the seesaw bridge: where things lie', () => {
  it('the board tilts with every thing, up to a largest angle, and is level at the same amount', () => {
    expect(angleOf(0)).toBe(0);
    expect(angleOf(1)).toBeGreaterThan(0);
    expect(angleOf(-1)).toBeLessThan(0);
    expect(angleOf(2)).toBeGreaterThan(angleOf(1));
    expect(angleOf(20)).toBe(MAX_ANGLE);
    expect(angleOf(-20)).toBe(-MAX_ANGLE);
  });

  it('a positive tilt puts the far side down and the near side up, and the ends stay over the river', () => {
    const far = onBoard({ x: BOARD.half, y: 0 }, MAX_ANGLE);
    const near = onBoard({ x: -BOARD.half, y: 0 }, MAX_ANGLE);
    expect(far.y).toBeGreaterThan(AT.pivot.y);
    expect(near.y).toBeLessThan(AT.pivot.y);
    expect(far.y).toBeLessThanOrEqual(STAGE.ground + 12);
    expect(onBoard({ x: 0, y: 0 }, 5)).toEqual(AT.pivot);
  });

  it('the board reaches both banks when it is level', () => {
    expect(AT.pivot.x - BOARD.half).toBeLessThanOrEqual(AT.left + 20);
    expect(AT.pivot.x + BOARD.half).toBeGreaterThanOrEqual(AT.right - 20);
  });

  it('up to five things lie in one row on the basket, each to be counted, none over another', () => {
    for (const side of ['near', 'far'])
      for (let n = 1; n <= 5; n++) {
        const spots = basketSpots(side, n);
        expect(spots).toHaveLength(n);
        expect(new Set(spots.map((s) => s.y)).size).toBe(1);
        for (let i = 1; i < n; i++) expect(spots[i].x - spots[i - 1].x).toBeGreaterThanOrEqual(ITEM * 2);
        expect(spots[0].x - ITEM).toBeGreaterThanOrEqual(BASKET[side] - BASKET.width / 2);
        expect(spots[n - 1].x + ITEM).toBeLessThanOrEqual(BASKET[side] + BASKET.width / 2);
      }
  });

  it('a whole pile fits into the near basket in rows, and no two things share a place', () => {
    for (let n = 1; n <= 12; n++) {
      const spots = basketSpots('near', n);
      expect(new Set(spots.map((s) => `${s.x},${s.y}`)).size).toBe(n);
    }
  });

  it('the far basket never holds more than one row in a generated task, so it can be counted at a glance', () => {
    for (const { params } of tasks()) expect(params.count).toBeLessThanOrEqual(6);
  });

  it('the fruit stand is on the near bank, between the child and the water, and not too high', () => {
    for (const { params } of tasks()) {
      const { spots, shelves } = pileLayout(pileCounts(params.pile, Object.keys(params.far)));
      const all = Object.values(spots).flat();
      expect(all).toHaveLength(params.pile.length);
      expect(shelves.length).toBeLessThanOrEqual(4);
      for (const s of all) {
        expect(s.x - PILE.r).toBeGreaterThan(AT.child.x + 82 * AT.figures);
        expect(s.x + PILE.r).toBeLessThan(AT.left);
        expect(s.y + PILE.r).toBeLessThanOrEqual(STAGE.ground);
        expect(s.y).toBeGreaterThan(STAGE.ground - 260);
      }
    }
  });

  it('on the stand no thing touches another, and they are bigger than in the basket', () => {
    expect(PILE.r).toBeGreaterThan(ITEM);
    const all = Object.values(
      pileLayout([
        ['apple', 7],
        ['berry', 5],
      ]).spots,
    ).flat();
    for (let i = 0; i < all.length; i++)
      for (let k = i + 1; k < all.length; k++)
        expect(Math.hypot(all[i].x - all[k].x, all[i].y - all[k].y)).toBeGreaterThanOrEqual(2 * PILE.r + 10);
    // A finger always takes the thing it touches, never its neighbour.
    expect(PILE.reach).toBeLessThan(PILE.step);
  });

  it('every kind has its own shelves: what the far basket holds lies at the bottom', () => {
    const counts = pileCounts(['berry', 'apple', 'berry', 'apple', 'apple', 'apple'], ['apple']);
    expect(counts).toEqual([
      ['apple', 4],
      ['berry', 2],
    ]);
    const { spots, shelves } = pileLayout(counts);
    expect(shelves).toHaveLength(3);
    const lowestBerry = Math.max(...spots.berry.map((s) => s.y));
    for (const s of spots.apple) expect(s.y).toBeGreaterThan(lowestBerry);
  });
});

describe('the seesaw bridge: pictures', () => {
  it('board, basket, rock and every kind of thing have their place on the sheet', () => {
    for (const { params } of tasks()) {
      const sheet = seesawSheet(params);
      expect(seesawTextures(params)[sheet.key]).toBe(sheet.svg);
      const names = [
        'seesaw-board',
        'seesaw-basket',
        'seesaw-rock',
        ...new Set(params.pile.concat(Object.keys(params.far))).values(),
      ].map((n) => (n.startsWith('seesaw-') ? n : itemKey(n)));
      for (const name of names) expect(sheet.frames[name], name).toBeTruthy();
      const rows = Object.values(sheet.frames).sort((a, b) => a.y - b.y);
      for (let i = 1; i < rows.length; i++)
        expect(rows[i].y).toBeGreaterThanOrEqual(rows[i - 1].y + rows[i - 1].height);
    }
  });

  it('an apple and a berry do not look the same', () => {
    const sheet = seesawSheet({ items });
    const cell = (name) => sheet.svg.split(`<g transform="translate(0,${sheet.frames[name].y})">`)[1].split('</g>')[0];
    expect(cell('seesaw-apple')).not.toBe(cell('seesaw-berry'));
  });
});
