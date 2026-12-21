import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { changeFive } from '../src/tasks/five-frame/logic.js';
import {
  createChange,
  putIn,
  takeOut,
  press,
  amount,
  trayPlaces,
  piecesFor,
  REST_MS,
} from '../src/obstacles/change/logic.js';
import { AT, BALL, ROD, GRAB, TRAY, cells, shelfSpots, catches } from '../src/obstacles/change/layout.js';

const each = (fn) => {
  for (const difficulty of [1, 2, 3])
    for (let seed = 0; seed < 200; seed++)
      for (const eased of [false, true])
        fn(changeFive.generate({ difficulty, rng: createRng(seed), eased }), difficulty, eased);
};

describe('change automat: the task', () => {
  it('asks amounts of the level, with dots only for beginners or after a struggle', () => {
    const range = { 1: [6, 7], 2: [6, 10], 3: [3, 10] };
    each((p, d, eased) => {
      expect(p.target).toBeGreaterThanOrEqual(range[d][0]);
      expect(p.target).toBeLessThanOrEqual(range[d][1]);
      expect(p.dots).toBe(d === 1 || eased);
    });
  });

  it('always has enough on the shelf, but never enough singles for 6 or more', () => {
    each((p) => {
      expect(p.rods * 5 + p.ones).toBeGreaterThan(p.target);
      if (p.target >= 6) expect(p.ones).toBeLessThan(p.target);
      expect(piecesFor(createChange(p), p.target)).not.toBe(null);
    });
  });
});

describe('change automat: the obstacle', () => {
  const p = { target: 7, rods: 2, ones: 4 };

  it('opens with a rod and two singles', () => {
    const c = createChange(p);
    for (const id of ['r0', 'o0', 'o1']) expect(putIn(c, id)).toEqual({ result: 'in' });
    expect(amount(c)).toBe(7);
    expect(press(c)).toEqual({ open: true, amount: 7 });
    expect(c.mistakes).toBe(0);
  });

  it('fills whole rows with rods first, singles after them', () => {
    const c = createChange(p);
    putIn(c, 'o0');
    putIn(c, 'r0');
    putIn(c, 'o1');
    expect(trayPlaces(c)).toEqual({ r0: { row: 0, cell: 0 }, o0: { row: 1, cell: 0 }, o1: { row: 1, cell: 1 } });
  });

  it('lets a piece out again, and a piece beyond ten bounces back without a mistake', () => {
    const c = createChange(p);
    putIn(c, 'r0');
    putIn(c, 'r1');
    expect(putIn(c, 'o0')).toEqual({ result: 'full' });
    expect(takeOut(c, 'r1')).toBe(true);
    expect(amount(c)).toBe(5);
    expect(c.mistakes).toBe(0);
  });

  it('a wrong amount is a mistake: it says what is missing or too many, and the tray empties', () => {
    const c = createChange(p);
    putIn(c, 'r0');
    expect(press(c)).toEqual({ open: false, amount: 5, missing: 2, extra: 0 });
    putIn(c, 'r0');
    putIn(c, 'r1');
    expect(press(c)).toEqual({ open: false, amount: 10, missing: 0, extra: 3 });
    expect(c.mistakes).toBe(2);
    expect(c.inside).toEqual([]);
    expect(REST_MS).toBeGreaterThanOrEqual(1000);
  });

  it('the help takes rods first', () => {
    const c = createChange(p);
    expect(piecesFor(c, 7)).toEqual(['r0', 'o0', 'o1']);
    expect(piecesFor(c, 10)).toEqual(['r0', 'r1']);
    expect(piecesFor(c, 3)).toEqual(['o0', 'o1', 'o2']);
  });
});

describe('change automat: where things stand', () => {
  it('a rod in the frame lies on the five cells of its row', () => {
    const rows = cells();
    for (const row of rows)
      for (let k = 0; k < 5; k++) expect(row[k].x).toBeCloseTo(row[2].x + (k - 2) * BALL.step * TRAY);
    const t = AT.tray;
    for (const row of rows) {
      expect(row[0].x - BALL.r * TRAY).toBeGreaterThan(t.x);
      expect(row[4].x + BALL.r * TRAY).toBeLessThan(t.x + t.width);
      expect(row[0].y - (ROD.height * TRAY) / 2).toBeGreaterThanOrEqual(t.y);
      expect(row[0].y + (ROD.height * TRAY) / 2).toBeLessThanOrEqual(t.y + t.height);
    }
    expect(rows[1][0].y - rows[0][0].y).toBeGreaterThanOrEqual(ROD.height * TRAY);
    expect(AT.button.y - AT.button.r).toBeGreaterThan(t.y + t.height);
  });

  it('the pieces lie apart on the high shelf, above the heads of the child and Piko, clear of the machine', () => {
    const { rods, ones } = shelfSpots(2, 4);
    expect(rods[1].x - rods[0].x).toBeGreaterThanOrEqual(ROD.width + 16);
    for (let i = 1; i < ones.length; i++) expect(ones[i].x - ones[i - 1].x).toBeGreaterThanOrEqual(2 * BALL.one + 30);
    for (const s of [...rods, ...ones]) {
      expect(s.y).toBeLessThan(AT.child.y - 200);
      expect(s.x).toBeGreaterThan(0);
    }
    expect(rods[1].x + ROD.width / 2).toBeLessThan(AT.machine.x - 10);
    expect(GRAB).toBeGreaterThan(BALL.one);
    expect(catches(AT.slot.x, AT.slot.y)).toBe(true);
    expect(catches(AT.shelf.x, AT.shelf.boards[0] - 30)).toBe(false);
    expect(AT.machine.x + AT.machine.width).toBeLessThan(AT.door.x - AT.door.width / 2);
  });
});
