/**
 * The same three checks for every obstacle the game can build, for every level, eased or not, and
 * every age from 3 to 6, played on the logic the way a child plays. The generator promises a task
 * that can be solved; whether it has one answer or several does not matter, the obstacle's check
 * judges every answer by the rule:
 *
 * 1. The question shows without sound: what is wanted can be read off the task itself.
 * 2. A wrong answer is possible and is noticed at once.
 * 3. The right answer opens the way: the task's solution, played by `core/witness.js` on the
 *    obstacle's model (the same player the generator uses before it shows a task).
 *
 * A new obstacle adds one player below; the checks stay the same.
 */
import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { solves } from '../src/core/witness.js';
import { createRng } from '../src/core/random.js';
import { stageFor, questionGuess } from '../src/core/stages.js';
import { scenesOf } from '../src/sheets/scenes/index.js';
import { createDoor, throwIn, press } from '../src/obstacles/door/logic.js';
import { createBalls, turn } from '../src/obstacles/balls/logic.js';
import { bestMachines } from '../src/tasks/chance/logic.js';
import { createFlash, choose } from '../src/obstacles/flash/logic.js';
import { createFunnels, dropIn, press as pressFunnels } from '../src/obstacles/funnels/logic.js';
import { createSorter, putIn, homeOf } from '../src/obstacles/sorter/logic.js';
import { createLockers, tapDoor } from '../src/obstacles/lockers/logic.js';
import { createChange, putIn as putInChange, press as pressChange } from '../src/obstacles/change/logic.js';
import { createScale, putIn as weighIn } from '../src/obstacles/scale/logic.js';
import { createKnock, strike, press as pressKnock } from '../src/obstacles/knock/logic.js';
import { createPlugs, plugIn } from '../src/obstacles/plugs/logic.js';
import { createTrain, load } from '../src/obstacles/train/logic.js';
import { createEggs, choose as chooseBasket } from '../src/obstacles/eggs/logic.js';
import { createJars, pour } from '../src/obstacles/jars/logic.js';
import { createSlope, putIn as putInSlope, pull, judge as judgeSlope } from '../src/obstacles/slope/logic.js';

const rows = (type) => ({
  question: (p) =>
    p.gaps.length > 0 && p.sequence.length > p.gaps.length && p.gaps.every((g) => p.choices.includes(p.sequence[g])),
  wrong: (p) => {
    const bad = p.choices.find((c) => c !== p.sequence[p.gaps[0]]);
    return bad !== undefined && type.check(p, p.gaps[0], bad) === false;
  },
});

const PLAYERS = {
  // The question gate asks the stations' own questions (a stage, or sheets): two or three, each with wrong answers.
  gate: () => ({
    question: (p) => p.questions === 1 && (Boolean(stageFor(p.skill, 'de')) || scenesOf(p.skill).length > 0),
    wrong: (p) => Array.from({ length: p.questions }, (_, i) => questionGuess(p.skill, p.level, i)).every((g) => g < 1),
  }),
  door: () => ({
    question: (p) => p.display.spots.length === p.target && p.basket > 0,
    wrong: (p) => {
      const door = createDoor(p);
      for (let i = 0; i < p.target - p.already + 1; i++) throwIn(door);
      const r = press(door);
      return r.open === false && r.extra === 1 && door.mistakes === 1 && door.inside === p.already;
    },
  }),
  flash: () => ({
    // The window shows the amount, and exactly one cup has as many; the cups all differ.
    question: (p) =>
      p.window.spots.length === p.target &&
      p.cups.amounts.filter((n) => n === p.target).length === 1 &&
      new Set(p.cups.amounts).size === p.cups.amounts.length,
    wrong: (p) => {
      const f = createFlash(p);
      const bad = p.cups.amounts.findIndex((n) => n !== p.target);
      const r = choose(f, bad);
      return r.open === false && r.matched === Math.min(p.target, p.cups.amounts[bad]) && f.mistakes === 1 && !f.open;
    },
  }),
  funnels: () => ({
    // The display shows the whole; on the first level each funnel's sign shows its part.
    question: (p) =>
      p.display.spots.length === p.target &&
      p.basket > p.target &&
      (p.mode !== 'join' || p.parts[0] + p.parts[1] === p.target),
    wrong: (p) => {
      const f = createFunnels(p);
      for (let i = 0; i < p.target + 1; i++) dropIn(f, 'left');
      const r = pressFunnels(f);
      return r.open === false && f.mistakes === 1 && f.left === 0 && f.basket === p.basket;
    },
  }),
  sorter: (type) => ({
    // Every slot's mark is a value some piece has; every compartment can be filled; one piece is left over.
    question: (p) =>
      p.values.length === 3 &&
      p.values.every((v) => p.pieces.filter((x) => x[p.feature] === v).length >= p.per) &&
      p.pieces.length > p.values.length * p.per,
    wrong: (p) => {
      const s = createSorter(p);
      const piece = p.pieces[0];
      const bad = (homeOf(s, piece.id) + 1) % 3;
      return putIn(s, piece.id, bad).result === 'wrong' && s.mistakes === 1 && type.check(p, piece.id, bad) === false;
    },
  }),
  scale: (type) => ({
    // The balls are not level with an empty pan, and the shelf has more weights than the pan takes.
    question: (p) => p.target > 0 && p.weights.length > p.slots && type.level(p, []) === false,
    wrong: (p) => {
      const s = createScale(p);
      // The heaviest weights first, never one that would make it level: at last it tips.
      const order = [...p.weights].sort((a, b) => b.n - a.n);
      let load = 0;
      for (const w of order) {
        if (load + w.n === p.target) continue;
        const r = weighIn(s, w.id);
        if (r.result === 'wrong') return s.mistakes === 1;
        load += w.n;
      }
      return false;
    },
  }),
  lockers: (type) => ({
    // The one exception to "without sound": Piko says the number, so the question is heard. The
    // task itself still holds it: every door has its own digit and one of them is the number.
    // A device that cannot speak never gets this automat (see catalog.quiet).
    question: (p) => p.numbers.includes(p.target) && new Set(p.numbers).size === p.numbers.length,
    wrong: (p) => {
      const l = createLockers(p);
      const bad = p.answer === 0 ? 1 : 0;
      return tapDoor(l, bad).open === false && l.mistakes === 1 && type.check(p, bad) === false;
    },
  }),
  change: (type) => ({
    // The display shows the amount; the shelf holds enough for it, but never enough singles for 6 or more.
    question: (p) =>
      p.target >= 1 && p.target <= 10 && p.rods * 5 + p.ones >= p.target && (p.target < 6 || p.ones < p.target),
    wrong: (p) => {
      const c = createChange(p);
      putInChange(c, 'o0');
      return (
        pressChange(c).open === (p.target === 1) && (p.target === 1 || (c.mistakes === 1 && type.check(p, 1) === false))
      );
    },
  }),
  knock: (type) => ({
    // The strikes are seen (the hammer and the flash), one after another.
    question: (p) => p.beats.length === p.target && p.beats.every((t, i) => !i || t > p.beats[i - 1]),
    wrong: (p) => {
      const k = createKnock(p);
      const n = p.target < 10 ? p.target + 1 : p.target - 1; // ten lamps: one too many, or one too few
      for (let i = 0; i < n; i++) strike(k);
      return pressKnock(k).open === false && k.mistakes === 1 && type.check(p, n) === false;
    },
  }),
  plugs: (type) => ({
    // Every card of things has exactly one digit with as many on the right.
    question: (p) =>
      p.left.every(
        (c, i) =>
          c.look !== 'digit' &&
          p.right.filter((r) => r.n === c.n).length === 1 &&
          p.right[p.answer[i]].n === c.n &&
          p.right[p.answer[i]].look === 'digit',
      ),
    wrong: (p) => {
      const g = createPlugs(p);
      const bad = p.answer[0] === 0 ? 1 : 0;
      return plugIn(g, 0, bad).result === 'wrong' && g.mistakes === 1 && type.check(p, 0, bad) === false;
    },
  }),
  train: (type) => ({
    // The board shows the place from the engine; exactly one wagon is it.
    question: (p) =>
      p.place >= 1 && p.place <= p.wagons && p.answer === (p.from === 'left' ? p.place - 1 : p.wagons - p.place),
    wrong: (p) => {
      const t = createTrain(p);
      const bad = p.answer === 0 ? 1 : 0;
      return load(t, bad).open === false && t.mistakes === 1 && type.check(p, bad) === false;
    },
  }),
  eggs: (type) => ({
    // The carton shows its empty places (or, shut, the eggs inside as a digit); exactly one basket fills it.
    question: (p) =>
      p.inside >= 1 &&
      p.inside < p.whole &&
      (p.look !== 'none' || p.digit) &&
      p.baskets.filter((n) => p.inside + n === p.whole).length === 1 &&
      new Set(p.baskets).size === p.baskets.length,
    wrong: (p) => {
      const e = createEggs(p);
      const bad = p.baskets.findIndex((n) => n !== p.missing);
      const r = chooseBasket(e, bad);
      return (
        r.full === false &&
        r.missing + p.baskets[bad] - r.extra === p.missing &&
        e.mistakes === 1 &&
        !e.full &&
        type.check(p, bad) === false
      );
    },
  }),
  jars: (type) => ({
    // The jars stand from small to large and every bowl holds a different amount: each jar takes exactly one bowl.
    question: (p) =>
      p.jars.length === p.bowls.length &&
      new Set(p.bowls.map((b) => b.n)).size === p.bowls.length &&
      p.jars.every((n, j) => j === 0 || n > p.jars[j - 1]) &&
      p.jars.every((_, j) => p.bowls.filter((_, i) => type.check(p, i, j)).length === 1),
    wrong: (p) => {
      const g = createJars(p);
      const most = p.bowls.findIndex((b) => b.n === Math.max(...p.bowls.map((x) => x.n)));
      const r = pour(g, most, 0);
      return r.fits === false && r.more === true && g.mistakes === 1 && !g.open && type.check(p, most, 0) === false;
    },
    right: (p) => {
      const g = createJars(p);
      p.jars.forEach((n, j) =>
        pour(
          g,
          p.bowls.findIndex((b) => b.n === n),
          j,
        ),
      );
      return g.open && g.mistakes === 0;
    },
  }),
  lift: (type) => ({
    // The buttons go down to 1; the top one is there, and every gap's number lies on the shelf.
    question: (p) =>
      p.numbers.at(-1) === 1 && !p.gaps.includes(0) && p.gaps.every((g) => p.pieces.some((x) => x.n === p.numbers[g])),
    wrong: (p) => p.pieces.some((x) => type.check(p, 0, x.id) === false),
  }),
  planks: rows,
  seesaw: (type) => ({
    question: (p) => p.count > 0 && type.tilt(p, []) > 0, // the empty side is up: something is missing
    wrong: (p) => {
      const tooMany = p.pile.slice();
      return !type.solved(p, tooMany) && type.tilt(p, tooMany) < 0;
    },
  }),
  slope: (type) => ({
    // Something lies on the far side, the flag is not on the level rung, and the pile holds the answer and one more.
    question: (p) =>
      p.count > 0 && p.target !== 0 && p.answer >= 1 && p.pile.length > p.answer && p.pile.length >= p.count + 1,
    // One past the flag (one too many, or for "fewer" as many as over there) is a mistake.
    wrong: (p) => {
      const s = createSlope(p, type);
      for (let i = 0; i < p.answer + 1; i++) putInSlope(s, p.item.id);
      pull(s);
      return judgeSlope(s).mistake === true && s.mistakes === 1;
    },
  }),
  balls: () => ({
    // Every place shows its colour, and some machine has it.
    question: (p) => p.gaps.length > 0 && p.gaps.every((c) => p.machines.some((m) => (m[c] ?? 0) > 0)),
    // Choosing a machine with a smaller chance is a mistake.
    wrong: (p) => {
      const b = createBalls(p);
      const worse = p.machines.findIndex((m, i) => !bestMachines(p.machines, p.gaps[0]).includes(i));
      return worse >= 0 && turn(b, worse, { random: () => 0.5 }).mistake === true && b.mistakes === 1;
    },
    // Always the better machine: the bridge is whole, with no mistake, however the luck falls.
  }),
  plan: (type) => ({
    question: (p) => p.plan.length === p.rows * p.cols && new Set(p.plan).size >= 2 && p.tiles.length >= p.plan.length,
    wrong: (p) => p.tiles.some((t) => type.check(p, 0, t.id) === false),
  }),
  wings: (type) => ({
    // The left wing is whole, the right wing has as many empty fields; every row of the left wing has two different tiles.
    question: (p) =>
      p.left.length === p.rows * p.side &&
      p.tiles.length >= p.left.length &&
      Array.from({ length: p.rows }, (_, r) => new Set(p.left.slice(r * p.side, (r + 1) * p.side)).size > 1).every(
        Boolean,
      ),
    // The copy: the outer tile of the left wing laid next to the body.
    wrong: (p) => p.tiles.some((t) => type.check(p, 0, t.id) === false),
  }),
  stairs: (type) => ({
    // The stair shows the steps that stand; each gap is one unit higher than the step below it.
    question: (p) =>
      p.gaps.length > 0 &&
      p.gaps.length < p.lengths.length &&
      p.lengths.every((l, i) => !i || l === p.lengths[i - 1] + 1),
    wrong: (p) => p.blocks.some((b) => type.check(p, p.gaps[0], b.id) === false) || p.gaps.length === 1,
  }),
  board: (type) => ({
    // The stream shows how long a board must be; exactly one board lies on both banks.
    question: (p) => p.gap > 0 && p.boards.filter((b) => type.check(p, 0, b.id)).length === 1,
    wrong: (p) => p.boards.some((b) => type.check(p, 0, b.id) === false),
  }),
  pier: (type) => ({
    // The pier splits the river in two parts; for each part one plank is exactly as long.
    question: (p) => p.parts.length === 2 && p.parts[0] + p.parts[1] === p.total && p.parts.every((len) => len > 0),
    wrong: (p) => p.planks.some((b) => type.check(p, 0, b.id) === false),
  }),
  stones: (type) => ({
    question: (p) =>
      p.holes.length > 0 &&
      p.holes.every((h, i) => p.stones.some((s) => s.shape === h.shape && s.size === h.size && type.check(p, i, s.id))),
    wrong: (p) => p.stones.some((s) => type.check(p, 0, s.id) === false),
  }),
};

describe('every obstacle: the question shows, a mistake is possible, the right answer opens', () => {
  const { catalog, skills, regions } = content;

  it('every obstacle of the catalog has a player here', () => {
    expect(Object.keys(PLAYERS).sort()).toEqual(Object.keys(catalog.obstacles).sort());
  });

  for (const [kind, player] of Object.entries(PLAYERS)) {
    const types = catalog.taskTypes().filter((t) => t.obstacles.includes(kind));
    for (const type of types) {
      it(`${kind} with ${type.id}`, () => {
        const play = player(type);
        for (let level = 1; level <= skills[type.skills[0]].maxLevel; level++)
          for (let seed = 0; seed < 150; seed++)
            for (const eased of [false, true])
              for (const age of [3, 4, 5, 6]) {
                const p = type.generate({
                  difficulty: level,
                  rng: createRng(seed),
                  region: regions.meadow,
                  age,
                  eased,
                });
                const where = `age ${age} level ${level} seed ${seed}${eased ? ' eased' : ''}`;
                expect(play.question(p), `question, ${where}`).toBe(true);
                expect(play.wrong(p), `wrong answer, ${where}`).toBe(true);
                expect(solves(kind, type, p), `right answer, ${where}`).toBe(true);
              }
      });
    }
  }
});
