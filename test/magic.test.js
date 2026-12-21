import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import { createStones, place, nextHole } from '../src/obstacles/stones/logic.js';
import {
  MAGIC,
  magicLevel,
  transform,
  createMagic,
  feed,
  revert,
  taken,
  isChanged,
  fitsAfter,
  rightPiece,
  pikoPicksMagic,
} from '../src/machines/magic/logic.js';
import { createRng as rngOf } from '../src/core/random.js';

const type = content.catalog.taskType('shapes');
const levels = Object.keys(MAGIC.levels).map(Number);
const tasks = function* () {
  for (let shapes = 1; shapes <= content.skills.shapes.maxLevel; shapes++)
    for (const level of levels)
      for (let seed = 0; seed < 60; seed++) {
        const rng = createRng(seed);
        yield {
          shapes,
          level,
          seed,
          params: type.withMachine(type.generate({ difficulty: shapes, rng, age: 6 }), { level, rng }),
        };
      }
};

/** Plays a bridge to the end with the machine, the way a child who knows does. */
function solve(params) {
  const p = structuredClone(params);
  const b = createStones(p, type.check);
  const m = createMagic({ rules: p.machine.rules, pieces: p.stones });
  let fed = 0;
  for (let n = 0; n < 20 && b.open.length; n++) {
    const r = rightPiece(b, m);
    if (!r) return null;
    if (r.via) {
      feed(m, r.id);
      fed += 1;
    }
    expect(place(b, r.slot, r.id).fits).toBe(true);
    taken(m, r.id);
  }
  return b.open.length ? null : fed;
}

describe('the magic machine: what it changes', () => {
  it('changes only the features its rules name, one machine after the other', () => {
    const red = { id: 0, shape: 'square', size: 'big', color: 1, angle: 30 };
    expect(transform(red, [{ feature: 'color', to: 2 }])).toEqual({ ...red, color: 2 });
    expect(
      transform(red, [
        { feature: 'color', to: 2 },
        { feature: 'shape', to: 'triangle' },
      ]),
    ).toEqual({ ...red, color: 2, shape: 'triangle' });
    expect(transform(red, [{ feature: 'shape', to: 'circle' }]).angle).toBe(0);
    expect(red.color).toBe(1);
  });

  it("the machine level follows the child's level of transform, within the three there are", () => {
    expect(magicLevel(1)).toBe(1);
    expect(magicLevel(3)).toBe(3);
    expect(magicLevel(9)).toBe(3);
    expect(magicLevel(0)).toBe(1);
  });

  it('the piece that waits at the mouth goes back as it was when the next one goes in; nothing is lost', () => {
    const pieces = [
      { id: 0, color: 1 },
      { id: 1, color: 3 },
    ];
    const m = createMagic({ rules: [{ feature: 'color', to: 2 }], pieces });
    expect(feed(m, 0)).toMatchObject({ id: 0, back: null });
    expect(pieces[0].color).toBe(2);
    expect(isChanged(m, 0)).toBe(true);
    expect(feed(m, 1).back).toBe(0);
    expect(pieces[0].color).toBe(1);
    expect(m.out).toBe(1);
    revert(m, 1);
    expect(pieces[1].color).toBe(3);
    expect(m.out).toBe(null);
    feed(m, 0);
    taken(m, 0);
    expect(m.out).toBe(null);
    expect(m.runs).toBe(3);
  });
});

describe('the stone bridge with the magic machine', () => {
  it('every hole has a colour; without the machine the bridge cannot be finished, with it it can', () => {
    for (const { params, level, seed } of tasks()) {
      const where = `level ${level}, seed ${seed}`;
      expect(
        params.holes.every((h) => h.color != null),
        where,
      ).toBe(true);
      expect(
        params.machine.rules.map((r) => r.feature),
        where,
      ).toEqual(MAGIC.levels[level].rules);
      expect(new Set(params.stones.map((s) => s.id)).size, where).toBe(params.stones.length);
      // Without the machine: some hole has no stone.
      const p = structuredClone(params);
      const b = createStones(p, type.check);
      const lacking = p.holes.filter((_, i) => !p.stones.some((s) => type.check(p, i, s.id)));
      expect(lacking.length, where).toBe(Math.min(MAGIC.levels[level].raw, p.holes.length));
      expect(nextHole(b), where).toBe(0);
      expect(solve(params), where).toBe(lacking.length);
    }
  });

  it('one stone never fits, not even after the machine, so a mistake is possible', () => {
    for (const { params, level, seed } of tasks()) {
      const p = structuredClone(params);
      const b = createStones(p, type.check);
      const m = createMagic({ rules: p.machine.rules, pieces: p.stones });
      const never = p.stones.filter((s) =>
        p.holes.every((_, i) => !type.check(p, i, s.id) && !fitsAfter(b, m, i, s.id)),
      );
      expect(never.length, `level ${level}, seed ${seed}`).toBeGreaterThanOrEqual(1);
    }
  });

  it('the test stone shows a change: it comes out different', () => {
    for (const { params } of tasks()) {
      const t = params.machine.tester;
      expect(transform(t, params.machine.rules)).not.toEqual(t);
    }
  });

  it("Piko's try goes through the machine when the machine makes his stone fit", () => {
    const params = type.withMachine(type.generate({ difficulty: 1, rng: createRng(3), age: 4 }), {
      level: 1,
      rng: createRng(3),
    });
    const p = structuredClone(params);
    const b = createStones(p, type.check);
    const m = createMagic({ rules: p.machine.rules, pieces: p.stones });
    const right = rightPiece(b, m);
    const pick = pikoPicksMagic(b, m, () => 0);
    expect(pick).toEqual(right);
    // Put the stones in until a hole needs the machine.
    for (;;) {
      const r = rightPiece(b, m);
      if (r.via) {
        expect(pikoPicksMagic(b, m, () => 0)).toEqual({ ...r, via: true });
        break;
      }
      place(b, r.slot, r.id);
    }
  });
});

describe('whatever the child does, the bridge with the machine can always be finished', () => {
  /** Plays like the close-up does: a changed stone that goes back to the board goes back as it was. */
  const backToBoard = (m, id) => isChanged(m, id) && revert(m, id);
  const help = (b, m, r) => {
    for (let k = 0; k < 30 && b.open.length; k++) {
      const pick = r ? pikoPicksMagic(b, m, () => r.next()) : rightPiece(b, m);
      expect(pick).not.toBe(null);
      if (pick.back) backToBoard(m, pick.id);
      if (pick.via) feed(m, pick.id);
      const res = place(b, pick.slot, pick.id);
      if (res.fits) taken(m, pick.id);
      else backToBoard(m, pick.id);
    }
  };

  it('random play first (machine, holes, letting go), then the rescue finishes every bridge', () => {
    let runs = 0;
    for (let shapes = 1; shapes <= content.skills.shapes.maxLevel; shapes++)
      for (const level of levels)
        for (const age of [4, 5, 6])
          for (let seed = 0; seed < 100; seed++) {
            const rng = createRng(seed);
            const params = type.withMachine(type.generate({ difficulty: shapes, rng, age }), { level, rng });
            for (let trial = 0; trial < 5; trial++) {
              const r = rngOf(seed * 31 + trial * 7 + level);
              const p = structuredClone(params);
              const b = createStones(p, type.check);
              const m = createMagic({ rules: p.machine.rules, pieces: p.stones });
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
              help(b, m, null);
              expect(b.open, `shapes ${shapes}, machine ${level}, age ${age}, seed ${seed}, trial ${trial}`).toEqual(
                [],
              );
              runs += 1;
            }
          }
    expect(runs).toBe(3 * levels.length * 3 * 100 * 5);
  });

  it("Piko's tries (right about every second time) never get stuck either", () => {
    for (const level of levels)
      for (let seed = 0; seed < 200; seed++) {
        const rng = createRng(seed);
        const p = type.withMachine(type.generate({ difficulty: 2, rng, age: 6 }), { level, rng });
        const b = createStones(p, type.check);
        const m = createMagic({ rules: p.machine.rules, pieces: p.stones });
        help(b, m, rngOf(seed));
        if (b.open.length) help(b, m, null);
        expect(b.open).toEqual([]);
      }
  });
});

describe('the picture on the machine', () => {
  it('shows three different stones before and the one they all become, for every part', async () => {
    const { signs } = await import('../src/view/magicart.js');
    for (const { params } of tasks()) {
      const parts = signs(params.machine.tester, params.machine.rules);
      expect(parts).toHaveLength(params.machine.rules.length);
      for (const { before, after, rule } of parts) {
        expect(before).toHaveLength(3);
        expect(new Set(before.map((b) => b[rule.feature])).size).toBe(3);
        expect(before.every((b) => b[rule.feature] !== rule.to)).toBe(true);
        for (const b of before)
          expect(transform(b, [rule])).toMatchObject({ shape: after.shape, color: after.color, size: after.size });
      }
    }
  });
});

describe('the magic machine in the learner model', () => {
  it('a bridge with the machine counts for its own skill and, besides, for transforming', async () => {
    const { generateMission } = await import('../src/core/generator.js');
    const { createLearner } = await import('../src/core/learner.js');
    const { Round } = await import('../src/core/round.js');
    const learner = createLearner(content.skills);
    learner.missionsCompleted = 12;
    learner.skills.count.level = 2;
    learner.stamina = { size: 4, round: null, log: [] }; // long enough for a stretch: the machine stands at one
    Object.assign(learner.skills.shapes, { level: 2, attempts: 8, review: { level: 1, step: 0, due: 1e9 } });
    let mission = null;
    for (let seed = 0; !mission && seed < 500; seed++) {
      const m = generateMission({
        template: content.template,
        regions: content.regions,
        learner,
        catalog: content.catalog,
        skills: content.skills,
        seed,
        age: 5,
      });
      if (Object.values(m.tasks).some((t) => t.machine)) mission = m;
    }
    expect(mission).not.toBe(null);
    const task = Object.values(mission.tasks).find((t) => t.machine);
    const results = [];
    const round = new Round(mission, { onResult: (r) => results.push(r) });
    round.phase = 'obstacle';
    round.active = {
      obstacle: null,
      task,
      edge: null,
      from: mission.start,
      to: mission.start,
      mistakes: 1,
      maxHelp: 0,
    };
    round.solve();
    expect(results).toEqual([
      expect.objectContaining({ skill: 'shapes', taskType: 'shapes', difficulty: 1, solved: true, mistakes: 1 }),
      expect.objectContaining({
        skill: 'transform',
        taskType: 'magic',
        difficulty: 1,
        solved: true,
        mistakes: 1,
        eased: false,
        review: false,
      }),
    ]);
  });
});
