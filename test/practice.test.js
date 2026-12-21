import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { practiceOptions, practiceMission } from '../src/core/practice.js';
import { machineLevels } from '../src/machines/magic/logic.js';
import { Round } from '../src/core/round.js';
import { CLOSE_UPS } from '../src/scenes/closeups.js';

const { catalog, skills, regions, template } = content;
const options = practiceOptions(catalog, skills);

describe('practising one obstacle (parent area)', () => {
  it('offers every obstacle of the catalog, automats first, then bridges', () => {
    expect(new Set(options.map((o) => o.kind))).toEqual(new Set(Object.keys(catalog.obstacles)));
    const firstBridge = options.findIndex((o) => o.at === 'bridge');
    expect(options.slice(firstBridge).every((o) => o.at === 'bridge')).toBe(true);
    for (const o of options) expect(CLOSE_UPS[o.kind]).toBeTruthy();
  });

  it('offers the magic machine only where the obstacle takes it', () => {
    for (const o of options)
      expect(o.machine.length > 0).toBe(!!catalog.obstacles[o.kind].machine && !!catalog.taskType(o.type).withMachine);
    expect(options.find((o) => o.id === 'planks:number-row').machine).toEqual([1]);
    expect(options.find((o) => o.id === 'planks:pattern-row').machine).toEqual([]);
    expect(options.find((o) => o.kind === 'stones').machine).toEqual([1, 2, 3]);
    expect(options.find((o) => o.kind === 'lift').machine).toEqual([1]);
    expect(options.find((o) => o.kind === 'stairs').machine).toEqual(machineLevels('minus'));
    for (const o of options) expect(o.machineKind).toBe(o.machine.length ? catalog.obstacles[o.kind].machine : null);
  });

  it('makes a round with exactly the chosen obstacle on the way home, at every level', () => {
    for (const o of options) {
      for (const level of o.levels) {
        for (const machine of [0, ...o.machine]) {
          const m = practiceMission({
            catalog,
            regions,
            template,
            kind: o.kind,
            type: o.type,
            level,
            machine,
            seed: 7 + level,
          });
          const tasks = Object.values(m.tasks);
          expect(tasks).toHaveLength(1);
          expect(tasks[0]).toMatchObject({ obstacle: o.kind, type: o.type, difficulty: level });
          expect(m.minTasks).toBe(1);
          if (machine) expect(tasks[0].machine).toEqual({ kind: catalog.obstacles[o.kind].machine, level: machine });
          else expect(tasks[0].machine).toBeUndefined();
          const where =
            o.at === 'node'
              ? m.nodes.find((n) => n.type === 'village').obstacles
              : m.edges.filter((e) => e.type === 'bridge').map((e) => e.obstacle);
          expect(where.map((x) => x.kind)).toEqual([o.kind]);
        }
      }
    }
  });

  it('the round walks to the obstacle and home', () => {
    for (const o of options) {
      const m = practiceMission({
        catalog,
        regions,
        template,
        kind: o.kind,
        type: o.type,
        level: o.levels[0],
        seed: 3,
      });
      const round = new Round(m);
      round.begin();
      expect(round.walkTo(m.goal).then?.obstacle.kind).toBe(o.kind);
    }
  });
});

describe('names in the parent area', () => {
  it('every obstacle and machine level has a name in German (the list shows the id until then)', async () => {
    const { languages } = await import('../src/data/lang/index.js');
    for (const kind of Object.keys(catalog.obstacles))
      expect(languages.de[`parent.practice.kind.${kind}`], kind).toBeTruthy();
    expect(languages.de['parent.practice.machine.0']).toBeTruthy();
    for (const o of options.filter((x) => x.machine.length))
      for (const m of o.machine)
        expect(
          languages.de[
            o.machineKind === 'magic' ? `parent.practice.machine.${m}` : `parent.practice.machine.${o.machineKind}.${m}`
          ],
          `${o.machineKind} ${m}`,
        ).toBeTruthy();
  });
});
