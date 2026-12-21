import { describe, it, expect } from 'vitest';
import {
  AT,
  STAGE,
  basketSpots,
  tubeSpots,
  displayLayout,
  counterSpots,
  counterSpots,
  compareSpots,
  BASKET_ROOM,
  BASKET_BALL,
  TUBE_ROOM,
} from '../src/obstacles/door/layout.js';
import { matchAmount, matchNumeral, completeAmount } from '../src/tasks/amounts/logic.js';
import { createRng } from '../src/core/random.js';
import matchAmountLevels from '../src/data/tasks/match-amount.json';
import matchNumeralLevels from '../src/data/tasks/match-numeral.json';
import completeAmountLevels from '../src/data/tasks/complete-amount.json';

const TASKS = [
  [matchAmount, matchAmountLevels],
  [matchNumeral, matchNumeralLevels],
  [completeAmount, completeAmountLevels],
];
/** Every task type on every level, many times, also eased. */
const all = () => {
  const list = [];
  for (const [type, table] of TASKS)
    for (const level of Object.keys(table.levels))
      for (let seed = 1; seed <= 60; seed++)
        list.push({
          id: `${type.id} level ${level} seed ${seed}`,
          params: type.generate({ difficulty: Number(level), rng: createRng(seed), eased: seed % 5 === 0 }),
        });
  return list;
};

describe('the close-up of the automatic door', () => {
  it('stands in order from left to right: basket, machine, door, slide', () => {
    expect(AT.piko.x).toBeLessThan(AT.child.x);
    expect(AT.child.x).toBeLessThan(AT.basket.x - 120);
    expect(AT.basket.x + 110).toBeLessThan(AT.machine.x);
    expect(AT.machine.x + AT.machine.width).toBeLessThan(AT.door.x - AT.door.width / 2);
    expect(AT.slide.x).toBeGreaterThan(AT.door.x);
    expect(AT.machine.y + AT.machine.height).toBeLessThanOrEqual(STAGE.ground);
  });

  it('the slot is over the tube, and the button is big enough for a small finger', () => {
    expect(AT.slot.x).toBeCloseTo(AT.tube.x + AT.tube.width / 2, 5);
    expect(AT.slot.y).toBeLessThan(AT.tube.y);
    expect(AT.button.r * 2).toBeGreaterThanOrEqual(80);
    // A ball let go at the button is not thrown in.
    expect(Math.hypot(AT.button.x - AT.slot.x, AT.button.y - AT.slot.y)).toBeGreaterThan(AT.slot.reach);
  });

  it('the basket has a place for every ball of every task, and no two balls lie on each other', () => {
    const spots = basketSpots();
    expect(spots).toHaveLength(BASKET_ROOM);
    for (const { id, params } of all()) expect(params.basket, id).toBeLessThanOrEqual(BASKET_ROOM);
    for (let i = 0; i < spots.length; i++)
      for (let j = 0; j < i; j++)
        expect(Math.hypot(spots[i].x - spots[j].x, spots[i].y - spots[j].y)).toBeGreaterThan(BASKET_BALL * 1.5);
    // Every ball can be grabbed: at least its upper half looks out of the basket.
    for (const s of spots) expect(s.y).toBeLessThanOrEqual(AT.basket.rim);
  });

  it('the tube holds every ball the child could throw in, inside its glass', () => {
    for (const { id, params } of all()) {
      const room = params.already + params.basket;
      expect(room, id).toBeLessThanOrEqual(TUBE_ROOM);
      const { r, spots } = tubeSpots(room);
      expect(spots.length, id).toBeGreaterThanOrEqual(room);
      for (const s of spots.slice(0, room)) {
        expect(s.x - r).toBeGreaterThanOrEqual(AT.tube.x);
        expect(s.x + r).toBeLessThanOrEqual(AT.tube.x + AT.tube.width);
        expect(s.y - r, id).toBeGreaterThanOrEqual(AT.tube.y);
        expect(s.y + r).toBeLessThanOrEqual(AT.tube.y + AT.tube.height);
      }
    }
  });

  it('balls in the tube can be counted: none hides another', () => {
    for (const room of [1, 4, 5, 8, 9, 14]) {
      const { r, spots } = tubeSpots(room);
      for (let i = 0; i < room; i++)
        for (let j = 0; j < i; j++)
          expect(Math.hypot(spots[i].x - spots[j].x, spots[i].y - spots[j].y), `room ${room}`).toBeGreaterThan(r * 1.5);
    }
  });

  it('few balls are big, many are smaller', () => {
    expect(tubeSpots(3).r).toBeGreaterThan(tubeSpots(7).r);
    expect(tubeSpots(7).r).toBeGreaterThan(tubeSpots(12).r);
  });

  it('the display shows the whole amount inside its frame, every ball apart from the others', () => {
    for (const { id, params } of all()) {
      const { balls } = displayLayout(params);
      expect(balls, id).toHaveLength(params.target);
      for (const b of balls) {
        expect(b.r, id).toBeGreaterThanOrEqual(5.5); // ten scattered balls are the smallest
        expect(b.x - b.r, id).toBeGreaterThanOrEqual(AT.display.x);
        expect(b.x + b.r, id).toBeLessThanOrEqual(AT.display.x + AT.display.width);
        expect(b.y - b.r, id).toBeGreaterThanOrEqual(AT.display.y);
        expect(b.y + b.r, id).toBeLessThanOrEqual(AT.display.y + AT.display.height);
      }
      for (let i = 0; i < balls.length; i++)
        for (let j = 0; j < i; j++)
          expect(Math.hypot(balls[i].x - balls[j].x, balls[i].y - balls[j].y), id).toBeGreaterThanOrEqual(
            balls[i].r * 2,
          );
    }
  });

  it('a digit never stands alone: every display shows the digit and its amount beside it', () => {
    for (const { id, params } of all()) {
      const { digit, balls } = displayLayout(params);
      expect(digit.text, id).toBe(String(params.target));
      expect(balls, id).toHaveLength(params.target);
      expect(digit.x, id).toBeGreaterThan(AT.display.x);
      // The digit keeps to the left; no ball of the amount lies on it.
      for (const b of balls) expect(b.x - b.r, id).toBeGreaterThan(digit.x + 12);
    }
  });

  it('the slot catches a ball from well beside it, but never one that is only lifted and put down in the basket', () => {
    expect(AT.slot.reach).toBeGreaterThanOrEqual(105);
    for (const s of basketSpots())
      expect(Math.hypot(s.x - AT.slot.x, s.y - AT.slot.y)).toBeGreaterThan(AT.slot.reach + 8);
  });

  it('the display is smaller than the machine and leaves room above the slot', () => {
    expect(AT.display.width).toBeLessThan(AT.machine.width - 60);
    expect(AT.slot.y - (AT.display.y + AT.display.height)).toBeGreaterThanOrEqual(50);
  });

  it('the counter has a lamp for every ball the machine can hold, in rows of five, beside the tube', () => {
    for (const { id, params } of all()) {
      const room = params.already + params.basket;
      const lamps = counterSpots(room);
      expect(lamps.length, id).toBeGreaterThanOrEqual(Math.max(10, room));
      expect(lamps.length % 5, id).toBe(0);
      for (let i = 0; i < lamps.length; i++) {
        expect(lamps[i].y, id).toBe(lamps[i - (i % 5)].y);
        expect(lamps[i].x, id).toBeGreaterThan(AT.tube.x + AT.tube.width + 20);
        expect(lamps[i].x, id).toBeLessThan(AT.machine.x + AT.machine.width - 12);
        expect(lamps[i].y, id).toBeGreaterThan(AT.display.y + AT.display.height + 12);
        expect(lamps[i].y, id).toBeLessThan(AT.button.y - AT.button.r);
        for (let j = 0; j < i; j++)
          expect(Math.hypot(lamps[i].x - lamps[j].x, lamps[i].y - lamps[j].y), id).toBeGreaterThanOrEqual(18);
      }
    }
    expect(counterSpots(4)).toHaveLength(10);
    expect(counterSpots(13)).toHaveLength(15);
  });

  it('comparing pairs one ball with one ball of the display; what is left over lines up above the machine', () => {
    const { balls } = displayLayout(matchAmount.generate({ difficulty: 2, rng: createRng(3) }));
    const n = balls.length;
    const less = compareSpots(balls, n - 1);
    expect(less).toHaveLength(n - 1);
    expect(less.every((s) => !s.extra)).toBe(true);
    less.forEach((s, i) => expect(Math.hypot(s.x - balls[i].x, s.y - balls[i].y)).toBeLessThan(balls[i].r));
    const more = compareSpots(balls, n + 2);
    expect(more.filter((s) => s.extra)).toHaveLength(2);
    for (const s of more.filter((x) => x.extra)) expect(s.y + s.r).toBeLessThan(AT.machine.y);
    expect(compareSpots(balls, 0)).toEqual([]);
  });
});
