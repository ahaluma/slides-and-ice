import { describe, it, expect } from 'vitest';
import { generateMission } from '../src/core/generator.js';
import { createLearner, recordTask } from '../src/core/learner.js';
import { isSkillOpen, openSkills, focusSkills, checkTree, depthOf, ROOT } from '../src/core/skills.js';
import { createRng } from '../src/core/random.js';
import { numberRow } from '../src/tasks/number-row/logic.js';
import { content } from '../src/content.js';
import template from '../src/data/missions/piko-lost.json';
import skills from '../src/data/skills.json';
import meadow from '../src/data/regions/meadow.json';
import forest from '../src/data/regions/forest.json';
import de from '../src/data/lang/de.json';

const regions = { meadow, forest };
const { catalog } = content;
const learnerWith = (levels = {}, missions = 10) => {
  const l = createLearner(skills);
  l.missionsCompleted = missions;
  for (const [k, v] of Object.entries(levels)) l.skills[k].level = v;
  return l;
};
const skillsUsed = (learner, age, n = 150) => {
  const used = new Set();
  for (let seed = 0; seed < n; seed++) {
    const m = generateMission({ template, regions, learner, catalog, skills, seed, age });
    for (const t of Object.values(m.tasks)) used.add(t.skill);
  }
  return used;
};

describe('skill tree', () => {
  it('is one tree: every skill hangs under sort, only the magic machine stands outside as a tool', () => {
    expect(checkTree(skills)).toEqual([]);
    expect(ROOT).toBe('sort');
    expect(Object.keys(skills).filter((id) => depthOf(skills, id) === Infinity)).toEqual(['transform']);
    for (const [id, s] of Object.entries(skills)) {
      for (const n of Object.keys(s.needs)) expect(skills[n], `${id} needs ${n}`).toBeDefined();
      expect(de[s.nameKey], s.nameKey).toBeTruthy();
      expect(s.fromAge, `${id}: the age sets only the size of a round`).toBeUndefined();
    }
  });

  it('finds a second root, a loop and an unknown skill', () => {
    expect(checkTree({ ...skills, extra: { maxLevel: 3, nameKey: 'x', needs: {} } })).toContain(
      'extra does not hang under sort',
    );
    expect(
      checkTree({
        ...skills,
        a: { maxLevel: 3, nameKey: 'x', needs: { b: 2 } },
        b: { maxLevel: 3, nameKey: 'x', needs: { a: 2 } },
      }),
    ).toEqual(['a does not hang under sort', 'b does not hang under sort']);
    expect(checkTree({ ...skills, a: { maxLevel: 3, nameKey: 'x', needs: { nope: 2 } } })).toContain(
      'a needs unknown skill nope',
    );
    expect(checkTree({ ...skills, a: { maxLevel: 3, nameKey: 'x', needs: { sort: 4 } } })).toContain(
      'a needs sort at level 4: only 2 or 3',
    );
  });

  it('a new child has only the root open (and the magic machine, which comes only with an obstacle)', () => {
    expect(openSkills(skills, learnerWith()).sort()).toEqual(['sort', 'transform']);
  });

  it('opens the next branch when the skill before is shown: level 2, or three clean tasks on one day', () => {
    const branch = ['one-to-one', 'order-size', 'pattern', 'shapes', 'subitize'];
    expect(openSkills(skills, learnerWith({ sort: 2 })).sort()).toEqual(['sort', 'transform', ...branch].sort());
    const l = learnerWith();
    for (let i = 0; i < 2; i++)
      recordTask(l, skills, { skill: 'sort', solved: true, mistakes: 0, maxHelp: 0 }, new Date(2026, 0, 10, 9 + i));
    expect(isSkillOpen(skills, l, 'shapes')).toBe(false);
    // A task with a mistake, and one made easier, do not count.
    recordTask(l, skills, { skill: 'sort', solved: true, mistakes: 1, maxHelp: 0 }, new Date(2026, 0, 10, 12));
    recordTask(
      l,
      skills,
      { skill: 'sort', solved: true, mistakes: 0, maxHelp: 0, eased: true },
      new Date(2026, 0, 10, 13),
    );
    expect(isSkillOpen(skills, l, 'shapes')).toBe(false);
    recordTask(l, skills, { skill: 'sort', solved: true, mistakes: 0, maxHelp: 0 }, new Date(2026, 0, 10, 14));
    expect(l.skills.sort.level).toBe(1); // moving up still takes two days
    expect(openSkills(skills, l).sort()).toEqual(['sort', 'transform', ...branch].sort());
  });

  it('the harder skills wait until the skill before is at level 3', () => {
    const base = { sort: 2, 'one-to-one': 2, count: 2, subitize: 2 };
    const many = (extra) => {
      const l = learnerWith({ ...base, ...extra });
      l.skills.pattern.cleanTasks = 9; // clean tasks open a branch, but never a red one
      l.skills['number-sequence'].cleanTasks = 9;
      return l;
    };
    expect(isSkillOpen(skills, many({ pattern: 2 }), 'pattern-error')).toBe(false);
    expect(isSkillOpen(skills, many({ pattern: 3 }), 'pattern-error')).toBe(true);
    expect(isSkillOpen(skills, many({ 'number-sequence': 2 }), 'count-back')).toBe(false);
    expect(isSkillOpen(skills, many({ 'number-sequence': 3 }), 'count-back')).toBe(true);
    expect(isSkillOpen(skills, many({ 'compare-sets': 2, 'match-sets': 2 }), 'chance')).toBe(false);
    expect(isSkillOpen(skills, many({ 'compare-sets': 3, 'match-sets': 2 }), 'chance')).toBe(true);
    expect(isSkillOpen(skills, many({ complete: 2, 'five-friends': 2, 'match-sets': 2 }), 'five-frame')).toBe(false);
    expect(isSkillOpen(skills, many({ complete: 2, 'five-friends': 2, 'match-sets': 3 }), 'five-frame')).toBe(true);
    // Friends of ten come after splitting, splitting after friends of five.
    expect(isSkillOpen(skills, many({ complete: 2 }), 'split')).toBe(false);
    expect(isSkillOpen(skills, many({ complete: 2, 'five-friends': 2 }), 'split')).toBe(true);
    expect(isSkillOpen(skills, many({ complete: 2, 'five-friends': 2 }), 'ten-friends')).toBe(false);
    expect(isSkillOpen(skills, many({ complete: 2, 'five-friends': 2, split: 2 }), 'ten-friends')).toBe(true);
  });

  it('keeps a skill open once the child has played it', () => {
    const l = learnerWith({ sort: 2, 'one-to-one': 2, count: 2 });
    l.skills.complete.attempts = 1;
    l.skills.count.level = 1; // counting dropped back
    expect(isSkillOpen(skills, l, 'complete')).toBe(true);
    expect(isSkillOpen(skills, l, 'numeral-set')).toBe(false);
  });

  it('works on a few skills at once: those with the fewest tasks, then the ones nearest the root', () => {
    const l = learnerWith({ sort: 2 });
    expect(focusSkills(skills, l)).toEqual(['sort', 'one-to-one', 'order-size']);
    l.skills.sort.attempts = 6;
    l.skills['one-to-one'].attempts = 2;
    expect(focusSkills(skills, l)).toEqual(['order-size', 'pattern', 'shapes']);
    // A skill learned to its top level is not worked on any more; the tool never is.
    for (const id of ['order-size', 'pattern', 'shapes', 'subitize']) l.skills[id].attempts = 4;
    l.skills.sort.attempts = 1;
    l.skills.sort.level = 3;
    expect(focusSkills(skills, l)[0]).toBe('sort'); // at the top level, not yet learned there
    l.skills.sort.done = true;
    expect(focusSkills(skills, l)).toEqual(['one-to-one', 'order-size', 'pattern']);
  });

  it('the generator uses only open skills, whatever the age', () => {
    for (const age of [4, 6]) {
      expect([...skillsUsed(learnerWith(), age)]).toEqual(['sort']);
      const used = skillsUsed(learnerWith({ sort: 2 }), age);
      for (const id of used) expect(isSkillOpen(skills, learnerWith({ sort: 2 }), id), id).toBe(true);
    }
  });
});

describe('number sequence (number-row)', () => {
  it('builds numbers in order with valid gaps and a right plank among the choices', () => {
    for (let seed = 0; seed < 300; seed++) {
      for (const d of [1, 2, 3]) {
        const p = numberRow.generate({ difficulty: d, rng: createRng(seed) });
        const nums = p.sequence.map((i) => p.tokens[i].number);
        nums.forEach((n, i) => i && expect(n).toBe(nums[i - 1] + 1));
        expect(Math.max(...nums)).toBeLessThanOrEqual(10);
        expect(p.gaps).not.toContain(0);
        for (let i = 1; i < p.gaps.length; i++) expect(p.gaps[i] - p.gaps[i - 1]).toBeGreaterThan(1);
        for (const g of p.gaps) expect(p.choices).toContain(p.sequence[g]);
        expect(new Set(p.choices).size).toBe(p.choices.length);
        expect(p.choices.length).toBe(d === 1 ? 2 : 3);
        if (d === 1) expect(p.tokens[0].dots).toBe(true);
        if (d === 1) expect(Math.max(...p.choices.map((c) => p.tokens[c].number))).toBeLessThanOrEqual(5);
        for (const g of p.gaps) expect(numberRow.check(p, g, p.sequence[g])).toBe(true);
      }
    }
  });
});

describe('the same amount (balance)', () => {
  it('has enough of each kind, a wrong kind on level 2, two kinds in different numbers on level 3', async () => {
    const { balance } = await import('../src/tasks/balance/logic.js');
    for (let seed = 0; seed < 200; seed++) {
      for (const d of [1, 2, 3]) {
        const p = balance.generate({ difficulty: d, rng: createRng(seed), region: meadow });
        const kinds = Object.keys(p.far);
        expect(kinds.length).toBe(d === 3 ? 2 : 1);
        if (d === 3) expect(p.far[kinds[0]]).not.toBe(p.far[kinds[1]]);
        for (const id of kinds) expect(p.pile.filter((x) => x === id).length).toBeGreaterThan(p.far[id]);
        expect(p.pile.some((id) => !balance.fits(p, id))).toBe(d === 2);
        expect(p.count).toBeLessThanOrEqual(6);
        const right = kinds.flatMap((id) => Array(p.far[id]).fill(id));
        expect(balance.tilt(p, right)).toBe(0);
        expect(balance.solved(p, right)).toBe(true);
        expect(balance.tilt(p, [])).toBe(p.count);
        for (const id of p.pile) expect(p.items[id]).toBeDefined();
      }
    }
  });

  it('level but mixed up is not solved', async () => {
    const { balance } = await import('../src/tasks/balance/logic.js');
    const p = { far: { apple: 2, berry: 3 }, count: 5 };
    expect(balance.tilt(p, ['apple', 'apple', 'apple', 'berry', 'berry'])).toBe(0);
    expect(balance.solved(p, ['apple', 'apple', 'apple', 'berry', 'berry'])).toBe(false);
    expect(balance.solved(p, ['berry', 'apple', 'berry', 'apple', 'berry'])).toBe(true);
  });
});
