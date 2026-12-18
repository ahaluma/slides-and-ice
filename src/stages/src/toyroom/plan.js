// The toy room (docs/stages.md): a stage with no story, like the cookie tray, for where things are,
// left and right, the order of things in a row, and what comes first. Pure: no DOM and no storage, so the
// order, the levels and the tasks can be tested.
//
// Where (S1) and in front, behind, between (S2): the child puts the ball where the voice says; the ball lies
// there, and where it does not lie right, it glows and goes to the right place. Left and right (S3): baskets in
// a row. The order in a row (N11): the wagons of a toy train are counted from the engine. First and then (M6):
// the stage does the steps in the order the child chose, and the world shows whether that order works.
import { makeLevels, any, shuffle } from '../practice/levels.js';

// What the child puts down in a visit: the ball, or for a change the teddy or the duck. Where it goes stays the
// same; only the picture and the word change. The jobs of first and then keep their ball.
export const THINGS = ['ball', 'teddy', 'duck'];
export const thingFor = (random = Math.random) => THINGS[Math.min(THINGS.length - 1, Math.floor(random() * THINGS.length))];

// Ids never change once released: the child's progress hangs on them.
export const STEPS = [
  { id: 'where', skill: 'where' },
  { id: 'front', skill: 'front', after: ['where'] },
  { id: 'side', skill: 'side' },
  { id: 'ordinal', skill: 'ordinal' },
  { id: 'order', skill: 'order' },
];
export const { SKILLS, fresh, level, secure, record, planRun } = makeLevels(STEPS, 'toy room');

// Where: places at a table (and a box). Level 0: on or under the table. Level 1: on, under or beside the table.
// Level 2: a table and a box: on or under the table, on or beside the box.
const WHERE = [
  [['table', 'on'], ['table', 'under']],
  [['table', 'on'], ['table', 'under'], ['table', 'beside']],
  [['table', 'on'], ['table', 'under'], ['table', 'beside'], ['box', 'on'], ['box', 'beside']],
];
export function whereTask(state, random = Math.random) {
  const places = WHERE[level(state, 'where')];
  return { places, answer: Math.floor(random() * places.length), furniture: [...new Set(places.map((p) => p[0]))] };
}

// In front, behind, between: boxes. Level 0: one box, in front or behind. Level 1: two boxes, in front of or
// behind the red box, or between. Level 2: in front of or behind either box, or between.
const FRONT = [
  [['red', 'front'], ['red', 'behind']],
  [['red', 'front'], ['red', 'behind'], ['both', 'between']],
  [['red', 'front'], ['red', 'behind'], ['blue', 'front'], ['blue', 'behind'], ['both', 'between']],
];
export function frontTask(state, random = Math.random) {
  const l = level(state, 'front');
  const places = FRONT[l];
  return { places, boxes: l === 0 ? ['red'] : ['red', 'blue'], answer: Math.floor(random() * places.length) };
}

// Left and right: baskets in a row, the child's own left and right. Level 0: two baskets, the left or the
// right one. Level 1: three baskets, the one at the far left or the far right. Level 2: four baskets, the one
// left or right of the red basket.
export const BASKET_COLOURS = ['yellow', 'green', 'red', 'purple'];
export function sideTask(state, random = Math.random) {
  const l = level(state, 'side');
  const side = random() < 0.5 ? 'left' : 'right';
  if (l === 0) return { n: 2, kind: 'side', side, colours: ['yellow', 'green'], answer: side === 'left' ? 0 : 1 };
  if (l === 1) return { n: 3, kind: 'far', side, colours: ['yellow', 'red', 'green'], answer: side === 'left' ? 0 : 2 };
  const colours = shuffle(BASKET_COLOURS, random);
  // The red basket is never at the end the question points past.
  let red = colours.indexOf('red');
  const ok = side === 'left' ? red > 0 : red < 3;
  if (!ok) { const j = side === 'left' ? 1 + Math.floor(random() * 3) : Math.floor(random() * 3); [colours[red], colours[j]] = [colours[j], colours[red]]; red = j; }
  return { n: 4, kind: 'of', side, colours, answer: side === 'left' ? red - 1 : red + 1 };
}

// The order in a row: wagons counted from the engine. Level 0: three wagons, the engine on the left. Level 1:
// five wagons, the engine on the left. Level 2: five wagons, the engine on the right.
const ORDINAL = [{ n: 3, engine: 'left' }, { n: 5, engine: 'left' }, { n: 5, engine: 'right' }];
export function ordinalTask(state, random = Math.random) {
  const o = ORDINAL[level(state, 'ordinal')];
  const nth = 1 + Math.floor(random() * o.n);
  // The wagon's place on the screen, from the left (0) to the right.
  const at = o.engine === 'left' ? nth - 1 : o.n - nth;
  return { n: o.n, engine: o.engine, nth, answer: at };
}
// The wagon at a place on the screen, counted from the engine.
export const nthAt = (task, at) => (task.engine === 'left' ? at + 1 : task.n - at);

// First and then: the steps of a little job, in the right order. Level 0: the box (lid open, ball in). Level
// 1: the tower (big block, small block) or the cup (cup down, juice in). Level 2: the box with three steps (lid
// open, ball in, lid shut).
export const JOBS = { box: ['open', 'ball'], tower: ['big', 'small'], cup: ['cup', 'pour'], box3: ['open', 'ball', 'shut'] };
export function orderTask(state, random = Math.random) {
  const l = level(state, 'order');
  const job = l === 0 ? 'box' : l === 1 ? any(['tower', 'cup'], random) : 'box3';
  return { job, steps: JOBS[job], cards: shuffle(JOBS[job], random) };
}
// Whether an order works, and the first step that does not.
export function firstWrong(job, order) {
  const right = JOBS[job];
  const i = order.findIndex((s, j) => s !== right[j]);
  return i < 0 ? null : i;
}
