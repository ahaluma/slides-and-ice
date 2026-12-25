import { describe, it, expect } from 'vitest';
import { repairs } from '../src/tasks/pattern-error/logic.js';
import SKILLS from '../src/data/skills.json';
import { makeSheet } from '../src/sheets/session.js';
import { TYPES } from '../src/sheets/types/index.js';
import { scenesOf, viewsOf } from '../src/sheets/scenes/index.js';
import { recordView, viewKnown, viewsEnough, isLearned, migrateViews } from '../src/sheets/views.js';
import { withViews, blocksOf } from '../src/sheets/session.js';
import { practiceLanguage } from '../src/sheets/lang/index.js';
import { createLearner } from '../src/core/learner.js';
import { createRng } from '../src/core/random.js';

describe.each(Object.values(TYPES))('task type $skill', (type) => {
  it('belongs to a skill of the game and covers its levels', () => {
    expect(SKILLS[type.skill]).toBeTruthy();
    expect(type.maxLevel).toBe(SKILLS[type.skill].maxLevel);
  });

  it.each(scenesOf(type.skill).map((s) => [s.id, s]))(
    'scene %s: one right answer, no two cards alike, spoken lines that exist',
    (id, kit) => {
      const lang = practiceLanguage('de');
      for (let level = 1; level <= type.maxLevel; level++) {
        for (let seed = 1; seed <= 200; seed++) {
          const task = makeSheet(
            { skill: type.skill, difficulty: level, eased: seed % 5 === 0, scene: id },
            createRng(seed),
          );
          // A scene that does not fit the task gives way to one of the block that does.
          if (task.kit.id !== id) {
            expect(kit.fits?.(task.params)).toBe(false);
            continue;
          }
          expect(
            lang[task.prompt?.key ?? task.prompt] ?? task.steps,
            String(task.prompt?.key ?? task.prompt),
          ).toBeTruthy();
          // A scene draws its picture, or nothing where the cards or plates are the whole task.
          expect(kit.scene(task.steps?.[0] ?? task)).toMatch(/^$|<svg/);
          if (task.lay) {
            const place = task.lay;
            expect(place.check(place.solution), `${id} ${level} ${seed}`).toBe(true);
            expect(place.solution.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(place.pile);
            expect(place.check(place.solution.map(() => 0))).toBe(false);
            expect(lang[task.hint], task.hint).toBeTruthy();
            continue;
          }
          if (task.thumbs) {
            expect(task.cards).toEqual([true, false]);
            expect([0, 1]).toContain(task.answer);
            expect(task.guess).toBe(1 / 2);
            expect(lang[task.hint], task.hint).toBeTruthy();
            if (task.trapOf) expect(task.trapOf(task.answer)).toBeNull();
            continue;
          }
          for (const step of task.steps ?? [task]) {
            expect(step.cards.length).toBeGreaterThanOrEqual(2);
            // A chain of cards (the pattern itself) is up to 9 long; otherwise at most 6 cards.
            expect(step.cards.length).toBeLessThanOrEqual(step.chain ? 9 : 6);
            expect(step.answer, `${type.skill} ${level} ${seed}`).toBeGreaterThanOrEqual(0);
            expect(step.answer).toBeLessThan(step.cards.length);
            expect(new Set(step.cards.map((c) => JSON.stringify(c))).size).toBe(step.cards.length);
            expect(lang[step.prompt.key ?? step.prompt], step.prompt.key ?? step.prompt).toBeTruthy();
            expect(lang[step.hint], step.hint).toBeTruthy();
            expect(kit.scene(step)).toMatch(/^$|<svg/);
            step.cards.forEach((_, i) => expect(kit.card(step, i)).toContain('<svg'));
          }
          expect(task.guess).toBeCloseTo((task.steps ?? [task]).reduce((g, s) => g / s.cards.length, 1));
          if (task.trapOf)
            task.cards.forEach((_, i) =>
              expect(task.trapOf(i), `${type.skill} trap on the right card`).toBe(
                i === task.answer ? null : task.trapOf(i),
              ),
            );
        }
      }
    },
  );
});

describe('sorting', () => {
  const key = { color: (p) => p.color, shape: (p) => p.shape, size: (p) => p.size };

  const values = (c, f) => new Set(c.items.map(key[f]));

  it('sorts by colour, then form, then size, and only the right basket matches', () => {
    ['color', 'shape', 'size'].forEach((feature, i) => {
      for (let seed = 1; seed <= 100; seed++) {
        const task = makeSheet({ skill: 'sort', difficulty: i + 1, scene: 'sort.toys' }, createRng(seed));
        expect(task.feature).toBe(feature);
        const same = task.cards.map((c) => c.items.every((p) => key[feature](p) === key[feature](task.piece)));
        expect(same.filter(Boolean)).toHaveLength(1);
        expect(same[task.answer]).toBe(true);
      }
    });
  });

  it('shows the rule in the baskets: each holds one value of it and mixes everything else', () => {
    ['color', 'shape', 'size'].forEach((feature, i) => {
      for (let seed = 1; seed <= 100; seed++) {
        const task = makeSheet({ skill: 'sort', difficulty: i + 1, scene: 'sort.toys' }, createRng(seed));
        for (const c of task.cards) {
          expect(c.items).toHaveLength(3);
          expect(values(c, feature).size).toBe(1);
          for (const other of ['color', 'shape'].filter((f) => f !== feature)) expect(values(c, other).size).toBe(3);
        }
        expect(task.prompt).toBe('uebung.scene.sort.say');
      }
    });
  });

  it('points from the piece into one of the three baskets for yes or no', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const task = makeSheet({ skill: 'sort', difficulty: 2, scene: 'sort.toys-claim' }, createRng(seed));
      expect(task.prompt).toBe('uebung.scene.sort.check');
      expect(task.baskets).toHaveLength(3);
      expect(task.cards).toHaveLength(2);
      const fits = task.baskets[task.pointAt].items.every((p) => p.shape === task.piece.shape);
      expect(task.cards[task.answer]).toBe(task.cards[fits ? 0 : 1]);
    }
  });

  it('puts the colour trap into form tasks, and no help from colour into size tasks', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const form = makeSheet({ skill: 'sort', difficulty: 2, scene: 'sort.toys' }, createRng(seed));
      expect(values(form.cards[form.answer], 'color').has(form.piece.color)).toBe(false);
      expect(form.cards.some((c, i) => i !== form.answer && values(c, 'color').has(form.piece.color))).toBe(true);
      const size = makeSheet({ skill: 'sort', difficulty: 3, scene: 'sort.toys' }, createRng(seed));
      expect(values(size.cards[size.answer], 'color').has(size.piece.color)).toBe(false);
    }
  });
});

describe('shared with the game', () => {
  it('takes each task from the game generator of the skill', () => {
    for (const type of Object.values(TYPES)) {
      if (type.skill === 'transform') continue; // a tool in the game: its own small generator
      expect(type.game.skills).toContain(type.skill);
      const task = makeSheet({ skill: type.skill, difficulty: 1 }, createRng(9));
      expect(task.params).toEqual(type.game.generate({ difficulty: 1, rng: createRng(9) }));
    }
  });
});

describe('the named wrong answers of the game, on the cards', () => {
  const each = (skill, level, scene, fn = scene) => {
    for (let seed = 1; seed <= 150; seed++)
      fn(makeSheet({ skill, difficulty: level, ...(typeof scene === 'string' ? { scene } : {}) }, createRng(seed)));
  };

  it('double: both wings together are right, the one wing alone is on a card and is `no-mirror`', () => {
    each('double', 2, (s) => {
      const together = s.steps?.[1] ?? s;
      expect(together.cards[together.answer]).toBe(2 * together.spots.length);
      expect(together.trapOf(together.cards.indexOf(together.spots.length))).toBe('no-mirror');
      expect(together.trapOf(together.answer)).toBeNull();
    });
  });

  it('double: the left wing is finished; the child lays the right one, with dots to spare', () => {
    for (let level = 1; level <= 3; level++)
      for (let seed = 1; seed <= 50; seed++) {
        const { lay, params } = makeSheet(
          { skill: 'double', difficulty: level, scene: 'double.butterfly-dots' },
          createRng(seed),
        );
        expect(lay.start).toEqual([params.half, 0]);
        expect(lay.fixed).toEqual([0]);
        expect(lay.pile - params.half).toBeGreaterThan(params.half);
        expect(lay.check([params.half, params.half + 1])).toBe(false);
      }
  });
});

describe('pictures to choose from', () => {
  const each = (skill, level, fn) => {
    for (let seed = 1; seed <= 150; seed++) fn(makeSheet({ skill, difficulty: level }, createRng(seed)));
  };

  it('pattern error: only the wrong card is taken, and only a colour that mends the chain', () => {
    for (const level of [1, 2, 3])
      each('pattern-error', level, (s) => {
        const [find, mend] = s.steps;
        expect(find.answer).toBe(s.params.wrong);
        expect(mend.cards[mend.answer]).toBe(s.params.right);
        expect(mend.cards.filter((c) => repairs(s.params.cards, s.params.unit.length, s.params.wrong, c)).length).toBe(
          1,
        );
      });
  });

  it('split: the cloth hides one part, and the whole on a card is `total`', () => {
    each('split', 3, (s) => {
      expect(s.cards[s.answer]).toBe(s.parts[s.hidden]);
      expect(s.parts[0] + s.parts[1]).toBe(s.target);
      expect(s.trapOf(s.cards.indexOf(s.target))).toBe('total');
    });
  });
});

describe('views (Sichten)', () => {
  const good = { solved: true, mistakes: 0, maxHelp: 0, guess: 1 / 3 };

  it('gives the pilot blocks only the views that fit them', () => {
    expect(viewsOf('numeral-set')).toEqual(['say', 'apply', 'check']);
    expect(viewsOf('double')).toEqual(['say', 'apply']);
    expect(viewsOf('split')).toEqual(['say', 'apply']);
    expect(viewsOf('sort')).toEqual(['say', 'check']);
    expect(viewsOf('transform')).toEqual(['say']);
    // A skill a stage plays has no sheets any more (docs/stages.md).
    expect(viewsOf('count')).toEqual([]);
  });

  it('learns a block only with its top level and two views, one beyond saying', () => {
    const l = createLearner(SKILLS);
    l.skills['numeral-set'].done = true;
    expect(isLearned(l, 'numeral-set')).toBe(false);
    recordView(l, 'numeral-set', 'say', good);
    recordView(l, 'numeral-set', 'say', good);
    expect(viewKnown(l, 'numeral-set', 'say')).toBe(true);
    expect(viewsEnough(l, 'numeral-set')).toBe(false);
    recordView(l, 'numeral-set', 'check', good);
    recordView(l, 'numeral-set', 'check', { ...good, mistakes: 1 });
    expect(viewsEnough(l, 'numeral-set')).toBe(false);
    recordView(l, 'numeral-set', 'check', good);
    expect(isLearned(l, 'numeral-set')).toBe(true);
  });

  it('a block with one view needs only that one', () => {
    const l = createLearner(SKILLS);
    l.skills.transform.done = true;
    recordView(l, 'transform', 'say', good);
    recordView(l, 'transform', 'say', good);
    expect(isLearned(l, 'transform')).toBe(true);
  });

  it('counts the sheets of before as the view say', () => {
    const l = createLearner(SKILLS);
    l.history = [
      { skill: 'count', taskType: 'uebung.count', ...good },
      { skill: 'count', taskType: 'uebung.count', ...good },
    ];
    expect(viewKnown(migrateViews(l), 'count', 'say')).toBe(true);
  });

  it('mixes views in blocks of one kind: an unknown one first, a new one a level lower', () => {
    const l = createLearner(SKILLS);
    recordView(l, 'numeral-set', 'say', good);
    recordView(l, 'numeral-set', 'say', good);
    for (let seed = 1; seed <= 50; seed++) {
      const list = withViews(
        Array.from({ length: 6 }, () => ({ skill: 'numeral-set', difficulty: 3 })),
        l,
        createRng(seed),
      );
      list.forEach((it, i) => {
        expect(it.view).not.toBe('say');
        expect(it.difficulty).toBe(2);
        expect(scenesOf('numeral-set').find((s) => s.id === it.scene).view).toBe(it.view);
        // Three of a kind, then the other kind.
        if (i % 3) expect(it.scene).toBe(list[i - 1].scene);
      });
      expect(list[3].view).not.toBe(list[0].view);
    }
  });

  it('cuts a round into blocks of three to five', () => {
    const sizes = (n) => blocksOf(Array.from({ length: n }, () => ({ skill: 'count' }))).map((b) => b.length);
    expect(sizes(5)).toEqual([5]);
    expect(sizes(6)).toEqual([3, 3]);
    expect(sizes(7)).toEqual([4, 3]);
    expect(sizes(11)).toEqual([4, 4, 3]);
    const planned = [...Array(3).fill({ skill: 'count', view: 'apply' }), ...Array(3).fill({ skill: 'count' })];
    expect(blocksOf(planned).map((b) => b.length)).toEqual([3, 3]);
  });
});

import { idleFor, PACE } from '../src/sheets/pace.js';

describe('practice app: how long it waits before it helps', () => {
  const withTaps = (ms) => ({ history: ms.map((m) => ({ obstacle: 'blatt', ms: m })) });

  it('waits 9 seconds for a guest and until there are enough sheets', () => {
    expect(idleFor(null)).toBe(9000);
    expect(idleFor(withTaps([1000, 1000, 1000, 1000]))).toBe(PACE.start);
  });

  it('waits twice the child’s usual time to the first tap', () => {
    expect(idleFor(withTaps([4000, 5000, 5000, 6000, 30000]))).toBe(10000);
  });

  it('never waits less than 6 or more than 15 seconds', () => {
    expect(idleFor(withTaps([500, 800, 900, 1000, 1200]))).toBe(6000);
    expect(idleFor(withTaps([20000, 20000, 20000, 20000, 20000]))).toBe(15000);
  });

  it('only looks at the last practice sheets, not at the game', () => {
    const learner = withTaps([20000, 20000, 20000, 20000, 20000]);
    learner.history.push(...Array.from({ length: 20 }, () => ({ obstacle: 'blatt', ms: 3000 })));
    learner.history.push({ obstacle: 'door', ms: 60000 });
    expect(idleFor(learner)).toBe(6000);
  });
});

describe('the practice lines', () => {
  it('are written in every language of the game, with the same keys and placeholders as German', async () => {
    const { own } = await import('../src/sheets/lang/index.js');
    const { languageCodes } = await import('../src/data/lang/index.js');
    const holes = (s) =>
      [...s.matchAll(/\{(\w+)\}/g)]
        .map((m) => m[1])
        .sort()
        .join(',');
    for (const code of languageCodes) {
      expect(own[code], `src/sheets/lang/${code}.json`).toBeTruthy();
      expect(Object.keys(own[code]).sort(), code).toEqual(Object.keys(own.de).sort());
      for (const [k, v] of Object.entries(own[code])) expect(holes(v), `${code} ${k}`).toBe(holes(own.de[k]));
    }
  });
});
