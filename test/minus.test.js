import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import { createSlots, place } from '../src/obstacles/slots.js';
import {
  transform,
  createMagic,
  feed,
  revert,
  taken,
  isChanged,
  fitsAfter,
  rightPiece,
  pikoPicksMagic,
  machineLevels,
  machineOpen,
  kindRule,
} from '../src/machines/magic/logic.js';

/**
 * The minus-1 machine (machines/magic, kind `minus`) at the lift and the stairs: a piece goes in,
 * the same piece with one less comes out. The obstacle lacks one piece; the piece one higher lies
 * there instead.
 */
const lift = content.catalog.taskType('count-down');
const stairs = content.catalog.taskType('order-size');

const OBSTACLES = [
  {
    name: 'lift',
    type: lift,
    feature: 'n',
    pieces: (p) => p.pieces,
    model: (p) => createSlots(p, { count: p.gaps.length, pieces: p.pieces.map((x) => x.id), check: lift.check }),
  },
  {
    name: 'stairs',
    type: stairs,
    feature: 'len',
    pieces: (p) => p.blocks,
    model: (p) =>
      createSlots(p, {
        count: p.gaps.length,
        pieces: p.blocks.map((b) => b.id),
        check: (params, slot, id) => stairs.check(params, params.gaps[slot], id),
      }),
  },
];

const tasks = function* (o) {
  const maxLevel = content.skills[o.type.skills[0]].maxLevel;
  for (let level = 1; level <= maxLevel; level++)
    for (let seed = 0; seed < 150; seed++) {
      const rng = createRng(seed);
      yield {
        level,
        seed,
        params: o.type.withMachine(o.type.generate({ difficulty: level, rng, age: 6 }), {
          level: 1,
          rng,
          kind: 'minus',
        }),
      };
    }
};

const backToBoard = (m, id) => isChanged(m, id) && revert(m, id);
function help(b, m, r) {
  for (let k = 0; k < 30 && b.open.length; k++) {
    const pick = r ? pikoPicksMagic(b, m, () => r.next()) : rightPiece(b, m);
    expect(pick).not.toBe(null);
    if (pick.back) backToBoard(m, pick.id);
    if (pick.via) feed(m, pick.id);
    const res = place(b, pick.slot, pick.id);
    if (res.fits) taken(m, pick.id);
    else backToBoard(m, pick.id);
  }
}

describe('the minus-1 machine', () => {
  it('takes one away, never below 1, and changes nothing else', () => {
    const rule = { feature: 'n', ...kindRule('minus') };
    expect(transform({ id: 'b0', n: 5 }, [rule])).toEqual({ id: 'b0', n: 4 });
    expect(transform({ id: 'b0', n: 1 }, [rule])).toEqual({ id: 'b0', n: 1 });
    expect(transform({ id: 0, len: 3 }, [{ feature: 'len', ...kindRule('minus') }])).toEqual({ id: 0, len: 2 });
  });

  it('changes a piece once only: put in again, it comes out as it went in', () => {
    const pieces = [{ id: 0, len: 6 }];
    const m = createMagic({ rules: [{ feature: 'len', ...kindRule('minus') }], pieces });
    expect(feed(m, 0)).toMatchObject({ again: false });
    expect(pieces[0].len).toBe(5);
    expect(feed(m, 0)).toMatchObject({ again: true });
    expect(pieces[0].len).toBe(5);
    revert(m, 0);
    expect(pieces[0].len).toBe(6);
  });

  it('has one level, for every child', () => {
    expect(machineLevels('minus')).toEqual([1]);
    expect(machineLevels('magic')).toEqual([1, 2, 3]);
    expect(machineOpen('minus')).toBe(true);
    expect(machineOpen('magic')).toBe(true);
    expect(machineOpen(undefined)).toBe(false);
  });

  it('a partner rule makes the partner to its number (for machines to come)', () => {
    expect(transform({ n: 3 }, [{ feature: 'n', partner: 5 }])).toEqual({ n: 2 });
  });
});

for (const o of OBSTACLES)
  describe(`the ${o.name} with the minus-1 machine`, () => {
    it('lacks one piece; the piece one higher lies there instead, and the machine makes it fit', () => {
      for (const { params, level, seed } of tasks(o)) {
        const where = `level ${level}, seed ${seed}`;
        const pieces = o.pieces(params);
        expect(params.machine.rules, where).toEqual([{ feature: o.feature, add: -1, min: 1 }]);
        expect(new Set(pieces.map((x) => x.id)).size, where).toBe(pieces.length);
        const p = structuredClone(params);
        const b = o.model(p);
        const m = createMagic({ rules: p.machine.rules, pieces: o.pieces(p) });
        // Exactly one gap has no piece that fits as it is; a piece fits it after the machine.
        const lacking = p.gaps.map((_, i) => i).filter((i) => !b.free.some((id) => b.check(p, i, id)));
        expect(lacking.length, where).toBe(1);
        expect(
          b.free.some((id) => fitsAfter(b, m, lacking[0], id)),
          where,
        ).toBe(true);
        // At least one piece for every gap; the lift (and most stairs) keep one more to choose from.
        expect(pieces.length, where).toBeGreaterThanOrEqual(p.gaps.length + (o.name === 'lift' ? 1 : 0));
        help(b, m, null);
        expect(b.open, where).toEqual([]);
      }
    });

    it('the test piece comes out one less, and is not a piece to choose from', () => {
      for (const { params } of tasks(o)) {
        const t = params.machine.tester;
        expect(t[o.feature]).toBeGreaterThanOrEqual(2);
        expect(transform(t, params.machine.rules)[o.feature]).toBe(t[o.feature] - 1);
      }
    });

    it('random play first (machine, gaps, letting go), then help or Piko finishes every time', () => {
      let runs = 0;
      for (const { params, level, seed } of tasks(o))
        for (let trial = 0; trial < 6; trial++) {
          const r = createRng(seed * 31 + trial * 7 + level);
          const p = structuredClone(params);
          const b = o.model(p);
          const m = createMagic({ rules: p.machine.rules, pieces: o.pieces(p) });
          for (let step = 0; step < 16 && b.open.length; step++) {
            const id = r.pick(b.free);
            const what = r.next();
            if (what < 0.45) feed(m, id);
            else if (what < 0.9) {
              const res = place(b, r.pick(b.open), id);
              if (res.fits) taken(m, id);
              else backToBoard(m, id);
            } else backToBoard(m, id);
          }
          help(b, m, trial % 2 ? createRng(seed + trial) : null);
          if (b.open.length) help(b, m, null);
          expect(b.open, `level ${level}, seed ${seed}, trial ${trial}`).toEqual([]);
          runs += 1;
        }
      expect(runs).toBeGreaterThan(2000);
    });
  });
