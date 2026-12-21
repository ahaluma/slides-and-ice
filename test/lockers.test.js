import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { lockerNumeral, doorNumbers } from '../src/tasks/numerals/logic.js';
import { createLockers, tapDoor, listen, rescueDoor, REST_MS } from '../src/obstacles/lockers/logic.js';
import { AT, lockerSpots, grid, digitSize } from '../src/obstacles/lockers/layout.js';
import { generateMission } from '../src/core/generator.js';
import { createLearner, dayNumber } from '../src/core/learner.js';
import { content } from '../src/content.js';
import template from '../src/data/missions/piko-lost.json';
import skills from '../src/data/skills.json';
import meadow from '../src/data/regions/meadow.json';
import forest from '../src/data/regions/forest.json';

const each = (fn) => {
  for (const difficulty of [1, 2, 3])
    for (let seed = 0; seed < 200; seed++)
      for (const eased of [false, true])
        fn(lockerNumeral.generate({ difficulty, rng: createRng(seed), eased }), difficulty, eased);
};

describe('locker wall: the task', () => {
  it('asks a number of the level, with as many doors as the level has', () => {
    const range = { 1: [1, 3], 2: [1, 5], 3: [1, 10] };
    const doors = { 1: 3, 2: 4, 3: 6 };
    each((p, d) => {
      expect(p.target).toBeGreaterThanOrEqual(range[d][0]);
      expect(p.target).toBeLessThanOrEqual(range[d][1]);
      expect(p.numbers).toHaveLength(doors[d]);
      for (const n of p.numbers) expect(n >= range[d][0] && n <= range[d][1]).toBe(true);
    });
  });

  it('has different digits on the doors, exactly one of them the number', () => {
    each((p) => {
      expect(new Set(p.numbers).size).toBe(p.numbers.length);
      expect(p.numbers[p.answer]).toBe(p.target);
      expect(p.numbers.filter((n) => lockerNumeral.check(p, p.numbers.indexOf(n)))).toEqual([p.target]);
    });
  });

  it('has a neighbour of the number from level 2 on, and 6 and 9 on level 3', () => {
    each((p, d) => {
      if (d >= 2) expect(p.numbers.some((n) => Math.abs(n - p.target) === 1)).toBe(true);
      if (d === 3) expect(p.numbers).toEqual(expect.arrayContaining([6, 9]));
    });
  });

  it('keeps the number lower when the child struggled', () => {
    each((p, d, eased) => eased && d === 3 && expect(p.target).toBeLessThanOrEqual(8));
  });

  it('every door can be the right one', () => {
    const seen = new Set();
    for (let seed = 0; seed < 200; seed++)
      seen.add(lockerNumeral.generate({ difficulty: 2, rng: createRng(seed) }).answer);
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
    expect(doorNumbers(2, { min: 1, max: 3, doors: 3 }, createRng(1)).sort()).toEqual([1, 2, 3]);
  });
});

describe('locker wall: the obstacle', () => {
  const p = { target: 4, numbers: [3, 4, 5], answer: 1 };

  it('opens for the right door', () => {
    const l = createLockers(p);
    expect(tapDoor(l, 1)).toEqual({ open: true, number: 4 });
    expect(l.open).toBe(true);
    expect(l.mistakes).toBe(0);
  });

  it('counts a wrong door as a mistake and remembers it', () => {
    const l = createLockers(p);
    expect(tapDoor(l, 2)).toEqual({ open: false, number: 5 });
    expect(l.mistakes).toBe(1);
    expect(l.tried).toEqual([2]);
    expect(tapDoor(l, 9)).toBe(null);
    expect(REST_MS).toBeGreaterThanOrEqual(1000);
  });

  it('lets the child listen again as often as it wants, without a mistake', () => {
    const l = createLockers(p);
    expect(listen(l)).toBe(true);
    expect(listen(l)).toBe(true);
    expect(l.listens).toBe(2);
    expect(l.mistakes).toBe(0);
    tapDoor(l, 1);
    expect(listen(l)).toBe(false);
  });

  it('knows the right door for the rescue', () => expect(rescueDoor(createLockers(p))).toBe(1));
});

describe('locker wall: where things stand', () => {
  for (const n of [3, 4, 6]) {
    it(`${n} doors are big, apart and inside the wall`, () => {
      const spots = lockerSpots(n);
      const w = AT.wall;
      expect(spots).toHaveLength(n);
      expect(grid(n).cols * grid(n).rows).toBe(n);
      for (const s of spots) {
        expect(s.width).toBeGreaterThanOrEqual(100);
        expect(s.height).toBeGreaterThanOrEqual(150);
        expect(s.x).toBeGreaterThan(w.x);
        expect(s.y).toBeGreaterThan(w.y);
        expect(s.x + s.width).toBeLessThan(w.x + w.width);
        expect(s.y + s.height).toBeLessThan(w.y + w.height);
        expect(digitSize(s, 10)).toBeGreaterThanOrEqual(48);
      }
      for (const a of spots)
        for (const b of spots) {
          if (a === b) continue;
          const apart =
            a.x + a.width + 16 <= b.x ||
            b.x + b.width + 16 <= a.x ||
            a.y + a.height + 16 <= b.y ||
            b.y + b.height + 16 <= a.y;
          expect(apart).toBe(true);
        }
    });
  }

  it('the wall stands clear of the child and Piko, and before the door', () => {
    expect(AT.wall.x).toBeGreaterThan(AT.child.x + 120);
    expect(AT.wall.x + AT.wall.width).toBeLessThan(AT.door.x - AT.door.width / 2);
    expect(AT.speaker.y).toBeLessThan(AT.wall.y);
  });
});

describe('locker wall: only where Piko can be heard', () => {
  const regions = { meadow, forest };
  const DAY = dayNumber(new Date(2026, 0, 10));
  const learner = () => {
    const l = createLearner(skills);
    l.missionsCompleted = 20;
    // Counting is shown and every other skill has been played once: digits are in the focus.
    for (const id of ['sort', 'one-to-one', 'count']) l.skills[id].level = 2;
    for (const [id, st] of Object.entries(l.skills)) if (id !== 'numerals') st.attempts = 1;
    return l;
  };
  const kinds = (sound) => {
    const seen = new Set();
    const asked = new Set();
    for (let seed = 0; seed < 60; seed++) {
      const m = generateMission({
        template,
        regions,
        learner: learner(),
        catalog: content.catalog,
        skills,
        seed,
        age: 5,
        day: DAY,
        sound,
      });
      for (const t of Object.values(m.tasks)) {
        seen.add(t.obstacle);
        asked.add(t.skill);
      }
    }
    return { seen, asked };
  };

  it('a catalog for a silent device has no locker wall and does not ask for digits', () => {
    const quiet = content.catalog.quiet();
    expect(Object.keys(quiet.obstacles)).not.toContain('lockers');
    expect(quiet.taskTypesFor('numerals', 'node')).toEqual([]);
    expect(Object.keys(content.catalog.obstacles)).toContain('lockers');
  });

  it('a round on a device that can speak can bring the locker wall; on a silent one never', () => {
    expect(kinds(true).seen.has('lockers')).toBe(true);
    const silent = kinds(false);
    expect(silent.seen.has('lockers')).toBe(false);
    expect(silent.asked.has('numerals')).toBe(false);
  });
});
