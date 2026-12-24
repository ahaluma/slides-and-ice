import { describe, it, expect } from 'vitest';
import {
  createControls,
  recordControl,
  needsGuide,
  needsTelling,
  recordTold,
  MASTERED,
  TOLD,
} from '../src/core/controls.js';
import { HELP } from '../src/core/help.js';
import { nearest } from '../src/core/drop.js';
import { catches, AT, STAGE, basketSpots } from '../src/obstacles/door/layout.js';

describe('which controls a child masters', () => {
  it('a new child is shown how every obstacle is played', () => {
    const c = createControls();
    for (const kind of ['door', 'planks', 'seesaw', 'stones']) expect(needsGuide(c, kind)).toBe(true);
    expect(needsGuide(undefined, 'door')).toBe(true);
  });

  it(`after ${MASTERED} plays solved with its own hands the guide stays away, for that kind only`, () => {
    const c = createControls();
    for (let i = 1; i < MASTERED; i++) {
      expect(recordControl(c, 'seesaw', { solved: true, maxHelp: HELP.NONE })).toBe(i);
      expect(needsGuide(c, 'seesaw')).toBe(true);
    }
    recordControl(c, 'seesaw', { solved: true, maxHelp: HELP.HINT });
    expect(needsGuide(c, 'seesaw')).toBe(false);
    expect(needsGuide(c, 'door')).toBe(true);
  });

  it('one play solved with its own hands is enough: then the help button shows the controls on wish', () => {
    const c = createControls();
    recordControl(c, 'door', { solved: true, maxHelp: HELP.NONE });
    expect(needsGuide(c, 'door')).toBe(false);
  });

  it('a play that Piko filled in, or that was left, does not count', () => {
    const c = createControls();
    recordControl(c, 'door', { solved: true, maxHelp: HELP.TRY });
    recordControl(c, 'door', { solved: true, maxHelp: HELP.SOLVE });
    recordControl(c, 'door', { solved: false, maxHelp: HELP.NONE });
    recordControl(c, 'door', null);
    expect(c.door ?? 0).toBe(0);
  });

  it('the first three plays are explained in words, also for a child who already masters the controls', () => {
    const c = { knock: 5 };
    expect(TOLD).toBe(3);
    for (let i = 0; i < TOLD; i++) {
      expect(needsTelling(c, 'knock')).toBe(true);
      recordTold(c, 'knock');
    }
    expect(needsTelling(c, 'knock')).toBe(false);
    expect(c.knock).toBe(5);
  });
});

describe('a finger takes the nearest thing', () => {
  it('the nearest middle wins, not the one that lies on top', () => {
    const things = [
      { id: 'apple', x: 0, y: 0 },
      { id: 'berry', x: 50, y: 0 },
    ];
    expect(nearest(things, 20, 5, 60).id).toBe('apple');
    expect(nearest(things, 30, -5, 60).id).toBe('berry');
    expect(nearest(things, 200, 0, 60)).toBe(null);
  });
});

describe('the automatic door catches a ball anywhere on the machine', () => {
  it('on the display, the tube, the button and beside the slot', () => {
    const m = AT.machine;
    expect(catches(AT.display.x + 10, AT.display.y + 10)).toBe(true);
    expect(catches(AT.tube.x + 10, AT.tube.y + 100)).toBe(true);
    expect(catches(AT.button.x, AT.button.y)).toBe(true);
    expect(catches(m.x + m.width + 10, m.y + 20)).toBe(true);
    expect(catches(AT.slot.x, AT.slot.y)).toBe(true);
  });

  it('but not in the basket, at the door or high in the sky', () => {
    for (const s of basketSpots()) expect(catches(s.x, s.y)).toBe(false);
    expect(catches(AT.door.x, AT.door.top + 60)).toBe(false);
    expect(catches(AT.machine.x + 100, 40)).toBe(false);
    expect(catches(AT.machine.x + 100, STAGE.ground + 60)).toBe(false);
  });
});
