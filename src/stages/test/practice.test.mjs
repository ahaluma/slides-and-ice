import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STEPS,
  SKILLS,
  planRun,
  record,
  secure,
  goesOn,
  pairs,
  fairShare,
  MAX_MISSES,
  notePace,
  countWait,
  nudgeAfter,
  COUNT_WAIT,
  FIRST_LEVEL,
  FIVES,
  cookiesForRun,
  RUNS_WITH_CHECK,
  checksRight,
  finishRun,
  AMOUNTS,
  MAX_COOKIES,
  amountLevel,
  cookiesFor,
  shapesFor,
  shapeLevel,
  SHAPES,
  THINGS,
  thingFor,
} from '../src/practice/plan.js';
import { LINES, linesFor } from '../src/practice/lines.js';
import { CODES } from '../src/core/languages.js';

test('the steps follow the learning trajectories: count, compare, make the same, one more and one less, share', () => {
  assert.deepEqual(
    STEPS.map((s) => s.id),
    [
      'distribute',
      'count',
      'same',
      'compare',
      'match',
      'left',
      'add',
      'take',
      'fill5',
      'hidden5',
      'fill10',
      'hidden10',
      'share',
    ],
  );
  assert.equal(new Set(SKILLS).size, SKILLS.length);
  assert.ok(SKILLS.includes('more') && SKILLS.includes('fewer'), 'more and fewer are two skills');
});

test('a skill is secure after two fitting answers in a row; a miss starts again', () => {
  let s = {};
  s = record(s, 'count', true);
  assert.equal(secure(s, 'count'), false);
  s = record(s, 'count', true);
  assert.equal(secure(s, 'count'), true);
  s = record(s, 'count', false);
  assert.equal(secure(s, 'count'), false);
  assert.equal(record(s, 'count', null), s, 'no answer changes nothing');
  assert.throws(() => record(s, 'juggle', true));
  // fewer never counts as more
  s = record(record({}, 'fewer', true), 'fewer', true);
  assert.equal(secure(s, 'more'), false);
});

test('secure steps mostly drop out of the next run and come back now and then; sharing out always opens it', () => {
  const all = Object.fromEntries(SKILLS.map((k) => [k, { fits: 2 }]));
  assert.deepEqual(
    planRun(all, () => 0.9),
    ['distribute'],
  );
  assert.deepEqual(
    planRun(all, () => 0.1),
    STEPS.map((s) => s.id),
    'a short repetition',
  );
  assert.deepEqual(
    planRun({}, () => 0.9),
    STEPS.map((s) => s.id).filter((id) => !['add', 'take', 'fill5', 'hidden5', 'fill10', 'hidden10'].includes(id)),
    'the first level: no cookie moves by itself, no fives and tens',
  );
  const compareHalf = { more: { fits: 2 } };
  assert.ok(planRun(compareHalf, () => 0.9).includes('compare'), 'compare stays while fewer is not secure');
});

test('two misses over the whole run end it', () => {
  assert.equal(MAX_MISSES, 2);
  assert.equal(goesOn(1), true);
  assert.equal(goesOn(2), false);
});

test('pairs and a fair share', () => {
  assert.deepEqual(pairs(4, 2), { paired: 2, extra: 2, more: 'red' });
  assert.deepEqual(pairs(3, 3), { paired: 3, extra: 0, more: null });
  assert.deepEqual(fairShare(5), { each: 2, over: 1 });
  assert.deepEqual(fairShare(6), { each: 3, over: 0 });
});

test('every language has every line, and each line gives text', () => {
  const keys = Object.keys(LINES.en).sort();
  for (const code of CODES) {
    assert.ok(LINES[code], `lines in ${code}`);
    assert.deepEqual(Object.keys(LINES[code]).sort(), keys, `same keys in ${code}`);
    const L = LINES[code];
    for (const [key, v] of Object.entries(L)) {
      const out =
        typeof v === 'function'
          ? key === 'compareResult'
            ? v('red', true)
            : key === 'plateSaid'
              ? v('blue')
              : key === 'shareResult'
                ? v(2, 1)
                : key === 'thenSame'
                  ? v(true)
                  : key === 'howMany'
                    ? v(L.plate.red)
                    : key === 'bond'
                      ? v(3, 2, 5)
                      : v(3, 2)
          : v;
      for (const s of [out].flat())
        if (typeof s === 'string') assert.ok(s.length > 0 && !s.includes('undefined'), `${code}.${key}`);
    }
  }
  assert.equal(LINES.en.total(1), 'One cookie.');
  assert.equal(LINES.de.total(1), 'Ein Keks.');
  assert.equal(LINES.de.matchResult(2), 'Zwei und zwei. Gleich viele.');
  assert.equal(LINES.en.shareResult(2, 1), 'Two and two. One is left over.');
});

test('for a change the tray holds apples, strawberries or grapes: the same lines with another word', () => {
  assert.deepEqual(THINGS, ['cookie', 'apple', 'strawberry', 'grape']);
  assert.deepEqual(new Set([0, 0.3, 0.6, 0.99].map((r) => thingFor(() => r))), new Set(THINGS), 'every thing comes');
  const keys = Object.keys(LINES.en).sort();
  for (const code of CODES) {
    for (const thing of THINGS) {
      const L = linesFor(code, thing);
      assert.deepEqual(Object.keys(L).sort(), keys, `${code}.${thing}`);
      const text = JSON.stringify(
        Object.values(L).map((v) => (typeof v === 'function' ? [v(1, 0, 1), v(3, 1, 4)] : v)),
      );
      assert.doesNotMatch(text, /undefined/, `${code}.${thing}`);
      if (thing !== 'cookie') assert.doesNotMatch(text, /cookie|Keks|बिस्कुट/i, `${code}.${thing} names no cookie`);
    }
  }
  assert.equal(linesFor('de', 'cookie').total(1), LINES.de.total(1));
  assert.equal(linesFor('de', 'apple').total(1), 'Ein Apfel.');
  assert.equal(linesFor('de', 'apple').howMany('roten'), 'Wie viele Äpfel liegen auf dem roten Teller?');
  assert.equal(linesFor('de', 'strawberry').total(1), 'Eine Erdbeere.');
  assert.equal(linesFor('de', 'strawberry').oneIn, 'Eine kommt dazu.');
  assert.equal(linesFor('de', 'grape').oneOut, 'Ein Vogel hat eine weggenommen.');
  assert.equal(linesFor('de', 'grape').matchResult(1), 'Eine und eine. Gleich viele.');
  assert.equal(linesFor('de', 'grape').shareResult(2, 1), 'Zwei und zwei. Eine bleibt übrig.');
  assert.equal(linesFor('en', 'strawberry').leftResult(3), 'Three strawberries are left.');
  assert.equal(linesFor('en', 'grape').total(1), 'One grape.');
  assert.equal(linesFor('ne', 'apple').total(3), 'तीनवटा स्याउ।');
});

test('every question is a question by its words: it starts with a question word or a verb', () => {
  const first = {
    de: ['Wie', 'Wo', 'Sind', 'Liegen', 'Können', 'Kannst', 'Bekommen'],
    en: ['How', 'Where', 'Which', 'Are', 'Do', 'Can'],
  };
  for (const code of CODES) {
    const L = LINES[code];
    for (const key of ['howMany', 'same', 'more', 'fewer', 'left', 'add', 'take', 'fill', 'hidden', 'share']) {
      for (const line of [typeof L[key] === 'function' ? L[key](L.plate.red) : L[key]].flat()) {
        assert.match(line, /\?$/, `${code}.${key} ends with a question mark`);
        // Nepali asks with a question word inside the sentence, its verb last.
        if (code === 'ne') assert.match(line, /(कति|कुन|कहाँ|के )/, `ne.${key} asks with a question word: ${line}`);
        else
          assert.ok(
            (first[code] ?? first.en).includes(line.split(' ')[0]),
            `${code}.${key} starts with a question word or a verb: ${line}`,
          );
      }
    }
  }
});

test('higher levels bring cookies in other geometric shapes, a few more at each level and without a word', () => {
  const secureIn = (n) => Object.fromEntries(SKILLS.slice(0, n).map((k) => [k, { fits: 2 }]));
  const odd = (state) => shapesFor(state, 6, Math.random).filter((s) => s !== 'round');
  assert.equal(shapeLevel({}), 0);
  assert.deepEqual(odd({}), [], 'at first every cookie is round');
  assert.deepEqual(odd(secureIn(2)), []);
  assert.equal(odd(secureIn(3)).length, 1, 'then one cookie in another shape');
  assert.equal(odd(secureIn(6)).length, 2);
  assert.equal(new Set(odd(secureIn(6))).size, 2);
  const mixed = odd(secureIn(SKILLS.length));
  assert.equal(mixed.length, 4);
  assert.ok(mixed.every((s) => SHAPES.includes(s)));
  assert.equal(new Set(mixed).size, 4, 'all four shapes at the top level');
  assert.equal(shapesFor(secureIn(SKILLS.length), 6).length, 6);
});

test('the shapes need no words: no line names a shape', () => {
  for (const code of CODES) {
    const text = JSON.stringify(Object.values(LINES[code]).map((v) => (typeof v === 'function' ? v(2, 1) : v)));
    assert.doesNotMatch(text, /square|triangle|rectangle|hexagon|Quadrat|Dreieck|Rechteck|Sechseck|eckig|Form|shape/i);
  }
});

test('the first level has no cookie that moves by itself: one more and one less come once the first skills are secure', () => {
  const sec = (list) => Object.fromEntries(list.map((k) => [k, { fits: 2 }]));
  assert.deepEqual(FIRST_LEVEL, ['count', 'same', 'match']);
  assert.ok(!planRun({}, () => 0.9).includes('add'));
  assert.ok(!planRun(sec(['count', 'same']), () => 0.9).includes('take'), 'not while making the same is not secure');
  const next = planRun(sec(FIRST_LEVEL), () => 0.9);
  assert.ok(next.includes('add') && next.includes('take'));
  assert.ok(next.includes('share') && next.includes('left'));
});

test('right answers: checked in the first two runs, then only a short tick', () => {
  assert.equal(RUNS_WITH_CHECK, 2);
  let state = {};
  assert.equal(checksRight(state), true);
  state = finishRun(state);
  assert.equal(checksRight(state), true, 'second run still checks');
  state = finishRun(state);
  assert.equal(checksRight(state), false, 'third run: tick only');
  assert.equal(state.runs, 2);
  const kept = finishRun(record(state, 'count', true));
  assert.equal(kept.count.fits, 1, 'finishing a run keeps the skills');
  assert.deepEqual(
    planRun({ runs: 5 }, () => 0.9),
    planRun({}, () => 0.9),
    'runs is no skill',
  );
});

test('the number of cookies grows with the levels, small, and even and odd runs take turns', () => {
  assert.deepEqual(AMOUNTS, [
    [3, 5],
    [4, 6],
    [6, 8],
  ]);
  assert.equal(MAX_COOKIES, 8);
  const sec = (list, runs = 0) => ({ runs, ...Object.fromEntries(list.map((k) => [k, { fits: 2 }])) });
  const all = (state) => new Set([0, 0.3, 0.6, 0.99].map((r) => cookiesFor(state, () => r)));
  assert.equal(amountLevel({}), 0);
  assert.deepEqual([...all({ runs: 0 })].sort(), [3, 5], 'first run: odd, 3 to 5');
  assert.deepEqual([...all({ runs: 1 })], [4], 'second run: even');
  assert.equal(amountLevel(sec(FIRST_LEVEL)), 1);
  assert.deepEqual([...all(sec(FIRST_LEVEL, 1))].sort(), [4, 6]);
  assert.deepEqual([...all(sec(FIRST_LEVEL, 2))], [5]);
  const most = sec(SKILLS.slice(0, 7).concat(FIRST_LEVEL));
  assert.equal(amountLevel(most), 2);
  assert.deepEqual([...all({ ...most, runs: 3 })].sort(), [6, 8]);
  assert.deepEqual([...all({ ...most, runs: 4 })], [7]);
});

test('tray and plates are grids of five a row: 5x1, 5x2 or 5x4', async () => {
  const { gridRows } = await import('../src/practice/cookie-stage.js');
  assert.deepEqual([3, 5, 6, 8, 10, 11, 20].map(gridRows), [1, 1, 2, 2, 2, 4, 4]);
});

test('fives and tens: bonds to 5 after the first level, bonds to 10 once the fives are secure', () => {
  const sec = (list) => Object.fromEntries(list.map((k) => [k, { fits: 2 }]));
  assert.deepEqual(FIVES, ['fill5', 'hidden5']);
  const level1 = planRun(sec(FIRST_LEVEL), () => 0.9);
  assert.ok(level1.includes('fill5') && level1.includes('hidden5'));
  assert.ok(!level1.includes('fill10') && !level1.includes('hidden10'));
  const tens = planRun(sec([...FIRST_LEVEL, ...FIVES]), () => 0.9);
  assert.ok(tens.includes('fill10') && tens.includes('hidden10'));
  assert.ok(cookiesForRun({ runs: 1 }, ['distribute', 'fill5'], () => 0) >= 5, 'at least five for the fives');
  assert.equal(
    cookiesForRun({}, ['distribute', 'hidden10'], () => 0),
    10,
    'ten for the tens',
  );
  assert.equal(
    cookiesForRun({}, ['distribute', 'count'], () => 0),
    3,
  );
  assert.equal(LINES.de.bond(3, 2, 5), 'Drei und zwei sind fünf.');
  assert.equal(LINES.en.bond(1, 4, 5), 'One and four make five.');
});

test("the child's own pace: counting waits about one and a half times its tapping pace, the buttons pulse after twice its answer time", () => {
  let s = {};
  assert.equal(countWait(s), COUNT_WAIT.fixed, 'fixed wait until enough taps are measured');
  assert.equal(nudgeAfter(s), null, 'no pulsing until enough answers are measured');
  for (let i = 0; i < 4; i++) s = notePace(s, 'tap', 3000);
  assert.equal(countWait(s), COUNT_WAIT.fixed, 'four taps are not enough');
  s = notePace(s, 'tap', 3000);
  assert.equal(countWait(s), 4500);
  for (let i = 0; i < 20; i++) s = notePace(s, 'tap', 600);
  assert.equal(countWait(s), 2500, 'never below 2.5 s');
  for (let i = 0; i < 20; i++) s = notePace(s, 'tap', 60000);
  assert.equal(countWait(s), 6000, 'never above 6 s, and a long break counts only up to the cap');
  for (let i = 0; i < 5; i++) s = notePace(s, 'answer', 3000);
  assert.equal(nudgeAfter(s), 6000);
  for (let i = 0; i < 20; i++) s = notePace(s, 'answer', 1000);
  assert.equal(nudgeAfter(s), 4000, 'not before 4 s');
  assert.deepEqual(Object.keys(s.pace).sort(), ['answer', 'tap']);
  assert.ok(typeof s.pace.tap.ms === 'number' && typeof s.pace.tap.n === 'number', 'only numbers are kept');
  assert.deepEqual(
    planRun(s, () => 0.9),
    planRun({}, () => 0.9),
    'the pace is no skill',
  );
});
