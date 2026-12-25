import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  composeTask,
  COMPOSITES,
  placeIn,
  pourTask,
  parts,
  CUPS,
  GLASS,
  orderTask,
  fallsAt,
  STAIRS,
  weighTask,
  tilt,
  THINGS,
  PAIRS,
  fitsLength,
  STEPS,
  SKILLS,
  planRun,
  record,
  secure,
  level,
  LEVELS,
  goesOn,
  MAX_MISSES,
  reachTask,
  fitTask,
  measureTask,
  SHAPES,
  checksRight,
  finishRun,
} from '../src/workbench/plan.js';
import { LINES } from '../src/workbench/lines.js';
import { CODES } from '../src/core/languages.js';

const seq = (...xs) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};
const at = (skill, l, fits = 0) => ({ [skill]: { fits, misses: 0, level: l } });

test('the steps follow the learning trajectories: compare a length, measure it, order boards, shapes, weight, pouring, then shapes put together', () => {
  assert.deepEqual(
    STEPS.map((s) => s.id),
    ['reach', 'measure', 'order', 'fit', 'weigh', 'pour', 'compose'],
  );
  assert.deepEqual(SKILLS, ['reach', 'measure', 'order', 'fit', 'weigh', 'pour', 'compose']);
});

test('two fits in a row move a skill a level up; on the top level they make it secure; two misses move it down', () => {
  let s = {};
  s = record(s, 'reach', true);
  assert.equal(level(s, 'reach'), 0);
  s = record(s, 'reach', true);
  assert.equal(level(s, 'reach'), 1, 'harder now');
  assert.equal(secure(s, 'reach'), false);
  s = record(record(s, 'reach', true), 'reach', true);
  assert.equal(level(s, 'reach'), LEVELS - 1);
  s = record(record(s, 'reach', true), 'reach', true);
  assert.equal(secure(s, 'reach'), true, 'secure on the top level');
  s = record(s, 'reach', false);
  assert.equal(secure(s, 'reach'), false);
  s = record(s, 'reach', false);
  assert.equal(level(s, 'reach'), LEVELS - 2, 'two misses in a row: a level down');
  assert.equal(record(s, 'reach', null), s, 'no answer changes nothing');
  assert.throws(() => record(s, 'juggle', true));
  assert.equal(
    secure(record(record({}, 'fit', true), 'fit', true), 'reach'),
    false,
    'each skill counts only for itself',
  );
});

test("a secure step mostly drops out and comes back now and then; the run rules are the cookie tray's", () => {
  const all = Object.fromEntries(SKILLS.map((k) => [k, { fits: 2, misses: 0, level: LEVELS - 1 }]));
  assert.deepEqual(
    planRun(all, () => 0.9),
    [],
  );
  assert.deepEqual(
    planRun(all, () => 0.1),
    ['reach', 'measure', 'order', 'fit', 'weigh', 'pour', 'compose'],
  );
  assert.deepEqual(
    planRun({}, () => 0.9),
    ['reach', 'measure', 'order', 'fit', 'weigh', 'pour', 'compose'],
  );
  assert.equal(MAX_MISSES, 2);
  assert.equal(goesOn(2), false);
  assert.equal(checksRight(finishRun(finishRun({}))), false, 'from the third run a right answer gets only the tick');
});

test('reach: exactly one board is long enough, the others are shorter than the gap', () => {
  for (const l of [0, 1, 2]) {
    for (const r of [0, 0.4, 0.8]) {
      const t = reachTask(at('reach', l), seq(r, 0.3, 0.7, 0.1));
      assert.equal(t.boards.length, l === 2 ? 3 : 2);
      assert.equal(t.boards.filter((b) => b > t.gap).length, 1);
      assert.equal(t.boards[t.right], t.gap + 1);
      assert.equal(t.flush, l === 0, 'flush only in the first level');
      assert.ok(t.gap >= 2 && t.gap <= 4);
    }
  }
  const first = reachTask({}, () => 0.5);
  assert.equal(Math.min(...first.boards), first.gap - 1, 'a big difference in the first level');
  assert.equal(reachTask({ runs: 0 }, () => 0).gap % 2, 1, 'odd and even gaps take turns');
  assert.equal(reachTask({ runs: 1 }, () => 0).gap % 2, 0);
});

test("fit: exactly one block has the hole's shape; the first level has circle, square and triangle", () => {
  for (const l of [0, 1, 2]) {
    for (const r of [0, 0.3, 0.6, 0.95]) {
      const t = fitTask(at('fit', l), seq(r, 0.5, 0.2, 0.8));
      assert.equal(t.blocks.length, 3);
      assert.equal(new Set(t.blocks).size, 3);
      assert.equal(t.blocks.filter((b) => b === t.hole).length, 1);
      assert.equal(t.blocks[t.right], t.hole);
      assert.ok(t.blocks.every((b) => SHAPES.includes(b)));
      if (l === 0) assert.ok(t.blocks.every((b) => ['circle', 'square', 'triangle'].includes(b)) && t.turned === 0);
      if (l < 2) assert.equal(t.turned, 0, 'the hole is turned only in the top level');
    }
  }
});

test('measure: boards of 2 to 4 blocks first, the rack is five a row, the cards go one past the board', () => {
  for (const r of [0, 0.5, 0.99]) {
    const t = measureTask({}, () => r);
    assert.ok(t.length >= 2 && t.length <= 4);
    assert.equal(t.rack, 5);
    assert.ok(t.cards > t.length && t.cards <= t.rack);
    const top = measureTask(at('measure', 2), () => r);
    assert.ok(top.length >= 5 && top.length <= 8 && top.rack === 10 && top.colours);
    assert.ok(top.cards > top.length && top.cards <= top.rack);
  }
});

test('every language has every line; every question is a question by its words', () => {
  const first = { de: ['Wie', 'Welches', 'Welcher', 'Welche', 'Was', 'In'], en: ['How', 'Which'] };
  const keys = Object.keys(LINES.en).sort();
  for (const code of CODES) {
    const L = LINES[code];
    assert.ok(L, `lines in ${code}`);
    assert.deepEqual(Object.keys(L).sort(), keys);
    for (const key of ['reach', 'fit', 'measure', 'weigh', 'balance', 'pour', 'compose', 'composeTwo']) {
      // The cups are asked about in two ways: two cups (more) and three (most).
      const lines = key === 'pour' ? [2, 3].map((n) => L.pour(n)) : L[key];
      for (const line of [lines].flat(2)) {
        assert.match(line, /\?$/);
        // Nepali asks with a question word inside the sentence, its verb last.
        if (code === 'ne') assert.match(line, /(कति|कुन)/, `ne.${key}: ${line}`);
        else assert.ok(first[code].includes(line.split(' ')[0]), `${code}.${key}: ${line}`);
      }
    }
    for (const s of SHAPES) assert.ok(L.shape[s], `${code} names ${s}`);
    for (const t of Object.keys(THINGS)) assert.ok(L.thing[t], `${code} names ${t}`);
  }
  assert.equal(LINES.de.reachResult(LINES.de.colour.blue), 'Das blaue Brett reicht.');
  assert.equal(LINES.de.fitResult(LINES.de.shape.triangle), 'Das Dreieck passt.');
  assert.equal(LINES.de.measureResult(4), 'Das Brett ist vier Klötze lang.');
  assert.equal(LINES.en.measureResult(3), 'The board is three blocks long.');
});

test("measure uses the board over the gap when its length is one of the child's level, else a new one", () => {
  assert.equal(fitsLength({}, 3), true);
  assert.equal(measureTask({}, () => 0, 3).length, 3, 'the board over the gap');
  assert.equal(fitsLength({}, 5), false);
  assert.ok(measureTask({}, () => 0, 5).length <= 4, 'too long for the first level: a new board');
  assert.equal(fitsLength(at('measure', 2), 4), false);
});

test('weigh: the heavier side goes down; first the bigger thing is the heavier one, then the size misleads', () => {
  assert.equal(tilt(3, 1), 'left');
  assert.equal(tilt(1, 3), 'right');
  assert.equal(tilt(2, 2), 'level');
  for (const [heavy, light] of PAIRS[0])
    assert.ok(
      THINGS[heavy].weight > THINGS[light].weight && THINGS[heavy].size >= THINGS[light].size,
      `${heavy} and ${light}`,
    );
  for (const [heavy, light] of PAIRS[1])
    assert.ok(
      THINGS[heavy].weight > THINGS[light].weight && THINGS[heavy].size < THINGS[light].size,
      `${heavy} looks lighter than ${light}`,
    );
  for (const r of [0, 0.3, 0.6, 0.9]) {
    const t = weighTask({}, seq(r, r));
    assert.equal(t.kind, 'pick');
    assert.equal(tilt(THINGS[t.left].weight, THINGS[t.right].weight), t.down);
  }
  const c = weighTask(at('weigh', 2), () => 0.5);
  assert.equal(c.kind, 'count');
  assert.ok(c.n >= 1 && c.n <= 5 && c.cards > c.n);
  assert.equal(LINES.de.balanceResult(3, 3), 'Drei und drei. Die Waage ist gerade.');
  assert.equal(LINES.de.weighResult(LINES.de.thing.stone), 'Der Stein ist schwerer.');
});

test('order: a staircase holds the ball only with each board below longer than the one above', () => {
  assert.equal(fallsAt([360, 240, 120]), null, 'the longest at the bottom: it rolls down step by step');
  assert.equal(fallsAt([240, 360, 120]), 1, 'the second row sticks out further than the first: it falls off there');
  assert.equal(fallsAt([360, 120, 240]), 2);
  assert.equal(fallsAt([300, 240, 240]), 2, 'two the same: no step to land on');
  for (const l of [0, 1, 2]) {
    const t = orderTask(at('order', l), () => 0.5);
    assert.deepEqual(
      [...t.lying].sort((a, b) => a - b),
      STAIRS[l],
    );
    assert.equal(new Set(t.lengths).size, t.lengths.length, 'no two boards alike');
  }
  assert.equal(orderTask(at('order', 2)).lengths.length, 4);
  // A request to build: the verb comes first in German and English, last in Nepali.
  for (const code of CODES) assert.match(LINES[code].order, /^(Bau|Leg|Build|Lay) |बनाऊ।$/);
});

test('pour: into exactly one cup the most fits, and every cup fits into its glass; at the top the tallest is not it', () => {
  CUPS.forEach((sets, l) => {
    for (const cups of sets) {
      const most = Math.max(...cups.map(parts));
      assert.equal(cups.filter((c) => parts(c) === most).length, 1);
      assert.ok(most <= GLASS.parts, 'no glass runs over');
      for (const c of cups) assert.ok(parts(c) === most || parts(c) <= most - 1, 'a difference to see in the glasses');
      const tallest = Math.max(...cups.map((c) => c.h));
      if (l === 1)
        assert.ok(
          cups.every((c) => c.h === tallest),
          'all of one height: only the width counts',
        );
      if (l === 2)
        assert.ok(
          cups.every((c) => c.h < tallest || parts(c) < most),
          'the tallest cup is not the one',
        );
    }
    for (const r of [0, 0.3, 0.9]) {
      const t = pourTask(at('pour', l), () => r);
      assert.equal(parts(t.cups[t.right]), Math.max(...t.cups.map(parts)));
    }
  });
  assert.equal(LINES.de.pour(2), 'In welchen Becher passt mehr Wasser?');
  assert.equal(LINES.de.pourResult(LINES.de.colour.blue, 3), 'In den blauen Becher passt am meisten Wasser.');
});

test('compose: the right part fills its gap, a smaller block goes in but leaves room, a big one stays on the rim', () => {
  for (const c of Object.values(COMPOSITES)) {
    for (const i of [0, 1]) {
      assert.ok(placeIn(c.parts[i], c.parts[i]).inside, 'a part fits its own place');
      assert.ok(placeIn(c.parts[i], c.gaps[0]).inside, 'the smaller block goes in');
      assert.equal(placeIn(c.parts[i], c.big[0]).inside, false, 'the big block does not');
    }
  }
  for (const l of [0, 1]) {
    const t = composeTask(at('compose', l), seq(0.2, 0.7, 0.4, 0.1));
    assert.equal(t.missing.length, 1);
    assert.equal(t.laid.length, 1);
    assert.equal(t.blocks.filter((b) => b.fits === t.missing[0]).length, 1);
    assert.equal(t.turned, l === 1 ? 90 : 0);
  }
  const two = composeTask(at('compose', 2), () => 0.3);
  assert.deepEqual(two.missing, [0, 1]);
  assert.equal(two.blocks.length, 4);
  assert.equal(LINES.de.composeResult, 'Jetzt ist das Loch voll.');
});
