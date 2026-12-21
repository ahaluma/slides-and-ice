import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { weighNumeral } from '../src/tasks/weigh/logic.js';
import {
  createScale,
  putIn,
  takeOut,
  tilt,
  onShelf,
  nextStep,
  completion,
  pikoPicks,
  rescuePlan,
  load,
} from '../src/obstacles/scale/logic.js';
import {
  AT,
  WEIGHT,
  GRAB,
  SIDE,
  angleOf,
  panAt,
  shelfSpots,
  panSpots,
  ballSpots,
  overPan,
  MAX_ANGLE,
} from '../src/obstacles/scale/layout.js';
import { WEIGHT_COLORS, scaleTextures } from '../src/view/scaleart.js';

const each = (fn) => {
  for (const difficulty of [1, 2, 3])
    for (let seed = 0; seed < 200; seed++)
      for (const eased of [false, true])
        fn(weighNumeral.generate({ difficulty, rng: createRng(seed), eased }), difficulty, eased);
};

describe('balance: the task', () => {
  it('asks 1 to 3 with dots and one weight, 3 to 6 with two weights, 6 to 9 with up to three', () => {
    each((p, d) => {
      const [min, max] = { 1: [1, 3], 2: [3, 6], 3: [6, 9] }[d];
      expect(p.target).toBeGreaterThanOrEqual(min);
      expect(p.target).toBeLessThanOrEqual(max);
      expect(p.dots).toBe(d === 1);
      expect(p.slots).toBe(d);
    });
  });

  it('always has more weights than the pan takes (that it can be solved: test/witness.test.js)', () => {
    each((p) => expect(p.weights.length).toBeGreaterThan(p.slots));
  });

  it('from level 2 on no weight alone fits: several weights together must do it', () => {
    each((p, d) => d >= 2 && expect(p.weights.map((w) => w.n)).not.toContain(p.target));
  });

  it('keeps the weights in order on level 1 and mixes them later', () => {
    let mixed = 0;
    each((p, d) => {
      const order = p.weights.map((w) => w.n);
      if (d === 1) expect(order).toEqual([1, 2, 3, 4, 5]);
      else if (order.some((n, i) => i && n < order[i - 1])) mixed += 1;
    });
    expect(mixed).toBeGreaterThan(700);
  });

  it('takes fewer balls when the child struggled', () => {
    for (let seed = 0; seed < 200; seed++)
      expect(weighNumeral.generate({ difficulty: 3, rng: createRng(seed), eased: true }).target).toBeLessThanOrEqual(7);
  });
});

describe('balance: the machine', () => {
  const p = { target: 3, weights: [1, 2, 3, 4, 5].map((n, id) => ({ id, n })), slots: 1, dots: true };
  const two = { target: 6, weights: [3, 1, 5, 2, 4].map((n, id) => ({ id, n })), slots: 2, dots: false };

  it("hangs down on the balls' side while the pan is empty", () => {
    expect(tilt(createScale(p))).toBe(-3);
  });

  it('lies level with the right weight, and the door opens', () => {
    const s = createScale(p);
    expect(putIn(s, 2)).toEqual({ result: 'level', diff: 0 });
    expect(s.open).toBe(true);
    expect(s.mistakes).toBe(0);
  });

  it('tips with a weight too heavy or too light; it goes back, a mistake', () => {
    const s = createScale(p);
    expect(putIn(s, 4)).toEqual({ result: 'wrong', diff: 2 });
    expect(putIn(s, 0)).toEqual({ result: 'wrong', diff: -2 });
    expect(s.pan).toEqual([]);
    expect(s.mistakes).toBe(2);
    expect(putIn(s, 4, { byChild: false }).result).toBe('wrong');
    expect(s.mistakes).toBe(2); // a helper's weight is not the child's mistake
  });

  it('takes two weights on level 2: the first light one stays, the pair opens', () => {
    const s = createScale(two);
    expect(putIn(s, 1).result).toBe('more'); // 1
    expect(putIn(s, 0).result).toBe('wrong'); // 1 + 3: still light, the pan is full
    expect(s.pan).toEqual([1]);
    expect(putIn(s, 2).result).toBe('level'); // 1 + 5
    expect(s.mistakes).toBe(1);
  });

  it('takes up to three weights on level 3', () => {
    const s = createScale({ target: 8, weights: [4, 1, 5, 2, 3].map((n, id) => ({ id, n })), slots: 3, dots: false });
    expect(putIn(s, 1).result).toBe('more'); // 1
    expect(putIn(s, 4).result).toBe('more'); // 1 + 3
    expect(putIn(s, 2).result).toBe('wrong'); // 1 + 3 + 5: too heavy
    expect(putIn(s, 0).result).toBe('level'); // 1 + 3 + 4
    expect(s.mistakes).toBe(1);
  });

  it('help finds the fewest weights that fit, the heaviest first', () => {
    const s = createScale({ target: 8, weights: [4, 1, 5, 2, 3].map((n, id) => ({ id, n })), slots: 3, dots: false });
    expect(completion(s).map((id) => s.weights[id].n)).toEqual([5, 3]);
    putIn(s, 1); // 1: then 5 + 2
    expect(completion(s).map((id) => s.weights[id].n)).toEqual([5, 2]);
  });

  it('too heavy at once is a mistake on level 2 too', () => {
    const s = createScale({ ...two, target: 4 });
    expect(putIn(s, 2).result).toBe('wrong'); // 5 > 4
  });

  it('lets the child take a weight out again, without a mistake', () => {
    const s = createScale(two);
    putIn(s, 0);
    expect(takeOut(s, 0)).toBe(true);
    expect(s.pan).toEqual([]);
    expect(onShelf(s)).toHaveLength(5);
    expect(s.mistakes).toBe(0);
  });

  it('help knows the next step, also when the pan holds a weight without a partner', () => {
    expect(nextStep(createScale(p))).toEqual({ put: 2 });
    const s = createScale({ ...two, target: 7, weights: [1, 2, 3, 4, 5].map((n, id) => ({ id, n })) });
    putIn(s, 0); // 1 needs a 6, which is not there
    expect(nextStep(s)).toEqual({ out: 0 });
    takeOut(s, 0);
    const step = nextStep(s);
    expect(load(s, [step.put]) < 7).toBe(true);
  });

  it("Piko's try is right about half the time", () => {
    let right = 0;
    for (let i = 0; i < 400; i++) if (pikoPicks(createScale(p), () => (i % 100) / 100).put === 2) right += 1;
    expect(right).toBeGreaterThan(120);
    expect(right).toBeLessThan(320);
  });

  it('the rescue does every step but the last, and the last weight solves it', () => {
    for (const q of [p, two]) {
      const s = createScale(q);
      if (q.slots === 2) putIn(s, 0); // 3, needs another 3, which is not there
      const plan = rescuePlan(s);
      const copy = createScale(q);
      copy.pan = [...s.pan];
      for (const step of plan.steps) step.out !== undefined ? takeOut(copy, step.out) : putIn(copy, step.put);
      expect(copy.open).toBe(false);
      expect(putIn(copy, plan.last).result).toBe('level');
    }
  });
});

describe('balance: the layout', () => {
  it('tips more for a bigger difference, but never past the limit', () => {
    expect(angleOf(0)).toBe(0);
    expect(Math.sign(angleOf(1))).toBe(SIDE.weights); // the weights' side down
    expect(Math.sign(angleOf(-1))).toBe(SIDE.balls);
    expect(Math.abs(angleOf(3))).toBeGreaterThan(Math.abs(angleOf(1)));
    expect(Math.abs(angleOf(-7))).toBe(MAX_ANGLE);
  });

  it('the weights hang on the left, next to the shelf; the balls on the right', () => {
    expect(panAt(SIDE.weights, 0).x).toBeLessThan(panAt(SIDE.balls, 0).x);
  });

  it('the heavier side goes down', () => {
    expect(panAt(SIDE.weights, angleOf(2)).y).toBeGreaterThan(panAt(SIDE.balls, angleOf(2)).y);
    expect(panAt(SIDE.balls, angleOf(-2)).y).toBeGreaterThan(panAt(SIDE.weights, angleOf(-2)).y);
  });

  it('the weights hang apart on a shelf over the heads, clear of the balance', () => {
    const spots = shelfSpots(6);
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++) {
        const far =
          Math.abs(spots[i].x - spots[j].x) >= 2 * GRAB ||
          Math.abs(spots[i].y - spots[j].y) >= 2 * WEIGHT.r + WEIGHT.handle + 10;
        expect(far).toBe(true);
      }
    const leftPan = Math.min(...[-MAX_ANGLE, 0, MAX_ANGLE].map((a) => panAt(SIDE.weights, a).x)) - AT.pan.width / 2;
    for (const s of spots) expect(s.x + WEIGHT.r).toBeLessThan(leftPan);
    for (const s of spots) expect(s.y + WEIGHT.r).toBeLessThan(AT.shelf.boards[1] + 1);
  });

  it('three weights fit in their pan without touching, and nine balls in theirs', () => {
    const [a, b, c] = panSpots(3);
    expect(b.dx - a.dx).toBeGreaterThanOrEqual(2 * WEIGHT.r * WEIGHT.inPan);
    expect(c.dx + WEIGHT.r * WEIGHT.inPan).toBeLessThanOrEqual(AT.pan.width / 2);
    for (const s of ballSpots(9)) expect(Math.abs(s.dx) + 15).toBeLessThanOrEqual(AT.pan.width / 2);
  });

  it('the pans never reach the door', () => {
    for (const a of [-MAX_ANGLE, 0, MAX_ANGLE])
      expect(panAt(SIDE.balls, a).x + AT.pan.width / 2).toBeLessThan(AT.door.x - AT.door.width / 2);
  });

  it('a weight let go anywhere over the weights pan catches; over the shelf or the balls it does not', () => {
    const w = panAt(SIDE.weights, 0);
    expect(overPan(w.x, w.rim - 20)).toBe(true);
    expect(overPan(w.x - 60, w.rim - 140)).toBe(true);
    expect(overPan(AT.shelf.x, AT.shelf.boards[0])).toBe(false);
    expect(overPan(panAt(SIDE.balls, 0).x, w.rim)).toBe(false);
  });

  it('no weight is green or yellow (the body is yellow)', () => {
    for (const c of Object.values(WEIGHT_COLORS)) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
      expect(g > r && g > b).toBe(false); // not green
      expect(r > 200 && g > 180 && b < 120).toBe(false); // not yellow
    }
  });

  it('draws every weight with and without dots', () => {
    const t = scaleTextures({ weights: [1, 2, 3, 4, 5, 6].map((n, id) => ({ id, n })) });
    for (let n = 1; n <= 6; n++) {
      expect(t[`scale-weight-${n}-dots`]).toContain(`>${n}<`);
      expect(t[`scale-weight-${n}-bare`]).toContain(`>${n}<`);
    }
  });
});
