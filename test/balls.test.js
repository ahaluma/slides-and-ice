import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import { createBalls, wanted, whole, turn, better, pikoChooses, rescueChooses } from '../src/obstacles/balls/logic.js';
import {
  AT,
  BALL,
  SMALL_BALL,
  MACHINE,
  placeLayout,
  machineLayout,
  globeSpots,
} from '../src/obstacles/balls/layout.js';
import { ballsTextures, ballKey, ringKey } from '../src/view/ballsart.js';

const type = content.catalog.taskType('chance');
const tasks = function* () {
  for (let level = 1; level <= 3; level++)
    for (let seed = 0; seed < 300; seed++)
      yield { level, seed, params: type.generate({ difficulty: level, rng: createRng(seed) }) };
};
// Two machines for red (0): the left one mostly red, the right one mostly blue.
const params = {
  gaps: [0, 0],
  machines: [
    { 0: 5, 1: 1 },
    { 0: 1, 1: 5 },
  ],
  colors: [1, 2],
};

describe('the ball bridge: turning machines', () => {
  it('the better machine is no mistake, even when its ball has the wrong colour', () => {
    const b = createBalls(params);
    const r = turn(b, 0, { random: () => 0.99 }); // the last ball in the machine: blue
    expect(r).toEqual({ color: 1, fits: false, mistake: false, whole: false, back: false });
    expect(b.mistakes).toBe(0);
    expect(b.tray).toEqual([1]);
    expect(wanted(b)).toBe(0);
  });

  it('a ball of a colour that a place further on wants goes back into its machine, not into the tray', () => {
    const b = createBalls({
      gaps: [0, 1],
      machines: [
        { 0: 5, 1: 1 },
        { 0: 1, 1: 5 },
      ],
      colors: [1, 2],
    });
    const r = turn(b, 0, { random: () => 0.99 }); // blue, wanted by the second place
    expect(r).toEqual({ color: 1, fits: false, mistake: false, whole: false, back: true });
    expect(b.machines[0]).toEqual({ 0: 5, 1: 1 });
    expect(b.tray).toEqual([]);
  });

  it('however the child chooses and the luck falls, the bridge can always be finished', () => {
    for (const { level, seed, params: p } of tasks())
      for (let k = 0; k < 5; k++) {
        const rng = createRng(seed * 31 + k);
        const b = createBalls(p);
        for (let i = 0; i < 400 && !whole(b); i++) {
          const live = b.machines.map((_, j) => j).filter((j) => Object.values(b.machines[j]).some((n) => n > 0));
          const need = wanted(b);
          expect(
            b.machines.some((m) => (m[need] ?? 0) > 0),
            `level ${level} seed ${seed}: colour ${need} is still there`,
          ).toBe(true);
          turn(b, live[Math.floor(rng.next() * live.length)], { random: () => rng.next() });
        }
        expect(whole(b), `level ${level} seed ${seed} run ${k}`).toBe(true);
      }
  });

  it('the worse machine is a mistake, even when its ball has the right colour', () => {
    const b = createBalls(params);
    const r = turn(b, 1, { random: () => 0 });
    expect(r.fits).toBe(true);
    expect(r.mistake).toBe(true);
    expect(b.mistakes).toBe(1);
    expect(b.next).toBe(1);
  });

  it('a helper choosing badly is not the child mistake; the task data is not changed', () => {
    const b = createBalls(params);
    turn(b, 1, { random: () => 0.5, byHelper: true });
    expect(b.mistakes).toBe(0);
    expect(params.machines[1]).toEqual({ 0: 1, 1: 5 });
  });

  it('after three wrong balls in a row from the better machine it surely gives the colour', () => {
    const b = createBalls({ gaps: [0], machines: [{ 0: 1, 1: 9 }, { 1: 9 }], colors: [1, 2] });
    for (let i = 0; i < 3; i++) expect(turn(b, 0, { random: () => 0.99 }).fits).toBe(false);
    expect(turn(b, 0, { random: () => 0.99 })).toMatchObject({ fits: true, whole: true, mistake: false });
  });

  it('an empty machine does nothing and is no mistake; a whole bridge takes no more', () => {
    const b = createBalls({ gaps: [0], machines: [{ 0: 1 }, {}], colors: [1, 2] });
    expect(turn(b, 1)).toBe(null);
    expect(turn(b, 0).whole).toBe(true);
    expect(turn(b, 0)).toBe(null);
    expect(whole(b)).toBe(true);
  });

  it('Piko takes the better machine about every second time; the rescue always does', () => {
    const b = createBalls(params);
    expect(pikoChooses(b, () => 0.1)).toBe(0);
    expect(pikoChooses(b, () => 0.9)).toBe(1);
    expect(rescueChooses(b)).toBe(0);
    expect(better(b)).toEqual([0]);
  });

  it('every generated bridge is finished by always taking the better machine, with no mistake', () => {
    for (const { level, seed, params: p } of tasks()) {
      const b = createBalls(p);
      const rng = createRng(seed + 1000);
      for (let i = 0; i < 80 && !whole(b); i++)
        expect(turn(b, rescueChooses(b), { random: () => rng.next() }), `level ${level} seed ${seed}`).not.toBe(null);
      expect(whole(b), `level ${level} seed ${seed}`).toBe(true);
      expect(b.mistakes).toBe(0);
    }
  });
});

describe('the ball bridge: where things are', () => {
  it('the places lie over the river, the machines above the bridge and left of the slide, every ball inside its globe', () => {
    for (const { params: p } of tasks()) {
      const lay = placeLayout(p.gaps.length);
      expect(lay.spots[0].x - BALL).toBeGreaterThanOrEqual(AT.left);
      expect(lay.spots.at(-1).x + BALL).toBeLessThanOrEqual(AT.right);
      expect(lay.pitch).toBeGreaterThanOrEqual(2 * BALL);
      const m = machineLayout(p.machines.length);
      expect(m.shelf).toBeLessThan(lay.spots[0].y - BALL - 100);
      expect(AT.board.x + m.width / 2).toBeLessThan(AT.slide.x);
      expect(m.machines[0].globe.y - MACHINE.globe).toBeGreaterThan(0);
      p.machines.forEach((machine, i) => {
        const n = Object.values(machine).reduce((a, k) => a + k, 0);
        const g = m.machines[i].globe;
        const spots = globeSpots(n, g);
        expect(spots).toHaveLength(n);
        for (const s of spots) expect(Math.hypot(s.x - g.x, s.y - g.y) + SMALL_BALL).toBeLessThanOrEqual(MACHINE.globe);
      });
    }
  });

  it('there is a ball and a ring for every colour, and no ball is green like the meadow', () => {
    const p = type.generate({ difficulty: 3, rng: createRng(1) });
    const pictures = ballsTextures(p);
    for (const color of p.colors) {
      expect(pictures[ballKey(color)]).toContain('<svg');
      expect(pictures[ringKey(color)]).toContain('<svg');
      const [r, g, b] = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
      expect(g > r && g > b, `colour ${color.toString(16)}`).toBe(false);
    }
  });

  it('a ball and its place sit on a white plate with a dark edge, never on the water (docs/ux-guide.md, "Colours")', () => {
    const p = type.generate({ difficulty: 3, rng: createRng(1) });
    const pictures = ballsTextures(p);
    for (const color of p.colors)
      for (const key of [ballKey(color), ringKey(color)]) {
        const pic = pictures[key];
        expect(pic, key).toMatch(/fill="#fff"(?! fill-opacity)/);
        expect(pic, key).toContain('#12343b');
        expect(pic, key).not.toContain('fill-opacity');
      }
  });
});
