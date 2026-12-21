import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { obstacleSkills } from '../src/core/tips.js';
import { languages } from '../src/data/lang/index.js';

const { catalog, skills } = content;
const list = obstacleSkills(catalog, skills);

describe('what the child learns at each obstacle (parent area)', () => {
  it('lists every obstacle of the catalog once, automats first, then bridges', () => {
    expect(list.map((o) => o.kind).sort()).toEqual(Object.keys(catalog.obstacles).sort());
    const firstBridge = list.findIndex((o) => o.at === 'bridge');
    expect(list.slice(firstBridge).every((o) => o.at === 'bridge')).toBe(true);
  });

  it('names at least one skill of the tree for each, and never the tool', () => {
    for (const o of list) {
      expect(o.skills.length, o.kind).toBeGreaterThan(0);
      for (const id of o.skills) expect(skills[id].tool, `${o.kind} ${id}`).toBeFalsy();
    }
    expect(list.find((o) => o.kind === 'door').skills).toEqual(
      expect.arrayContaining(['count', 'numeral-set', 'complete']),
    );
    expect(list.find((o) => o.kind === 'pier').skills).toEqual(['split']);
  });

  it('has a description and an everyday tip for every obstacle and for the magic machine', () => {
    for (const id of [...list.map((o) => o.kind), 'machine']) {
      expect(languages.de[`parent.tips.what.${id}`], id).toBeTruthy();
      expect(languages.de[`parent.tips.tip.${id}`], id).toBeTruthy();
    }
  });
});
