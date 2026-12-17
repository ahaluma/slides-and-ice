import { describe, it, expect } from 'vitest';
import { HelpLadder, HELP } from '../src/core/help.js';

describe('HelpLadder', () => {
  it('climbs after a pause and after mistakes, up to avoid', () => {
    const levels = [];
    const h = new HelpLadder({ idleMs: 1000, onLevel: (l) => levels.push(l) });
    h.tick(999);
    expect(h.level).toBe(HELP.NONE);
    h.tick(1);
    expect(h.level).toBe(HELP.HINT);
    h.mistake();
    h.mistake();
    h.mistake();
    h.mistake();
    expect(h.level).toBe(HELP.AVOID);
    expect(levels).toEqual([1, 2, 3, 4, 4]);
  });
  it('without a way around, the emergency solution comes after Piko\'s try', () => {
    const levels = [];
    const l = new HelpLadder({ onLevel: (x) => levels.push(x) });
    l.mistake();
    l.mistake();
    l.mistake();
    expect(levels).toEqual([HELP.HINT, HELP.TRY, HELP.SOLVE]);
  });
  it('activity resets the pause timer', () => {
    const h = new HelpLadder({ idleMs: 1000 });
    h.tick(900);
    h.activity();
    h.tick(900);
    expect(h.level).toBe(HELP.NONE);
  });

  it('with a way around, there is no emergency solution: after Piko\'s try comes avoid', () => {
    const levels = [];
    const l = new HelpLadder({ canFail: true, onLevel: (x) => levels.push(x) });
    l.mistake();
    l.mistake();
    l.mistake();
    expect(levels).toEqual([HELP.HINT, HELP.TRY, HELP.AVOID]);
  });
});
