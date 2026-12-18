// The practice stages after the cookie tray and the workbench (docs/stages.md): the bead
// chain, the building corner, the machine, the bus stop, the button box and the toy room. Their tasks are pure, so they are tested here; the
// common rules (levels, the run) once for all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeLevels, LEVELS } from '../src/practice/levels.js';
import * as beads from '../src/beads/plan.js';
import * as blocks from '../src/blocks/plan.js';
import * as machine from '../src/machine/plan.js';
import * as bus from '../src/bus/plan.js';
import * as buttons from '../src/buttons/plan.js';
import * as toyroom from '../src/toyroom/plan.js';
import { LINES as beadLines } from '../src/beads/lines.js';
import { LINES as blockLines } from '../src/blocks/lines.js';
import { LINES as machineLines } from '../src/machine/lines.js';
import { LINES as busLines } from '../src/bus/lines.js';
import { LINES as buttonLines, linesFor as buttonLinesFor } from '../src/buttons/lines.js';
import { LINES as toyLines, linesFor as toyLinesFor } from '../src/toyroom/lines.js';
import { CODES } from '../src/core/languages.js';

const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };
const at = (skill, l, fits = 0) => ({ [skill]: { fits, misses: 0, level: l } });
const secureAll = (skills) => Object.fromEntries(skills.map((s) => [s, { fits: 2, misses: 0, level: LEVELS - 1 }]));
const rnd = () => { let x = 7; return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }; };

test('levels: two fits move a skill up, secure on the top level, two misses move it down; `after` waits', () => {
  const L = makeLevels([{ id: 'a', skill: 'a' }, { id: 'b', skill: 'b', after: ['a'] }], 'test');
  let s = {};
  for (let i = 0; i < 2 * LEVELS; i++) s = L.record(s, 'a', true);
  assert.equal(L.secure(s, 'a'), true);
  s = L.record(L.record(s, 'a', false), 'a', false);
  assert.equal(L.level(s, 'a'), LEVELS - 2);
  assert.deepEqual(L.planRun({}, () => 0.9), ['a'], 'b waits until a is secure');
  assert.deepEqual(L.planRun(secureAll(['a']), () => 0.9), ['b'], 'a secure drops out, b comes');
  assert.throws(() => L.record({}, 'zz', true));
});

test('the stages have their skills, with ids that never change', () => {
  assert.deepEqual(buttons.SKILLS, ['glance', 'fives', 'keep', 'diff', 'guess']);
  assert.deepEqual(toyroom.SKILLS, ['where', 'front', 'side', 'ordinal', 'order']);
  assert.deepEqual(beads.SKILLS, ['sort', 'copy', 'next', 'gap', 'long', 'transfer', 'core']);
  assert.deepEqual(blocks.SKILLS, ['solids', 'mirror', 'chance']);
  assert.deepEqual(machine.SKILLS, ['numeral', 'money']);
  assert.deepEqual(bus.SKILLS, ['path', 'clock']);
  assert.deepEqual(beads.planRun({}, () => 0.9), ['sort', 'copy', 'next'], 'the first run: sort, copy, what comes next');
});

test('beads: the next bead and the missing bead come from the pattern; the choices hold the right one', () => {
  for (let l = 0; l < LEVELS; l++) {
    for (const make of [beads.nextTask, beads.longTask]) {
      const t = make(at(make === beads.nextTask ? 'next' : 'long', l), rnd());
      assert.equal(t.right, t.unit[t.shown.length % t.unit.length]);
      assert.ok(t.choices.includes(t.right));
      assert.ok(t.shown.length >= t.unit.length * 1.5, 'the core shows at least one and a half times');
    }
    const g = beads.gapTask(at('gap', l), rnd());
    assert.ok(g.at > 0 && g.at < g.full.length - 1);
    assert.ok(g.choices.includes(g.right));
  }
  assert.deepEqual(beads.chain(['r', 'b', 'b'], 7), ['r', 'b', 'b', 'r', 'b', 'b', 'r']);
});

test('beads: sorting has every kind; the same pattern in shapes may use any shapes, the part repeats', () => {
  const s = beads.sortTask(at('sort', 1), rnd());
  assert.equal(s.by, 'shape');
  for (const k of s.kinds) assert.ok(s.beads.includes(k));
  assert.deepEqual(beads.patternBreaks(['red', 'blue', 'red', 'blue'], ['square', 'circle', 'square', 'circle']), []);
  assert.deepEqual(beads.patternBreaks(['red', 'blue', 'red', 'blue'], ['circle', 'circle', 'circle', 'circle']), [1, 3]);
  const c = beads.coreTask(at('core', 1), rnd());
  assert.deepEqual(beads.coreBreaks(c.shown, c.cards[c.right]), []);
  for (const [i, card] of c.cards.entries()) if (i !== c.right) assert.ok(beads.coreBreaks(c.shown, card).length > 0, 'a wrong part breaks');
});

test('blocks: the mirror half fits, the moved half does not; on the slope the roller rolls, on the tower the cube stays', () => {
  for (let l = 0; l < LEVELS; l++) {
    const m = blocks.mirrorTask(at('mirror', l), rnd());
    assert.deepEqual(blocks.mirrorBreaks(m.half, m.cards[m.answer]), []);
    for (const [i, c] of m.cards.entries()) if (i !== m.answer) assert.ok(blocks.mirrorBreaks(m.half, c).length > 0);
    const s = blocks.solidsTask(at('solids', l), rnd());
    const right = s.blocks[s.answer];
    assert.equal(blocks.ROLLS[right], s.where === 'slope');
    assert.equal(s.blocks.filter((b) => blocks.ROLLS[b] === (s.where === 'slope')).length, 1, 'exactly one fits');
  }
  // A test random that never paints a cell still ends.
  assert.ok(blocks.mirrorTask(at('mirror', 2), () => 0.9).cards.length === 3);
});

test('blocks: no marble rolls into a shut cup; with two ways to blue, more roll into blue', () => {
  for (let i = 0; i < 20; i++) {
    const r = rnd();
    for (let j = 0; j < i; j++) r();
    const t = blocks.chanceTask(at('chance', i % 2), r);
    assert.ok(!t.marbles.includes(t.shut));
    assert.equal(t.answer, t.asked === t.shut ? 'no' : 'yes');
  }
  const m = blocks.chanceTask(at('chance', 2), rnd());
  const blue = m.marbles.filter((ch) => m.channels[ch] === 1).length;
  assert.ok(blue > m.marbles.length - blue);
});

test('machine: the numeral is on a button; the price can be paid exactly; too little waits, too much comes back', () => {
  for (let l = 0; l < LEVELS; l++) {
    const t = machine.numeralTask(at('numeral', l), rnd());
    assert.ok(t.n >= 1 && t.n <= t.most);
    assert.equal(t.items.length, t.most);
    const m = machine.moneyTask(at('money', l), rnd());
    const coins = [...m.coins].sort((a, b) => b - a);
    let left = m.price;
    for (const c of coins) if (c <= left) left -= c;
    assert.equal(left, 0, `${m.price} can be paid with ${m.coins}`);
  }
  assert.deepEqual(machine.pay(5, 3), { enough: false, back: 0, missing: 2 });
  assert.deepEqual(machine.pay(5, 7), { enough: true, back: 2, missing: 0 });
  assert.deepEqual(machine.coinsFor(8), [5, 2, 1]);
});

test('bus: the bus stays on the road; the clock starts at another hour', () => {
  for (let l = 0; l < LEVELS; l++) {
    for (let i = 0; i < 10; i++) {
      const t = bus.pathTask(at('path', l), seq(i / 10, (9 - i) / 10));
      assert.ok(t.to >= 0 && t.to <= t.last, JSON.stringify(t));
      assert.equal(t.to, t.from + t.dir * t.by);
      const c = bus.clockTask(at('clock', l), seq(i / 10, (9 - i) / 10));
      assert.notEqual(c.start, c.hour);
    }
  }
  assert.equal(bus.handAngle(3), 90);
  assert.equal(bus.handAngle(12), 0);
});

test('buttons: a glance fits a dice picture; the difference has fewer blue; a guess fits the nearest card', () => {
  for (let l = 0; l < LEVELS; l++) {
    for (let i = 0; i < 10; i++) {
      const r = rnd();
      for (let j = 0; j < i; j++) r();
      const g = buttons.glanceTask(at('glance', l), r);
      assert.equal(g.groups.reduce((a, b) => a + b, 0), g.n);
      for (const n of g.groups) assert.ok(buttons.DICE[n], `a dice picture for ${n}`);
      const f = buttons.fivesTask(at('fives', l), r);
      assert.ok(f.n >= 5 && f.n <= 10);
      const k = buttons.keepTask(at('keep', l), r);
      assert.equal(k.answer, k.ask === 'same' ? 'yes' : 'no');
      const d = buttons.diffTask(at('diff', l), r);
      assert.ok(d.blue >= 1 && d.red - d.blue === d.answer && d.answer >= 1);
      const q = buttons.guessTask(at('guess', l), r);
      assert.ok(q.cards.includes(q.answer) && q.n >= 2 && q.n <= 20);
      for (const c of q.cards) assert.ok(Math.abs(c - q.n) >= Math.abs(q.answer - q.n));
    }
  }
  assert.deepEqual(buttons.inFives(7).at(-1), [1, 1]);
});

test('toy room: the place asked for is there; the basket asked for exists; wagons count from the engine; a wrong order stops', () => {
  for (let l = 0; l < LEVELS; l++) {
    for (let i = 0; i < 12; i++) {
      const r = rnd();
      for (let j = 0; j < i; j++) r();
      const w = toyroom.whereTask(at('where', l), r);
      assert.ok(w.answer >= 0 && w.answer < w.places.length);
      const f = toyroom.frontTask(at('front', l), r);
      assert.ok(f.answer >= 0 && f.answer < f.places.length);
      const s = toyroom.sideTask(at('side', l), r);
      assert.ok(s.answer >= 0 && s.answer < s.n);
      if (s.kind === 'of') assert.equal(s.colours.indexOf('red') + (s.side === 'left' ? -1 : 1), s.answer);
      const o = toyroom.ordinalTask(at('ordinal', l), r);
      assert.equal(toyroom.nthAt(o, o.answer), o.nth);
      const t = toyroom.orderTask(at('order', l), r);
      assert.deepEqual([...t.cards].sort(), [...t.steps].sort());
    }
  }
  assert.equal(toyroom.firstWrong('box', ['open', 'ball']), null);
  assert.equal(toyroom.firstWrong('box', ['ball', 'open']), 0);
  assert.equal(toyroom.firstWrong('box3', ['open', 'shut', 'ball']), 1);
});

test('every language has every line; every question is a question or a request by its words', () => {
  // Nepali puts the verb last: a question asks with a question word anywhere in it, a request ends with "।".
  const NE = (line) => (/\?$/.test(line) ? /(कति|कुन|कहाँ|के |^के )/.test(line) : /।$/.test(line));
  const ok = (code, line) => (code === 'ne' ? NE(line) : asks[code].includes(line.split(' ')[0]));
  const asks = { de: ['Wie', 'Welche', 'Welcher', 'Welches', 'Wo', 'In', 'Kann', 'Kommt', 'Wohin', 'Drück', 'Wirf', 'Bezahl', 'Stell', 'Dreh', 'Fädle', 'Mach', 'Leg', 'Sind', 'Liegen', 'Was', 'Bring', 'Lade', 'Und'], en: ['How', 'Which', 'Where', 'Can', 'Press', 'Put', 'Pay', 'Set', 'Turn', 'Thread', 'Make', 'Copy', 'Are', 'Do', 'Does', 'What', 'Move', 'Throw', 'Load', 'And'] };
  const sets = [
    [beadLines, ['sort', 'copy', 'next', 'gap', 'transfer', 'core']],
    [blockLines, ['mirror', 'slope', 'tower', 'more']],
    [machineLines, ['money']],
    [buttonLines, ['glance', 'fives', 'keepSame', 'keepMore', 'diff', 'guess']],
    [toyLines, ['first', 'then']],
  ];
  for (const [LINES, keys] of sets) {
    const all = Object.keys(LINES.en).sort();
    for (const code of CODES) {
      assert.deepEqual(Object.keys(LINES[code]).sort(), all, code);
      for (const key of keys) for (const line of [LINES[code][key]].flat()) assert.ok(ok(code, line), `${code}.${key}: ${line}`);
    }
  }
  for (const code of CODES) {
    for (const line of [blockLines[code].can('x'), machineLines[code].press(3), busLines[code].on(2), busLines[code].back(1), busLines[code].clock(4)]) {
      assert.ok(ok(code, line), `${code}: ${line}`);
    }
    for (const line of [toyLines[code].where('table.under', true), toyLines[code].where('red.behind', false), toyLines[code].side({ kind: 'of', side: 'left' }), toyLines[code].ordinal(3)]) {
      assert.ok(ok(code, line), `${code}: ${line}`);
    }
  }
  assert.equal(toyLines.de.where('red.front', true), 'Leg den Ball vor die Kiste.');
  assert.equal(toyLines.de.whereResult('red.behind', false), 'Der Ball liegt hinter der roten Kiste.');
  assert.equal(toyLines.de.ordinal(3), 'Leg den Ball in den dritten Wagen.');
  assert.equal(buttonLines.de.fivesResult(7), 'Fünf und zwei. Sieben Knöpfe.');
  assert.equal(buttonLines.de.diffResult(1), 'Ein roter Knopf mehr.');
  assert.equal(busLines.de.on(1), 'Wo hält der Bus, wenn er eine Haltestelle weiterfährt?');
  assert.equal(busLines.de.clockResult(1), 'Ein Uhr. Der Bus kommt.');
  assert.equal(beadLines.de.groups(['red', 'blue', 'red', 'blue'], 2), 'Rot, blau. Rot, blau.');
  assert.equal(machineLines.de.pressResult(7), 'Das ist die Sieben.');
});

test('the practice kit reads the finger through stage-point and gives things to drag a wider touch', () => {
  const src = readFileSync(new URL('../src/practice/kit.js', import.meta.url), 'utf8');
  assert.match(src, /toStage\(root, W, H, scale, e\.clientX, e\.clientY\)/);
  assert.match(src, /\[data-pick\]::after\{content:'';position:absolute;inset:-18px\}/);
  for (const id of ['beads', 'blocks', 'machine', 'bus', 'buttons', 'toyroom']) {
    const s = readFileSync(new URL(`../src/${id}/stage.js`, import.meta.url), 'utf8');
    assert.doesNotMatch(s, /getBoundingClientRect/, `${id} reads positions only through the kit`);
  }
});

test('for a change the button box holds marbles or sweets, and the toy room has a teddy or a duck: the same lines with another word', () => {
  assert.deepEqual(buttons.THINGS, ['button', 'marble', 'sweet']);
  assert.deepEqual(toyroom.THINGS, ['ball', 'teddy', 'duck']);
  for (const [plan, make, base, word] of [[buttons, buttonLinesFor, buttonLines, /button|Knopf|Knöpfe|बटन/i], [toyroom, toyLinesFor, toyLines, /ball|"बल /i]]) {
    assert.deepEqual(new Set([0, 0.4, 0.99].map((r) => plan.thingFor(() => r))), new Set(plan.THINGS), 'every thing comes');
    for (const code of CODES) {
      for (const thing of plan.THINGS) {
        const L = make(code, thing);
        assert.deepEqual(Object.keys(L).sort(), Object.keys(base.en).sort(), `${code}.${thing}`);
        const said = [];
        for (const [key, v] of Object.entries(L)) {
          if (key === 'orderResult') continue;
          if (typeof v !== 'function') { said.push(v); continue; }
          if (key === 'where' || key === 'whereResult') said.push(v('table.under', true), v('red.behind', false));
          else if (key === 'side' || key === 'sideResult') for (const kind of ['side', 'far', 'of']) said.push(v({ kind, side: 'left' }));
          else said.push(v(1, 1), v(4, 3));
        }
        const text = JSON.stringify(said);
        assert.doesNotMatch(text, /undefined/, `${code}.${thing}`);
        if (thing !== plan.THINGS[0]) assert.doesNotMatch(text, word, `${code}.${thing} keeps no old word`);
      }
    }
  }
  assert.equal(buttonLinesFor('de', 'marble').diffResult(1), 'Eine rote Murmel mehr.');
  assert.equal(buttonLinesFor('de', 'sweet').diffResult(1), 'Ein rotes Bonbon mehr.');
  assert.equal(buttonLinesFor('de', 'button').diffResult(1), buttonLines.de.diffResult(1));
  assert.equal(buttonLinesFor('en', 'marble').glance, 'How many marbles did you see?');
  assert.equal(toyLinesFor('de', 'duck').where('table.under', true), 'Leg die Ente unter den Tisch.');
  assert.equal(toyLinesFor('de', 'teddy').ordinalResult(2), 'Der Teddy ist im zweiten Wagen.');
  assert.equal(toyLinesFor('en', 'duck').side({ kind: 'side', side: 'right' }), 'Put the duck in the right basket.');
  assert.equal(toyLinesFor('ne', 'duck').ordinal(1), 'हाँस पहिलो डब्बामा राख।');
});
