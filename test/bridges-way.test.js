import { describe, it, expect } from 'vitest';
import { generateMission, validateMission, minTasks } from '../src/core/generator.js';
import { createLearner } from '../src/core/learner.js';
import { content } from '../src/content.js';
import { openSkills } from '../src/core/skills.js';

const { catalog, skills, template, regions } = content;
const DAY = 20000;

// A child who has shown sorting: the bridge skills (shapes, patterns, order by size) are open.
const child = ({ size = 5, missions = 6 } = {}) => {
  const l = createLearner(skills);
  l.missionsCompleted = missions;
  l.stamina.size = size;
  l.skills.sort.level = 2;
  return l;
};
const gen = (learner, seed) => generateMission({ template, regions, learner, catalog, skills, seed, age: 6, day: DAY });
const bridgesOf = (m) => m.edges.filter((e) => e.type === 'bridge').map((e) => m.tasks[e.obstacle.taskId]);

describe('bridges at the child level', () => {
  it('the bridge skills are open for this child', () => {
    expect(openSkills(skills, child())).toEqual(expect.arrayContaining(['shapes', 'pattern', 'order-size']));
  });

  it('most rounds of five lay a bridge on the way; one at the child level has no way round', () => {
    let withBridge = 0;
    let atLevel = 0;
    for (let seed = 0; seed < 200; seed++) {
      const m = gen(child(), seed);
      expect(validateMission(m)).toEqual([]);
      const bridges = bridgesOf(m);
      expect(bridges.length).toBeLessThanOrEqual(1);
      if (bridges.length) withBridge++;
      for (const t of bridges.filter((b) => b.role === 'village')) {
        atLevel++;
        expect(t.difficulty).toBe(t.level);
        // No way leads past it: without it the shop cannot be reached.
        expect(minTasks(m, m.start, m.goal, t.id)).toBe(Infinity);
        expect(m.choices.every((ch) => ch.short.taskId !== t.id)).toBe(true);
      }
    }
    expect(withBridge).toBeGreaterThan(150);
    expect(atLevel).toBeGreaterThan(50);
  });

  it('the first rounds and rounds of two have no bridge at the child level', () => {
    for (let seed = 0; seed < 100; seed++) {
      expect(bridgesOf(gen(child({ missions: 0 }), seed))).toEqual([]);
      expect(bridgesOf(gen(child({ size: 2 }), seed)).filter((t) => t.role === 'village')).toEqual([]);
    }
  });

  it('a learned level of a bridge skill that is due comes back on a bridge on the way', () => {
    let reviews = 0;
    for (let seed = 0; seed < 100; seed++) {
      const l = child();
      l.skills.shapes.level = 3;
      l.skills.shapes.attempts = 10;
      l.skills.shapes.review = { level: 2, step: 0, due: DAY };
      const m = gen(l, seed);
      const back = Object.values(m.tasks).filter((t) => t.skill === 'shapes' && t.review);
      if (back.length) {
        reviews++;
        expect(back[0].role).toBe('village');
        expect(back[0].difficulty).toBe(2);
        expect(m.edges.find((e) => e.id === back[0].at).type).toBe('bridge');
      }
    }
    // Every round with room for it: a round of five always has a slot that is not the stretch.
    expect(reviews).toBe(100);
  });
});
