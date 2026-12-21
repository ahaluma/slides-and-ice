import { describe, it, expect } from 'vitest';
import { openSkills, checkTree } from '../src/core/skills.js';
import { generateMission } from '../src/core/generator.js';
import { createLearner } from '../src/core/learner.js';
import { content } from '../src/content.js';

const { catalog, skills, template, regions } = content;

// A child who counts and knows digits with their things (numeral-set), but has never heard a
// number word on the locker wall (numerals), because the device cannot speak.
const child = () => {
  const l = createLearner(skills);
  l.missionsCompleted = 6;
  l.stamina.size = 5;
  for (const id of ['sort', 'one-to-one', 'count', 'numeral-set']) l.skills[id].level = 3;
  return l;
};

describe('a device without speech', () => {
  it('numerals is only heard, and names its stand-in', () => {
    const quiet = catalog.quiet();
    expect(quiet.taskTypesFor('numerals', 'node')).toEqual([]);
    expect(skills.numerals.quiet).toBe('numeral-set');
    expect(checkTree(skills)).toEqual([]);
  });

  it('money and the clock open with the stand-in where numerals cannot be played', () => {
    const quiet = catalog.quiet();
    const canPlay = (id) => quiet.taskTypesFor(id, 'node').length + quiet.taskTypesFor(id, 'bridge').length > 0;
    expect(openSkills(skills, child(), canPlay)).toEqual(expect.arrayContaining(['money', 'clock']));
    // With speech, numerals itself must be shown first, as before.
    expect(openSkills(skills, child())).not.toContain('money');
    expect(openSkills(skills, child())).not.toContain('clock');
  });

  it('rounds on such a device ask money and the clock at the question gate', () => {
    const asked = new Set();
    for (let seed = 0; seed < 300; seed++) {
      const m = generateMission({
        template,
        regions,
        learner: child(),
        catalog,
        skills,
        seed,
        age: 6,
        sound: false,
        focus: Infinity,
      });
      for (const t of Object.values(m.tasks)) asked.add(t.skill);
    }
    expect(asked.has('money')).toBe(true);
    expect(asked.has('clock')).toBe(true);
    expect(asked.has('numerals')).toBe(false);
  });
});
