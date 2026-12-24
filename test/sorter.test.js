import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { sortPieces } from '../src/tasks/sort/logic.js';
import {
  createSorter,
  putIn,
  homeOf,
  stillWanted,
  showOne,
  pikoPicks,
  rescuePieces,
} from '../src/obstacles/sorter/logic.js';
import { AT, SIZE, compartmentSpots, boardSpots, boardOf, catchSlot, GRAB } from '../src/obstacles/sorter/layout.js';
import { crossedWays } from '../src/core/drop.js';

const each = (fn) => {
  for (const difficulty of [1, 2, 3])
    for (let seed = 0; seed < 200; seed++)
      for (const eased of [false, true])
        fn(sortPieces.generate({ difficulty, rng: createRng(seed), eased }), difficulty);
};

describe('sorting: the task', () => {
  it('sorts by colour, then shape, then size', () => {
    each((p, d) => expect(p.feature).toBe({ 1: 'color', 2: 'shape', 3: 'size' }[d]));
  });

  it('never has a green piece', () => {
    each((p) => p.pieces.forEach((x) => expect(x.color).not.toBe('green')));
  });

  it('mixes the other features from level 2 on, so they do not help', () => {
    let mixed = 0;
    each((p, d) => {
      if (d === 1) p.pieces.forEach((x) => expect([x.shape, x.size]).toEqual(['circle', 'medium']));
      if (d >= 2 && new Set(p.pieces.map((x) => x.color)).size > 1) mixed += 1;
      if (d === 3 && new Set(p.pieces.map((x) => x.shape)).size > 1) mixed += 1;
    });
    expect(mixed).toBeGreaterThan(600);
  });

  it('has three different slots, and exactly as many pieces as fit into each compartment', () => {
    each((p) => {
      expect(new Set(p.values).size).toBe(3);
      for (const v of p.values) expect(p.pieces.filter((x) => x[p.feature] === v).length).toBe(p.per);
      expect(p.pieces.length).toBe(3 * p.per);
      for (const x of p.pieces) expect(p.values).toContain(x[p.feature]);
    });
  });
});

describe('sorting: the machine', () => {
  const p = sortPieces.generate({ difficulty: 1, rng: createRng(3) });

  it('takes a piece in the slot of its kind, and opens when all compartments are full', () => {
    const s = createSorter(p);
    const order = [...p.pieces];
    let opened = false;
    for (const x of order) {
      const r = putIn(s, x.id, homeOf(s, x.id));
      opened = opened || r.open;
    }
    expect(opened).toBe(true);
    expect(s.mistakes).toBe(0);
  });

  it('sends a piece in the wrong slot back as a mistake', () => {
    const s = createSorter(p);
    const x = p.pieces[0];
    expect(putIn(s, x.id, (homeOf(s, x.id) + 1) % 3)).toMatchObject({ result: 'wrong', open: false });
    expect(s.mistakes).toBe(1);
    expect(stillWanted(s)).toContain(x.id);
  });

  it('sends a piece into a full compartment back, but that is no mistake', () => {
    // The task never has a piece too many; here one is added.
    const pieces = [...p.pieces, { ...p.pieces[0], id: p.pieces.length }];
    const s = createSorter({ ...p, pieces });
    const home = homeOf(s, 0);
    const same = pieces.filter((x) => homeOf(s, x.id) === home);
    for (const x of same.slice(0, p.per)) putIn(s, x.id, home);
    expect(putIn(s, same[p.per].id, home)).toMatchObject({ result: 'full' });
    expect(s.mistakes).toBe(0);
  });

  it('help: the hand knows where, Piko is a guess, the rescue leaves the last piece to the child', () => {
    each((q) => {
      const s = createSorter(q);
      const one = showOne(s);
      expect(homeOf(s, one.id)).toBe(one.index);
      expect(pikoPicks(s, () => 0.1)).toEqual(one);
      const plan = rescuePieces(s);
      for (const { id, index } of plan) expect(putIn(s, id, index).result).toBe('in');
      expect(s.open).toBe(false);
      expect(stillWanted(s).length).toBeGreaterThanOrEqual(1);
    });
  });
});

describe('sorting: where things are', () => {
  it('the pieces on the board keep clear gaps between their grab areas, and no funnel catches them there', () => {
    for (const r of [SIZE.tray.small, SIZE.tray.medium, SIZE.tray.big]) {
      const s = boardSpots(Array(6).fill(r));
      for (let i = 0; i < s.length; i++)
        for (let k = i + 1; k < s.length; k++)
          expect(Math.hypot(s[i].x - s[k].x, s[i].y - s[k].y)).toBeGreaterThan(2 * GRAB + 2);
      for (const q of s) {
        expect(q.y - r).toBeGreaterThan(10);
        expect(catchSlot(q.x, q.y)).toBe(-1);
      }
    }
  });

  it('the board hangs over the machine, clear of the back button, and each piece stands on it', () => {
    const b = boardOf(6); // three slots of two
    expect(b.x - b.width / 2).toBeGreaterThanOrEqual(300); // clear of the way back and the help button
    expect(b.x + b.width / 2).toBeLessThan(1100);
    const s = boardSpots([SIZE.tray.big, SIZE.tray.small]);
    expect(s[1].y + SIZE.tray.small).toBe(s[0].y + SIZE.tray.big);
  });

  it('no funnel lies on the way to another one, from any piece, whatever its size', () => {
    const aims = AT.slots.map((s) => ({ x: s.x, y: AT.funnel.y }));
    for (const r of [SIZE.tray.small, SIZE.tray.medium, SIZE.tray.big])
      for (const n of [3, 6]) expect(crossedWays(boardSpots(Array(n).fill(r)), aims, catchSlot)).toEqual([]);
  });

  it('even a small piece is big enough to see, and the sizes stay easy to tell apart', () => {
    expect(SIZE.tray.small).toBeGreaterThanOrEqual(22);
    expect(SIZE.tray.medium / SIZE.tray.small).toBeGreaterThan(1.25);
    expect(SIZE.tray.big / SIZE.tray.medium).toBeGreaterThan(1.25);
    expect(GRAB).toBeGreaterThanOrEqual(SIZE.tray.big);
  });

  it('the compartments hold their pieces apart, inside the machine', () => {
    for (let i = 0; i < 3; i++) {
      const s = compartmentSpots(i, 2);
      expect(s[0].y - s[1].y).toBeGreaterThan(2 * SIZE.inside.big + 4);
      for (const q of s) expect(q.y - SIZE.inside.big).toBeGreaterThan(AT.compartment.top);
    }
    for (let i = 1; i < 3; i++) expect(AT.slots[i].x - AT.slots[i - 1].x).toBeGreaterThan(AT.compartment.width + 10);
  });

  it('a slot takes a piece let go at its funnel or in its column; between the columns nothing', () => {
    AT.slots.forEach((s, i) => expect(catchSlot(s.x + 10, AT.mark.y)).toBe(i));
    // Each slot takes its whole column, from the mark down to the bottom of its compartment.
    AT.slots.forEach((s, i) => {
      for (const y of [AT.mark.y - AT.mark.r, AT.slot.y, AT.compartment.bottom])
        for (const dx of [-50, 50]) expect(catchSlot(s.x + dx, y)).toBe(i);
    });
    AT.slots.forEach((s, i) => expect(catchSlot(s.x, AT.funnel.y - 40)).toBe(i));
    for (let i = 1; i < 3; i++) expect(catchSlot((AT.slots[i - 1].x + AT.slots[i].x) / 2, AT.slot.y)).toBe(-1);
    expect(catchSlot(AT.board.x, AT.board.top - 40)).toBe(-1);
  });
});
