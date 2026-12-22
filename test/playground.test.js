import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { MEMORY_LEVELS, dealMemory, Memory } from '../src/playground/memory.js';
import { PAIRS_LEVELS, dealPairs, nextPairs, isPair, slotsOf } from '../src/playground/pairs.js';
import {
  strengthOf,
  strengthNow,
  afterGame,
  outcomeOf,
  friendMove,
  spotDelay,
  START,
  STEP,
  FAST_STEP,
  TARGET,
} from '../src/playground/friend.js';
import { COLORS } from '../src/playground/symbols.js';

const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

describe('memory', () => {
  it('deals every pair exactly twice, as many as the level says', () => {
    for (const level of [1, 2, 3])
      for (const seed of SEEDS) {
        const d = dealMemory(level, createRng(seed));
        expect(d.cards).toHaveLength(MEMORY_LEVELS[level - 1].pairs * 2);
        const count = new Map();
        for (const c of d.cards) count.set(c.pair, (count.get(c.pair) ?? 0) + 1);
        expect([...count.values()].every((n) => n === 2)).toBe(true);
        expect(d.cols * d.rows).toBeGreaterThanOrEqual(d.cards.length);
      }
  });

  it('level 1 shows shapes only, level 3 pairs a digit with as many dots', () => {
    for (const seed of SEEDS) {
      expect(dealMemory(1, createRng(seed)).cards.every((c) => c.face.shape)).toBe(true);
      const hard = dealMemory(3, createRng(seed));
      for (const c of hard.cards) {
        const partner = hard.cards.find((o) => o !== c && o.pair === c.pair);
        if (c.face.digit) expect(partner.face.dots).toBe(c.face.digit);
        else expect(partner.face.digit).toBe(c.face.dots);
      }
    }
  });

  it('two cards that match stay open, two that differ go back, and the game ends when all are open', () => {
    const d = dealMemory(2, createRng(3));
    const g = new Memory(d);
    const a = 0;
    const partner = d.cards.findIndex((c, i) => i !== a && c.pair === d.cards[a].pair);
    const other = d.cards.findIndex((c) => c.pair !== d.cards[a].pair);
    expect(g.turn(a)).toBe('first');
    expect(g.turn(a)).toBe(null); // the same card again does nothing
    expect(g.turn(other)).toBe('miss');
    expect(g.turn(partner)).toBe(null); // two show: first they go back
    expect(g.cover().sort()).toEqual([a, other].sort());
    expect(g.turn(a)).toBe('first');
    expect(g.turn(partner)).toBe('pair');
    expect(g.turn(a)).toBe(null); // found cards stay
    // Play the rest perfectly.
    for (let i = 0; i < d.cards.length; i++) {
      if (g.found.has(i)) continue;
      const j = d.cards.findIndex((c, k) => k !== i && c.pair === d.cards[i].pair);
      g.turn(i);
      expect(g.turn(j)).toBe('pair');
    }
    expect(g.done).toBe(true);
  });
});

describe('find the pair', () => {
  it('two cards always have exactly one picture in common, card after card', () => {
    for (const level of [1, 2, 3])
      for (const seed of SEEDS) {
        const rng = createRng(seed);
        let d = dealPairs(level, rng);
        for (let r = 1; r <= d.rounds; r++) {
          const left = d.left.map((p) => p.symbol.id);
          const right = d.right.map((p) => p.symbol.id);
          expect(new Set(left).size).toBe(PAIRS_LEVELS[level - 1].perCard);
          expect(new Set(right).size).toBe(PAIRS_LEVELS[level - 1].perCard);
          const both = left.filter((id) => right.includes(id));
          expect(both).toEqual([d.shared]);
          expect(isPair(d, d.shared)).toBe(true);
          for (const id of [...left, ...right]) if (id !== d.shared) expect(isPair(d, id)).toBe(false);
          if (r < d.rounds) {
            const next = nextPairs(d, rng);
            expect(next.left.map((p) => p.symbol.id).sort()).toEqual([...right].sort()); // the right card moves left
            d = next;
          }
        }
      }
  });

  it('an odd number of cards, so a game with the friend always has a winner', () => {
    for (const plan of PAIRS_LEVELS) expect(plan.rounds % 2).toBe(1);
  });

  it('pictures stay on the card and apart; digits never turn, level 1 shapes never turn', () => {
    for (const n of [3, 5, 7]) {
      const s = slotsOf(n);
      for (const p of s) expect(Math.hypot(p.x, p.y)).toBeLessThan(0.7);
      for (let i = 0; i < n; i++)
        for (let k = i + 1; k < n; k++) expect(Math.hypot(s[i].x - s[k].x, s[i].y - s[k].y)).toBeGreaterThan(0.5);
    }
    for (const level of [1, 2, 3])
      for (const seed of SEEDS) {
        const d = dealPairs(level, createRng(seed));
        for (const p of [...d.left, ...d.right]) {
          if (p.symbol.digit || level < 3) expect(p.angle).toBe(0);
          expect(COLORS).toContain(p.symbol.color);
        }
      }
  });
});

describe('the friend as the other player', () => {
  it('starts weak, moves in big steps until the other player wins, then up a little and twice as far down', () => {
    expect(strengthOf({}, 'memory', 1)).toBe(START);
    const up = afterGame({}, 'memory', 1, 'win');
    expect(strengthOf(up, 'memory', 1)).toBeGreaterThan(START);
    const s = (memory) => strengthOf(memory, 'memory', 1);
    const next = (memory, outcome) => afterGame(memory, 'memory', 1, outcome);
    const up2 = next(next(up, 'draw'), 'win'); // a draw changes nothing
    expect(s(up2) - s(up)).toBeCloseTo(FAST_STEP);
    const lost = next(up2, 'loss'); // the friend wins for the first time: from now on small steps
    expect(s(up2) - s(lost)).toBeCloseTo(2 * STEP);
    expect(s(next(lost, 'win')) - s(lost)).toBeCloseTo(STEP);
    expect(START - s(next({}, 'loss'))).toBeCloseTo(FAST_STEP);
    expect(strengthOf(afterGame({}, 'memory', 1, 'draw'), 'memory', 1)).toBe(START);
    expect(strengthOf(up, 'pairs', 1)).toBe(START); // each game and level on its own
    let m = {};
    for (let i = 0; i < 50; i++) m = afterGame(m, 'pairs', 2, 'win');
    expect(strengthOf(m, 'pairs', 2)).toBe(1);
    for (let i = 0; i < 50; i++) m = afterGame(m, 'pairs', 2, 'loss');
    expect(strengthOf(m, 'pairs', 2)).toBe(0);
    expect(outcomeOf(3, 2)).toBe('win');
    expect(outcomeOf(2, 3)).toBe('loss');
    expect(outcomeOf(2, 2)).toBe('draw');
  });

  it('at memory a strong friend turns a pair it has seen; any friend finishes the game', () => {
    const d = dealMemory(2, createRng(9));
    const g = new Memory(d);
    const j = d.cards.findIndex((c, k) => k !== 0 && c.pair === d.cards[0].pair);
    const seen = new Map([
      [0, d.cards[0].pair],
      [j, d.cards[j].pair],
    ]);
    const move = friendMove(g, seen, 1, createRng(1));
    expect([move.first, move.second(d.cards[move.first].pair)].sort()).toEqual([0, j].sort());
    for (const strength of [0, 0.5, 1])
      for (const seed of SEEDS.slice(0, 10)) {
        const rng = createRng(seed);
        const game = new Memory(dealMemory(3, rng));
        const known = new Map();
        let moves = 0;
        while (!game.done && moves < 500) {
          const m = friendMove(game, known, strength, rng);
          game.turn(m.first);
          known.set(m.first, game.deal.cards[m.first].pair);
          const second = m.second(game.deal.cards[m.first].pair);
          const r = game.turn(second);
          known.set(second, game.deal.cards[second].pair);
          if (r === 'miss') game.cover();
          for (const i of game.found) known.delete(i);
          moves++;
        }
        expect(game.done).toBe(true);
      }
  });

  /** A child who needs `ms()` to spot a pair plays many games of "find the pair" with the friend. */
  const playPairs = (level, ms, games, rng, friendCards = []) => {
    let memory = {};
    const wins = [];
    for (let g = 0; g < games; g++) {
      const s = strengthOf(memory, 'pairs', level);
      let child = 0;
      let friend = 0;
      for (let r = 0; r < PAIRS_LEVELS[level - 1].rounds; r++)
        ms() < spotDelay(level, strengthNow(s, child, friend), rng) ? child++ : friend++;
      friendCards.push(friend);
      const outcome = outcomeOf(child, friend);
      wins.push(outcome === 'win');
      memory = afterGame(memory, 'pairs', level, outcome);
    }
    return wins;
  };

  it('at "find the pair" the child wins about two games of three, a fast child as a slow one', () => {
    for (const [level, lo, hi] of [
      [1, 1500, 4000],
      [1, 4000, 9000],
      [1, 10000, 25000],
      [2, 2500, 6000],
      [3, 6000, 14000],
    ]) {
      const rng = createRng(level * 1000 + lo);
      const wins = playPairs(level, () => rng.range(lo, hi), 1500, rng).slice(300);
      const rate = wins.filter(Boolean).length / wins.length;
      expect(rate, `level ${level}, child ${lo}-${hi} ms`).toBeGreaterThan(TARGET - 0.08);
      expect(rate, `level ${level}, child ${lo}-${hi} ms`).toBeLessThan(TARGET + 0.08);
    }
  });

  it('within a game it catches up when it is behind and lets go when it is ahead', () => {
    expect(strengthNow(0.5, 2, 2)).toBe(0.5);
    expect(strengthNow(0.5, 3, 1)).toBeGreaterThan(strengthNow(0.5, 2, 1));
    expect(strengthNow(0.5, 1, 3)).toBeLessThan(0.5);
    expect(strengthNow(0.9, 8, 0)).toBe(1);
    expect(strengthNow(0.1, 0, 8)).toBe(0);
  });

  it('at "find the pair" the friend gets a card in every game but perhaps the first two', () => {
    for (const [level, lo, hi] of [
      [1, 1500, 4000],
      [2, 2500, 6000],
      [3, 6000, 14000],
    ])
      for (const seed of SEEDS) {
        const rng = createRng(seed);
        const cards = [];
        playPairs(level, () => rng.range(lo, hi), 20, rng, cards);
        expect(Math.min(...cards.slice(2)), `level ${level}, seed ${seed}`).toBeGreaterThan(0);
      }
  });

  it('at "find the pair" the friend wins one of the first games of a fast child too', () => {
    for (const [level, lo, hi] of [
      [1, 1000, 2000],
      [2, 2500, 6000],
      [3, 6000, 14000],
    ])
      for (const seed of SEEDS) {
        const rng = createRng(seed);
        const wins = playPairs(level, () => rng.range(lo, hi), 8, rng);
        expect(wins, `level ${level}, child ${lo}-${hi} ms, seed ${seed}`).toContain(false);
      }
  });

  it('at memory the child wins about two games of three against a child who remembers half', () => {
    // A child who remembers each card seen with the chance `skill`, playing with the friend's rules.
    for (const skill of [0.4, 0.8]) {
      const rng = createRng(Math.round(skill * 100));
      let memory = {};
      const wins = [];
      for (let n = 0; n < 1200; n++) {
        const s = strengthOf(memory, 'memory', 2);
        const game = new Memory(dealMemory(2, rng));
        const seen = new Map();
        const score = [0, 0];
        let who = 0;
        while (!game.done) {
          const m = friendMove(game, seen, who === 0 ? skill : strengthNow(s, ...score), rng);
          game.turn(m.first);
          seen.set(m.first, game.deal.cards[m.first].pair);
          const second = m.second(game.deal.cards[m.first].pair);
          const r = game.turn(second);
          seen.set(second, game.deal.cards[second].pair);
          for (const i of game.found) seen.delete(i);
          if (r === 'pair') score[who]++;
          else {
            game.cover();
            who = 1 - who;
          }
        }
        const outcome = outcomeOf(score[0], score[1]);
        if (outcome !== 'draw') wins.push(outcome === 'win');
        memory = afterGame(memory, 'memory', 2, outcome);
      }
      const rate = wins.slice(200).filter(Boolean).length / wins.slice(200).length;
      expect(rate, `child remembers ${skill}`).toBeGreaterThan(TARGET - 0.1);
      expect(rate, `child remembers ${skill}`).toBeLessThan(TARGET + 0.1);
    }
  });
});
