/**
 * Every task can be solved, by design (src/core/witness.js, docs/ux-guide.md rule 31): the generator's
 * solution is played on the obstacle's own model before the child sees the task.
 */
import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import { solves, solvableTask, witnessKinds, matchAll, fallbacks } from '../src/core/witness.js';
import { trapsOpen } from '../src/core/traps.js';
import { createJars, pour } from '../src/obstacles/jars/logic.js';
import { createFlash, choose } from '../src/obstacles/flash/logic.js';
import { createLockers, tapDoor } from '../src/obstacles/lockers/logic.js';
import { createPlugs, plugIn } from '../src/obstacles/plugs/logic.js';
import { createTrain, load } from '../src/obstacles/train/logic.js';
import { createEggs, choose as chooseBasket } from '../src/obstacles/eggs/logic.js';
import { makeSheet, sheetSolvable } from '../src/sheets/session.js';
import { scenesOf } from '../src/sheets/scenes/index.js';
import { TYPES } from '../src/sheets/types/index.js';

const { catalog, skills, regions } = content;

describe('witness: every task is solvable before it is shown', () => {
  it('every obstacle of the catalog has a solution player: a new obstacle without one fails here', () => {
    expect(witnessKinds().sort()).toEqual(Object.keys(catalog.obstacles).sort());
  });

  it('the solution opens every obstacle on every level, eased or not: the fallback is never needed', () => {
    for (const type of catalog.taskTypes())
      for (const kind of type.obstacles)
        for (let level = 1; level <= skills[type.skills[0]].maxLevel; level++)
          for (const eased of [false, true])
            for (let seed = 0; seed < 60; seed++) {
              const p = type.generate({
                difficulty: level,
                rng: createRng(seed),
                eased,
                region: regions.meadow,
                obstacle: kind,
              });
              expect(
                solves(kind, type, p),
                `${type.id} on ${kind}, level ${level}${eased ? ' eased' : ''}, seed ${seed}`,
              ).toBe(true);
            }
  });

  it('also with what the game passes besides the level: every region, digits or not, every trap', () => {
    // The generator passes `digits` and, once a round, a `trap` (core/generator.js); both change the task.
    for (const type of catalog.taskTypes()) {
      const max = skills[type.skills[0]].maxLevel;
      const traps = trapsOf(type, max);
      for (const kind of type.obstacles)
        for (let level = 1; level <= max; level++)
          for (const region of Object.values(regions))
            for (const digits of [false, true])
              for (const trap of traps)
                for (let seed = 0; seed < 12; seed++) {
                  const p = type.generate({
                    difficulty: level,
                    rng: createRng(seed),
                    eased: seed % 3 === 0,
                    digits,
                    trap,
                    region,
                    obstacle: kind,
                  });
                  expect(
                    solves(kind, type, p),
                    `${type.id} on ${kind}, level ${level}, ${digits ? 'digits' : 'no digits'}, trap ${trap}, seed ${seed}`,
                  ).toBe(true);
                }
    }
  });

  it('a task without a solution is not shown: the generator tries again', () => {
    const lockers = catalog.taskType('locker-numeral');
    // No door shows the number Piko says.
    const broken = (p) => ({ ...p, numbers: p.numbers.map((n) => (n === p.target ? n + 20 : n)) });
    const p = lockers.generate({ difficulty: 1, rng: createRng(1) });
    expect(solves('lockers', lockers, broken(p))).toBe(false);
    let calls = 0;
    const flaky = {
      ...lockers,
      generate: (args) => (calls++ === 0 ? broken(lockers.generate(args)) : lockers.generate(args)),
    };
    expect(
      solves('lockers', lockers, solvableTask('lockers', flaky, { difficulty: 1, rng: createRng(1) }).params),
    ).toBe(true);
    expect(calls).toBe(2);
  });

  it('the machine is its own step after the obstacle: every task with a machine is solvable through it, on every level', () => {
    for (const type of catalog.taskTypes().filter((t) => t.withMachine))
      for (const kind of type.obstacles.filter((k) => catalog.obstacles[k].machine))
        for (let level = 1; level <= skills[type.skills[0]].maxLevel; level++)
          for (let ml = 1; ml <= 3; ml++)
            for (let seed = 0; seed < 60; seed++) {
              const base = type.generate({
                difficulty: level,
                rng: createRng(seed),
                age: 6,
                region: regions.meadow,
                obstacle: kind,
              });
              const p = type.withMachine(structuredClone(base), {
                level: ml,
                rng: createRng(seed + 7),
                kind: catalog.obstacles[kind].machine,
              });
              expect(solves(kind, type, p), `${type.id} on ${kind}, level ${level}, machine ${ml}, seed ${seed}`).toBe(
                true,
              );
            }
  });

  it('the safe way out: a machine step that makes no solvable task is left out, and the case is noted', () => {
    const stones = catalog.taskType('shapes');
    const spoil = { ...stones, withMachine: (p) => ({ ...p, stones: [], machine: { rules: [] } }) };
    const before = fallbacks.length;
    const made = solvableTask(
      'stones',
      spoil,
      { difficulty: 1, rng: createRng(3) },
      { machine: { kind: 'magic', level: 1 } },
    );
    expect(made.machine).toBe(null);
    expect(made.params.machine).toBeUndefined();
    expect(solves('stones', stones, made.params)).toBe(true);
    expect(fallbacks.length).toBe(before + 1);
  });

  it('gives every place its own fitting piece, also where a piece fits two places', () => {
    // piece a fits places 0 and 1, piece b only place 0: a greedy choice would block place 1.
    const fits = (k, id) => (id === 'a' ? true : k === 0);
    expect(matchAll(2, ['a', 'b'], fits)).toEqual(['b', 'a']);
    expect(matchAll(2, ['b'], fits)).toBe(null);
  });
});

/** The traps a task type can make (as the generator asks for them), and none. */
function trapsOf(type, max) {
  const found = new Set([null]);
  for (let level = 1; level <= max; level++)
    for (let seed = 0; seed < 40; seed++)
      for (const t of trapsOpen(
        type,
        type.generate({ difficulty: level, rng: createRng(seed), region: regions.meadow, obstacle: type.obstacles[0] }),
      ))
        found.add(t);
  return [...found];
}

/** Every task of every type on every obstacle and level, eased or not, `seeds` seeds each. */
function* everyTask(seeds = 40) {
  for (const type of catalog.taskTypes())
    for (const kind of type.obstacles)
      for (let level = 1; level <= skills[type.skills[0]].maxLevel; level++)
        for (let seed = 0; seed < seeds; seed++) {
          const p = type.generate({
            difficulty: level,
            rng: createRng(seed),
            eased: seed % 2 === 1,
            region: regions.meadow,
            obstacle: kind,
          });
          yield { type, kind, p, at: `${type.id} on ${kind}, level ${level}, seed ${seed}` };
        }
}

/**
 * Searches every order in which the child can lay fitting pieces (a piece that fits stays). Returns
 * a state where places are still open and no free piece fits any of them, or null: then no order of
 * right moves can get stuck.
 */
function deadEnd(count, pieces, fits) {
  const seen = new Set();
  const go = (open, free) => {
    if (!open.length) return null;
    const key = `${open.join(',')}|${free.join(',')}`;
    if (seen.has(key)) return null;
    seen.add(key);
    let moves = false;
    for (const slot of open)
      for (const id of free)
        if (fits(slot, id)) {
          moves = true;
          const stuck = go(
            open.filter((s) => s !== slot),
            free.filter((x) => x !== id),
          );
          if (stuck) return stuck;
        }
    return moves ? null : { open, free };
  };
  return go([...Array(count).keys()], pieces);
}

describe('no way to get stuck: no move uses up what a later step needs (docs/ux-guide.md rule 31)', () => {
  // Bridges with places: a piece that fits stays. The witness finds one order that works
  // (`matchAll`); the child may take another, so every order of fitting pieces must work.
  const SLOTS = {
    lift: [(p) => p.gaps.length, (p) => p.pieces],
    plan: [(p) => p.plan.length, (p) => p.tiles],
    wings: [(p) => p.left.length, (p) => p.tiles],
    stairs: [(p) => p.gaps.length, (p) => p.blocks, (p, k) => p.gaps[k]],
    board: [() => 1, (p) => p.boards],
    pier: [() => 2, (p) => p.planks],
    stones: [(p) => p.holes.length, (p) => p.stones],
  };

  it('finds a dead end where a greedy piece takes the place of another', () => {
    const fits = (k, id) => (id === 'a' ? true : k === 0);
    expect(deadEnd(2, ['a', 'b'], fits)).toEqual({ open: [1], free: ['b'] });
    expect(deadEnd(2, ['a', 'b'], (k, id) => (id === 'a' ? k === 1 : k === 0))).toBe(null);
  });

  it('every order of fitting pieces fills a bridge with places', () => {
    for (const { type, kind, p, at } of everyTask()) {
      if (!SLOTS[kind]) continue;
      const [count, objects, place = (q, k) => k] = SLOTS[kind];
      expect(
        deadEnd(
          count(p),
          objects(p).map((x) => x.id),
          (k, id) => type.check(p, place(p, k), id),
        ),
        at,
      ).toBe(null);
    }
  });

  it('every order of right links fills the plugs and the jars', () => {
    for (const { type, kind, p, at } of everyTask()) {
      if (kind === 'plugs')
        expect(
          deadEnd(
            p.left.length,
            p.right.map((_, j) => j),
            (i, j) => type.check(p, i, j),
          ),
          at,
        ).toBe(null);
      if (kind === 'jars')
        expect(
          deadEnd(
            p.jars.length,
            p.bowls.map((_, i) => i),
            (j, i) => type.check(p, i, j),
          ),
          at,
        ).toBe(null);
    }
  });
});

describe('every right answer counts: the obstacle accepts exactly what the rule of the task accepts', () => {
  it('plugs and jars take every link the rule calls right, and no other', () => {
    for (const { type, kind, p, at } of everyTask()) {
      if (kind === 'plugs')
        for (let i = 0; i < p.left.length; i++)
          for (let j = 0; j < p.right.length; j++)
            expect(plugIn(createPlugs(p), i, j)?.result === 'in', `${at}, plug ${i} to ${j}`).toBe(type.check(p, i, j));
      if (kind === 'jars')
        for (let b = 0; b < p.bowls.length; b++)
          for (let j = 0; j < p.jars.length; j++)
            expect(Boolean(pour(createJars(p), b, j)?.fits), `${at}, bowl ${b} into jar ${j}`).toBe(
              type.check(p, b, j),
            );
    }
  });

  it('a choice opens on every card the rule calls right, and on no other', () => {
    const CHOICES = {
      flash: [(p) => p.cups.amounts.length, (p, i) => choose(createFlash(p), i).open],
      lockers: [(p) => p.numbers.length, (p, i) => tapDoor(createLockers(p), i).open],
      train: [(p) => p.wagons, (p, i) => Boolean(load(createTrain(p), i)?.open)],
      eggs: [(p) => p.baskets.length, (p, i) => Boolean(chooseBasket(createEggs(p), i)?.full)],
    };
    for (const { type, kind, p, at } of everyTask()) {
      if (!CHOICES[kind]) continue;
      const [count, opens] = CHOICES[kind];
      for (let i = 0; i < count(p); i++) expect(opens(p, i), `${at}, choice ${i}`).toBe(Boolean(type.check(p, i)));
    }
  });
});

describe('witness of the practice sheets: every sheet can be solved before it is shown', () => {
  it('every scene of every skill, on every level, eased or not, with every trap', () => {
    for (const skill of Object.keys(TYPES))
      for (const scene of scenesOf(skill)) {
        const traps = trapsOf(scene.game, TYPES[skill].maxLevel);
        for (let level = 1; level <= TYPES[skill].maxLevel; level++)
          for (const trap of traps)
            for (let seed = 0; seed < 20; seed++) {
              const before = fallbacks.length;
              const sheet = makeSheet(
                { skill, scene: scene.id, difficulty: level, eased: seed % 2 === 1, ...(trap ? { trap } : {}) },
                createRng(seed),
              );
              expect(sheetSolvable(sheet), `${scene.id}, level ${level}, trap ${trap}, seed ${seed}`).toBe(true);
              expect(fallbacks.length, `${scene.id}: the safe way out was needed`).toBe(before);
            }
      }
  });

  it('a sheet without a solution is not shown: the sheet is made again', () => {
    const good = makeSheet({ skill: 'sort', scene: 'sort.toys', difficulty: 2 }, createRng(4));
    expect(sheetSolvable(good)).toBe(true);
    // The right card twice: the child could tap the twin and be told it is wrong.
    expect(sheetSolvable({ ...good, cards: [good.cards[good.answer], ...good.cards], answer: 0 })).toBe(false);
    expect(sheetSolvable({ ...good, answer: good.cards.length })).toBe(false);
    const lay = { solution: [3], pile: 2, check: (c) => c[0] === 3 };
    expect(sheetSolvable({ lay })).toBe(false); // more things needed than the pile has
    expect(sheetSolvable({ lay: { ...lay, pile: 5 } })).toBe(true);
    expect(sheetSolvable({ lay: { ...lay, pile: 5, start: [3] } })).toBe(false); // solved before the child begins
  });
});
