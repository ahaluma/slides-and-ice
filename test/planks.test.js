import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import {
  createDeck,
  nextGap,
  whole,
  place,
  helperPlaces,
  pikoPicks,
  rescuePick,
} from '../src/obstacles/planks/logic.js';
import { AT, PLANK, deckLayout, boardLayout } from '../src/obstacles/planks/layout.js';
import { STAGE } from '../src/obstacles/stage.js';
import { planksTextures, planksSheet, plankKey, GAP_KEY } from '../src/view/planksart.js';

const types = content.catalog.taskTypes().filter((t) => t.obstacles.includes('planks'));
const tasks = function* () {
  for (const type of types)
    for (let level = 1; level <= content.skills[type.skills[0]].maxLevel; level++)
      for (let seed = 0; seed < 60; seed++)
        yield {
          type,
          level,
          seed,
          params: type.generate({ difficulty: level, rng: createRng(seed), region: content.regions.meadow, age: 6 }),
        };
};

describe('the plank bridge: laying planks', () => {
  const params = { sequence: [0, 1, 0, 1, 0, 1], gaps: [4, 2], choices: [0, 1], tokens: [{}, {}] };
  const check = (p, gap, token) => p.sequence[gap] === token;

  it('the gaps come in order from the near bank', () => {
    const deck = createDeck(params, check);
    expect(nextGap(deck)).toBe(2);
    expect(whole(deck)).toBe(false);
  });

  it('a plank that fits stays; the bridge is whole when no gap is left', () => {
    const deck = createDeck(params, check);
    expect(place(deck, 2, 0)).toEqual({ fits: true, whole: false });
    expect(nextGap(deck)).toBe(4);
    expect(place(deck, 4, 0)).toEqual({ fits: true, whole: true });
    expect(deck.mistakes).toBe(0);
    expect(nextGap(deck)).toBe(null);
  });

  it('a plank that does not fit is a mistake and the gap stays open', () => {
    const deck = createDeck(params, check);
    expect(place(deck, 2, 1)).toEqual({ fits: false, whole: false });
    expect(deck.mistakes).toBe(1);
    expect(deck.open).toEqual([2, 4]);
  });

  it('a plank laid where no gap is does nothing and is no mistake', () => {
    const deck = createDeck(params, check);
    expect(place(deck, 0, 1)).toBe(null);
    place(deck, 2, 0);
    expect(place(deck, 2, 1)).toBe(null);
    expect(deck.mistakes).toBe(0);
  });

  it("a helper's wrong plank is not the child's mistake", () => {
    const deck = createDeck(params, check);
    expect(helperPlaces(deck, 2, 1).fits).toBe(false);
    expect(deck.mistakes).toBe(0);
    expect(helperPlaces(deck, 2, 0).fits).toBe(true);
  });

  it('Piko picks for the next gap: right about every second time, otherwise another plank of the choice', () => {
    const deck = createDeck(params, check);
    expect(pikoPicks(deck, () => 0.1)).toEqual({ gap: 2, token: 0 });
    expect(pikoPicks(deck, () => 0.9)).toEqual({ gap: 2, token: 1 });
    let right = 0;
    const rng = createRng(3);
    for (let i = 0; i < 400; i++) right += pikoPicks(deck, () => rng.next()).token === 0;
    expect(right).toBeGreaterThan(150);
    expect(right).toBeLessThan(250);
  });

  it('the rescue always picks the plank that fits, and nothing when the bridge is whole', () => {
    const deck = createDeck(params, check);
    expect(rescuePick(deck)).toEqual({ gap: 2, token: 0 });
    place(deck, 2, 0);
    place(deck, 4, 0);
    expect(rescuePick(deck)).toBe(null);
    expect(pikoPicks(deck)).toBe(null);
  });

  it('every generated bridge can be made whole with the planks of the board', () => {
    for (const { type, params: p, level, seed } of tasks()) {
      const deck = createDeck(p, type.check);
      while (!whole(deck)) {
        const pick = rescuePick(deck);
        expect(p.choices, `${type.id} level ${level} seed ${seed}`).toContain(pick.token);
        expect(place(deck, pick.gap, pick.token).fits).toBe(true);
      }
      expect(deck.mistakes).toBe(0);
    }
  });
});

describe('the plank bridge: where things lie', () => {
  it('the planks lie side by side between the banks, never over each other', () => {
    for (let n = 3; n <= 10; n++) {
      const { scale, spots, pitch } = deckLayout(n);
      expect(spots).toHaveLength(n);
      expect(spots[0].x - (PLANK.width * scale) / 2).toBeGreaterThanOrEqual(AT.left);
      expect(spots[n - 1].x + (PLANK.width * scale) / 2).toBeLessThanOrEqual(AT.right);
      expect(PLANK.width * scale).toBeLessThan(pitch);
      expect(scale).toBeLessThanOrEqual(1);
    }
  });

  it('even on the longest bridge a plank is big enough for a small finger to aim at', () => {
    let longest = 0;
    for (const { params } of tasks()) longest = Math.max(longest, params.sequence.length);
    const { scale, reach } = deckLayout(longest);
    expect(PLANK.width * scale).toBeGreaterThanOrEqual(56);
    expect(reach.x * 2).toBeGreaterThanOrEqual(88);
  });

  it('a plank let go over one gap never reaches into the gap two places on', () => {
    for (let n = 3; n <= 10; n++) {
      const { reach, pitch } = deckLayout(n);
      expect(reach.x).toBeLessThan(pitch * 1.5);
    }
  });

  it('the board is on the stage, above the bridge, and its planks do not touch', () => {
    for (let k = 2; k <= 5; k++) {
      const { spots, scale, width, shelf } = boardLayout(k);
      expect(spots).toHaveLength(k);
      expect(AT.board.x - width / 2).toBeGreaterThanOrEqual(0);
      expect(AT.board.x + width / 2).toBeLessThanOrEqual(STAGE.width);
      expect(shelf).toBeLessThan(AT.deck - 180);
      for (let i = 1; i < k; i++) expect(spots[i].x - spots[i - 1].x).toBeGreaterThan(PLANK.width * scale + 20);
    }
  });

  it('every generated task fits the board', () => {
    for (const { params } of tasks()) expect(params.choices.length).toBeLessThanOrEqual(5);
  });
});

describe('the plank bridge: pictures', () => {
  const cellOf = (sheet, name) => {
    const f = sheet.frames[name];
    const open = `<g transform="translate(${f.x},${f.y})">`;
    const from = sheet.svg.indexOf(open) + open.length;
    const next = sheet.svg.indexOf('<g transform="translate(', from);
    return sheet.svg.slice(from, next < 0 ? undefined : next);
  };

  it('every plank of the bridge and of the board has its place on the sheet, and no two share one', () => {
    for (const { params } of tasks()) {
      const sheet = planksSheet(params);
      expect(planksTextures(params)[sheet.key]).toBe(sheet.svg);
      const used = [...new Set([...params.sequence, ...params.choices])];
      const names = used.map((i) => plankKey(params.tokens[i]));
      expect(new Set(names).size).toBe(used.length);
      const places = [GAP_KEY, ...names].map((name) => sheet.frames[name]);
      for (const f of places) expect(f).toMatchObject({ width: 100, height: 80 });
      expect(new Set(places.map((f) => `${f.x},${f.y}`)).size).toBe(places.length);
    }
  });

  it('the sheet stays small enough for a phone', () => {
    const all = {
      sequence: Array.from({ length: 10 }, (_, i) => i),
      choices: [],
      tokens: Array.from({ length: 10 }, (_, i) => ({ number: i + 1, dots: false })),
    };
    const size = planksSheet(all)
      .svg.match(/width="(\d+)" height="(\d+)"/)
      .slice(1)
      .map(Number);
    expect(size[0] * 2).toBeLessThanOrEqual(2048);
    expect(size[1] * 2).toBeLessThanOrEqual(2048);
  });

  it('two different bridges never share a sheet', () => {
    const a = planksSheet({
      sequence: [0, 1],
      choices: [],
      tokens: [
        { number: 1, dots: true },
        { number: 2, dots: true },
      ],
    });
    const b = planksSheet({
      sequence: [0, 1],
      choices: [],
      tokens: [
        { number: 1, dots: false },
        { number: 2, dots: false },
      ],
    });
    expect(a.key).not.toBe(b.key);
  });

  it('a digit never stands alone: a number plank shows its amount as dots too', () => {
    const dots = (svg) => (svg.match(/<circle [^>]*fill="#12343b"/g) ?? []).length;
    for (let n = 1; n <= 10; n++) {
      const withDigit = planksSheet({ sequence: [0], choices: [], tokens: [{ number: n, dots: false }] });
      const cell = cellOf(withDigit, `plank-digit-${n}`);
      expect(cell).toContain(`>${n}</text>`);
      expect(dots(cell)).toBe(n);
      const onlyDots = cellOf(
        planksSheet({ sequence: [0], choices: [], tokens: [{ number: n, dots: true }] }),
        `plank-dots-${n}`,
      );
      expect(onlyDots).not.toContain('<text');
      expect(dots(onlyDots)).toBe(n);
    }
  });
});
