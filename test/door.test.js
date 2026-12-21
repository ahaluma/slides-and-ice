import { describe, it, expect } from 'vitest';
import { createDoor, throwIn, press, compare, needed, pikoThrows, rescueThrows } from '../src/obstacles/door/logic.js';
import { matchAmount, matchNumeral, completeAmount } from '../src/tasks/amounts/logic.js';
import { createRng } from '../src/core/random.js';
import skills from '../src/data/skills.json';

const throwMany = (door, n) => {
  for (let i = 0; i < n; i++) expect(throwIn(door)).toBe(true);
};
const everyTask = (fn) => {
  for (const task of [matchAmount, matchNumeral, completeAmount])
    for (let level = 1; level <= skills[task.skills[0]].maxLevel; level++)
      for (let seed = 0; seed < 100; seed++)
        for (const eased of [false, true])
          fn(task.generate({ difficulty: level, rng: createRng(seed), eased }), { task, level, eased });
};

describe('the automatic door', () => {
  it('opens when the machine holds exactly the amount and the button is pressed', () => {
    const door = createDoor({ target: 3, basket: 5 });
    throwMany(door, 3);
    expect(door.open).toBe(false); // nothing happens before the button
    expect(press(door)).toEqual({ open: true });
    expect(door).toMatchObject({ open: true, mistakes: 0 });
    expect(throwIn(door)).toBe(false);
  });

  it('too few: shows what is missing, and everything falls back into the basket', () => {
    const door = createDoor({ target: 4, basket: 6 });
    throwMany(door, 2);
    expect(press(door)).toEqual({ open: false, matched: 2, missing: 2, extra: 0, returned: 2 });
    expect(door).toMatchObject({ inside: 0, basket: 6, mistakes: 1, open: false });
  });

  it('too many: shows what is left over, and nothing stopped the child at the right amount', () => {
    const door = createDoor({ target: 2, basket: 4 });
    throwMany(door, 4);
    expect(throwIn(door)).toBe(false); // the basket is empty
    expect(press(door)).toEqual({ open: false, matched: 2, missing: 0, extra: 2, returned: 4 });
    expect(door).toMatchObject({ inside: 0, basket: 4, mistakes: 1 });
  });

  it('pressing with nothing thrown in is a wrong answer too', () => {
    const door = createDoor({ target: 1, basket: 3 });
    expect(press(door).missing).toBe(1);
    expect(door.mistakes).toBe(1);
  });

  it('after a wrong answer the child tries again and can open it', () => {
    const door = createDoor({ target: 3, basket: 5 });
    throwMany(door, 5);
    press(door);
    throwMany(door, 3);
    expect(press(door).open).toBe(true);
    expect(door.mistakes).toBe(1);
  });

  it("completing: the balls that were inside at the start stay, only the child's fall back", () => {
    const door = createDoor({ target: 5, already: 2, basket: 5 });
    expect(needed(door)).toBe(3);
    throwMany(door, 4);
    expect(press(door)).toMatchObject({ open: false, extra: 1, returned: 4 });
    expect(door).toMatchObject({ inside: 2, basket: 5 });
    throwMany(door, 3);
    expect(press(door).open).toBe(true);
  });

  it('compares ball for ball', () => {
    expect(compare(5, 5)).toEqual({ matched: 5, missing: 0, extra: 0 });
    expect(compare(5, 3)).toEqual({ matched: 3, missing: 2, extra: 0 });
    expect(compare(3, 5)).toEqual({ matched: 3, missing: 0, extra: 2 });
  });
});

describe('help at the door', () => {
  it('Piko throws in the right amount about every second time, otherwise one more or one less', () => {
    const rng = createRng(11);
    let right = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      const door = createDoor({ target: 2 + (i % 5), basket: 9 });
      const n = pikoThrows(door, rng.next);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(Math.abs(n - door.target)).toBeLessThanOrEqual(1);
      if (n === door.target) right += 1;
    }
    expect(right / N).toBeGreaterThan(0.45);
    expect(right / N).toBeLessThan(0.55);
  });

  it('Piko adds to what is already inside and never more than the basket holds', () => {
    const rng = createRng(5);
    for (let i = 0; i < 300; i++) {
      const door = createDoor({ target: 5, already: 2, basket: 4 });
      throwIn(door);
      const n = pikoThrows(door, rng.next);
      expect(n).toBeLessThanOrEqual(door.basket);
      expect(Math.abs(n - 2)).toBeLessThanOrEqual(1);
    }
    const full = createDoor({ target: 2, basket: 4 });
    throwMany(full, 3);
    expect(pikoThrows(full, rng.next)).toBe(0);
  });

  it('the emergency solution is exactly what is still needed, and the door opens', () => {
    const door = createDoor({ target: 6, already: 1, basket: 8 });
    throwIn(door);
    throwMany(door, rescueThrows(door));
    expect(press(door).open).toBe(true);
  });
});

describe('the amount tasks', () => {
  it('every task can be answered right, with too few and with too many', () => {
    everyTask((p, { task, level }) => {
      const where = `${task.id} level ${level}`;
      expect(p.target - p.already, where).toBeGreaterThanOrEqual(1); // pressing at once is too few
      expect(p.basket, where).toBeGreaterThanOrEqual(p.target - p.already + 2); // too many is possible
      const door = createDoor(p);
      throwMany(door, p.target - p.already);
      expect(press(door).open, where).toBe(true);
    });
  });

  it('the display shows the amount as a picture of exactly that many balls', () => {
    everyTask((p) => expect(p.display.spots).toHaveLength(p.target));
  });

  it('counting: the machine starts empty', () => {
    for (let level = 1; level <= 5; level++)
      expect(matchAmount.generate({ difficulty: level, rng: createRng(level) }).already).toBe(0);
  });

  it('digit and amount always come together: no task hides the amount or the digit', () => {
    everyTask((p) => {
      expect(p.display).not.toHaveProperty('amount');
      expect(p.display).not.toHaveProperty('numeral');
      expect(p.display.spots).toHaveLength(p.target);
    });
    expect(matchNumeral.generate({ difficulty: 3, rng: createRng(3) }).display.layout).toBe('fives');
  });

  it('completing: some balls are inside, at least one is missing, and the tube is glass so they are seen', () => {
    everyTask((p, { task }) => {
      if (task !== completeAmount) return;
      expect(p.already).toBeGreaterThanOrEqual(1);
      expect(p.already).toBeLessThan(p.target);
      expect(p.tube).toBe('glass');
    });
  });

  it('completing on level 4 is friends of ten: the whole is always ten, 1 to 9 inside', () => {
    const inside = new Set();
    for (let seed = 0; seed < 300; seed++)
      for (const eased of [false, true]) {
        const p = completeAmount.generate({ difficulty: 4, rng: createRng(seed), eased });
        expect(p.target).toBe(10);
        expect(p.display.layout).toBe('fives');
        inside.add(p.already);
      }
    expect([...inside].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('the picture changes with the level: a row, then the die and rows of five, at last scattered', () => {
    const layouts = [1, 2, 3, 4, 5].map(
      (level) => matchAmount.generate({ difficulty: level, rng: createRng(1) }).display.layout,
    );
    expect(layouts).toEqual(['row', 'dice', 'dice', 'fives', 'scattered']);
  });

  it('the tube is glass until the last level: the covered tube comes late', () => {
    const tubes = [1, 2, 3, 4, 5].map((level) => matchAmount.generate({ difficulty: level, rng: createRng(1) }).tube);
    expect(tubes).toEqual(['glass', 'glass', 'glass', 'glass', 'covered']);
  });

  it('eased tasks take the lower half of the numbers of the level', () => {
    const targets = (eased) =>
      new Set(
        Array.from(
          { length: 200 },
          (_, seed) => matchAmount.generate({ difficulty: 2, rng: createRng(seed), eased }).target,
        ),
      );
    expect([...targets(false)].sort()).toEqual([2, 3, 4, 5]);
    expect([...targets(true)].sort()).toEqual([2, 3]);
  });

  it('stays within the numbers Piko can say', () => {
    everyTask((p) => expect(p.target).toBeLessThanOrEqual(10));
  });
});

describe('before Piko helps, the machine is emptied', () => {
  it('gives back what the child threw in, without counting a mistake', async () => {
    const { emptyOut } = await import('../src/obstacles/door/logic.js');
    const door = createDoor({ target: 5, already: 2, basket: 6 });
    throwMany(door, 4);
    expect(emptyOut(door)).toBe(4);
    expect(door).toMatchObject({ inside: 2, basket: 6, mistakes: 0, open: false });
    expect(emptyOut(door)).toBe(0);
  });

  it('leaves an open door alone', async () => {
    const { emptyOut } = await import('../src/obstacles/door/logic.js');
    const door = createDoor({ target: 2, already: 0, basket: 4 });
    throwMany(door, 2);
    press(door);
    expect(emptyOut(door)).toBe(0);
    expect(door.inside).toBe(2);
  });
});
