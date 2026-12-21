/**
 * Automats for skills that came late: the knocking automat (counting strikes), the plug automat
 * (things to their digit), the parcel train (first, second, third) and the lift (counting backward). The task types and the models,
 * without pictures. The shared checks (question, mistake, right answer) are in obstacles.test.js.
 */
import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { countKnocks } from '../src/tasks/knocks/logic.js';
import { ordinalWagon, answerOf } from '../src/tasks/ordinal/logic.js';
import { countDown } from '../src/tasks/count-back/logic.js';
import { crossedWays } from '../src/core/drop.js';
import { createKnock, strike, takeBack, listen, press as pressKnock, ROOM } from '../src/obstacles/knock/logic.js';
import { plugNumeral } from '../src/tasks/plug-numeral/logic.js';
import { createPlugs, plugIn, nextPlug } from '../src/obstacles/plugs/logic.js';
import { cardSpots, nearestSocket, socketOf } from '../src/obstacles/plugs/layout.js';
import { createTrain, load } from '../src/obstacles/train/logic.js';
import { trainSpots, wagonAt, wagonTop, parcelHome, AT as TRAIN, PARCEL } from '../src/obstacles/train/layout.js';
import { floorYs, buttonR, gapAt, AT as LIFT } from '../src/obstacles/lift/layout.js';

const each = (type, levels, fn) => {
  for (const difficulty of levels)
    for (let seed = 0; seed < 150; seed++)
      for (const eased of [false, true])
        fn(type.generate({ difficulty, rng: createRng(seed), eased }), difficulty, eased);
};

describe('knocking automat', () => {
  it('strikes as often as the level wants, one after another, slower when eased', () => {
    const range = { 1: [1, 3], 2: [2, 5], 3: [3, 6], 4: [4, 8], 5: [5, 10] };
    each(countKnocks, [1, 2, 3, 4, 5], (p, d, eased) => {
      expect(p.target).toBeGreaterThanOrEqual(range[d][0]);
      expect(p.target).toBeLessThanOrEqual(range[d][1]);
      expect(p.beats).toHaveLength(p.target);
      for (let i = 1; i < p.beats.length; i++)
        expect(p.beats[i] - p.beats[i - 1]).toBeGreaterThanOrEqual(eased ? 900 : 350);
    });
  });

  it("counts the child's strikes, takes one back, and compares at the button", () => {
    const k = createKnock({ target: 3 });
    expect(listen(k)).toBe(true);
    for (let i = 0; i < 4; i++) strike(k);
    expect(takeBack(k)).toBe(true);
    strike(k);
    expect(pressKnock(k)).toMatchObject({ open: false, knocks: 4, extra: 1 });
    expect(k.knocks).toBe(0);
    expect(k.mistakes).toBe(1);
    for (let i = 0; i < ROOM + 2; i++) strike(k);
    expect(k.knocks).toBe(ROOM);
    k.knocks = 3;
    expect(pressKnock(k).open).toBe(true);
  });
});

describe('plug automat', () => {
  it('three cards of things on the left, each amount once as a digit on the right, one more digit on level 3', () => {
    each(plugNumeral, [1, 2, 3], (p, d, eased) => {
      expect(p.left).toHaveLength(3);
      expect(p.right).toHaveLength(d === 3 && !eased ? 4 : 3);
      expect(new Set(p.left.map((c) => c.n)).size).toBe(3);
      expect(new Set(p.right.map((c) => c.n)).size).toBe(p.right.length);
      expect(p.right.every((c) => c.look === 'digit')).toBe(true);
      p.left.forEach((c, i) => {
        expect(p.right[p.answer[i]].n).toBe(c.n);
        expect(c.look).not.toBe('digit');
        if (c.look !== 'fives') expect(c.spots).toHaveLength(c.n);
        expect(c.n).toBeLessThanOrEqual(10);
      });
      if (d >= 2 && !eased) expect(p.left.some((a) => p.left.some((b) => b.n === a.n + 1))).toBe(true);
    });
  });

  it('a wrong card is a mistake, a socket with a plug takes no second one, all plugs open the door', () => {
    const g = createPlugs({ left: [{}, {}], answer: [1, 0] });
    expect(plugIn(g, 0, 0)).toEqual({ result: 'wrong' });
    expect(g.mistakes).toBe(1);
    expect(plugIn(g, 0, 1)).toEqual({ result: 'in', open: false });
    expect(plugIn(g, 1, 1)).toEqual({ result: 'taken' });
    expect(nextPlug(g)).toBe(1);
    expect(plugIn(g, 1, 0)).toEqual({ result: 'in', open: true });
    expect(g.mistakes).toBe(1);
  });

  it('a plug let go on a card or near its socket goes in there', () => {
    const cards = cardSpots('right', 4);
    const s = socketOf(cards[2], 'right');
    expect(nearestSocket(cards, s.x + 10, s.y - 10)).toBe(2);
    expect(nearestSocket(cards, cards[3].x, cards[3].y)).toBe(3);
    expect(nearestSocket(cards, 100, 100)).toBe(-1);
    // No socket lies on the way from a plug to another socket.
    for (const n of [3, 4]) {
      const lc = cardSpots('left', n);
      const rc = cardSpots('right', n);
      expect(
        crossedWays(
          lc.map((c) => socketOf(c, 'left')),
          rc.map((c) => socketOf(c, 'right')),
          (x, y) => nearestSocket(rc, x, y),
        ),
      ).toEqual([]);
    }
  });
});

describe('parcel train', () => {
  it('counts from the engine, on level 3 from the right', () => {
    each(ordinalWagon, [1, 2, 3], (p, d, eased) => {
      expect(p.wagons).toBe(d === 1 ? 3 : 5);
      expect(p.from).toBe(d === 3 ? 'right' : 'left');
      expect(p.place).toBeLessThanOrEqual(eased ? 3 : p.wagons);
      expect(p.answer).toBe(answerOf(p.wagons, p.place, p.from));
    });
    expect(answerOf(5, 1, 'right')).toBe(4);
    expect(answerOf(5, 2, 'left')).toBe(1);
  });

  it('the wrong wagon is a mistake, the right one opens', () => {
    const t = createTrain({ wagons: 5, answer: 3 });
    expect(load(t, 1).open).toBe(false);
    expect(load(t, 9)).toBe(null);
    expect(t.mistakes).toBe(1);
    expect(load(t, 3).open).toBe(true);
  });

  it('the engine stands on its side and a parcel let go over a wagon goes into it', () => {
    const left = trainSpots(5, 'left');
    const right = trainSpots(5, 'right');
    expect(left.engine.x).toBeLessThan(left.wagons[0].x);
    expect(right.engine.x).toBeGreaterThan(right.wagons[4].x);
    expect(wagonAt(left, left.wagons[2].x + 10, wagonTop() - 20)).toBe(2);
    expect(wagonAt(left, left.wagons[2].x, 100)).toBe(-1);
    expect(wagonAt(left, (left.wagons[1].x + left.wagons[2].x) / 2, wagonTop() + 20)).toBe(-1); // between two wagons nothing
  });

  it('the parcel hangs under the board, over the train, and no wagon lies on the way to another one', () => {
    const home = parcelHome();
    expect(home.y - PARCEL.height / 2).toBeGreaterThan(TRAIN.board.y + TRAIN.board.height);
    for (const n of [3, 5])
      for (const from of ['left', 'right']) {
        const spots = trainSpots(n, from);
        expect(
          crossedWays(
            [home],
            spots.wagons.map((w) => ({ x: w.x, y: wagonTop() + 8 })),
            (x, y) => wagonAt(spots, x, y),
          ),
        ).toEqual([]);
      }
  });
});

describe('lift', () => {
  it('counts down to 1, never misses the top button, and has the missing buttons on the shelf', () => {
    each(countDown, [1, 2, 3], (p, d, eased) => {
      expect(p.numbers.at(-1)).toBe(1);
      expect(p.numbers[0]).toBe(p.top);
      expect(p.gaps).not.toContain(0);
      expect(p.gaps).toHaveLength(d === 3 && !eased ? 2 : 1);
      if (d === 3 && !eased) expect(Math.abs(p.gaps[0] - p.gaps[1])).toBeGreaterThan(1);
      if (d === 2) expect(p.gaps).toEqual([p.at + 1]); // one less than the lit floor
      for (const g of p.gaps) expect(p.pieces.filter((x) => x.n === p.numbers[g])).toHaveLength(1);
      expect(p.pieces.length).toBeGreaterThan(p.gaps.length);
      p.gaps.forEach((g, k) => expect(p.pieces.filter((x) => countDown.check(p, k, x.id))).toHaveLength(1));
    });
  });

  it('the floors fit the tower and a button let go beside a gap goes into it', () => {
    for (const n of [5, 8, 10]) {
      const ys = floorYs(n);
      expect(ys[0]).toBeGreaterThan(LIFT.tower.y);
      expect(ys.at(-1)).toBeLessThan(LIFT.tower.y + LIFT.tower.height);
      expect(buttonR(n) * 2).toBeLessThan(ys[1] - ys[0]);
    }
    const ys = floorYs(10);
    expect(gapAt([4, 6], ys, LIFT.column.x + 20, ys[6] + 10)).toBe(1);
    expect(gapAt([4, 6], ys, 100, ys[6])).toBe(-1);
  });
});
