import { describe, it, expect } from 'vitest';
import { addSeconds, isTimeUp, allowExtraRound, extraRoundsToday, startRound } from '../src/core/playtime.js';

const now = new Date(2026, 11, 13, 18, 0);
const tomorrow = new Date(2026, 11, 14, 9, 0);

describe('play once more (parent area)', () => {
  const used = addSeconds({ days: {} }, 20 * 60, now);

  it('time is up when the daily minutes are used', () => {
    expect(isTimeUp(used, 20, now)).toBe(true);
  });

  it('an allowed round makes the time not up until a round starts', () => {
    const allowed = allowExtraRound(used, now);
    expect(extraRoundsToday(allowed, now)).toBe(1);
    expect(isTimeUp(allowed, 20, now)).toBe(false);
    const playing = startRound(allowed, 20, now);
    expect(extraRoundsToday(playing, now)).toBe(0);
    expect(isTimeUp(playing, 20, now)).toBe(true); // after this round Piko gets sleepy
  });

  it('a round inside the daily minutes does not use an allowed round', () => {
    const early = allowExtraRound(addSeconds({ days: {} }, 60, now), now);
    expect(startRound(early, 20, now)).toBe(early);
  });

  it('keeps the allowed round while play time is added, and only for today', () => {
    const allowed = addSeconds(allowExtraRound(used, now), 30, now);
    expect(extraRoundsToday(allowed, now)).toBe(1);
    expect(extraRoundsToday(allowed, tomorrow)).toBe(0);
  });
});
