// The bus stop (docs/stages.md): a stage with no story, like the cookie tray, for the number path and the
// clock. Pure: no DOM and no storage, so the order, the levels and the tasks can be tested.
//
// The number path (N10) and counting on (N18): the bus drives a number of stops along a road of numbered
// stops; where does it stop? While it drives, the stops are counted on from the one where it started.
// The bus drives and shows it. The clock (G11): a convention; the bus comes at its time, and the clock shows
// whether the friends are there at the right time.
import { makeLevels, any } from '../practice/levels.js';

// Ids never change once released: the child's progress hangs on them.
export const STEPS = [
  { id: 'path', skill: 'path' },
  { id: 'clock', skill: 'clock' },
];
export const { SKILLS, fresh, level, secure, record, planRun } = makeLevels(STEPS, 'bus stop');

// The number path. Level 0: stops 0 to 5, from 0 or 1, one to three stops on. Level 1: stops 0 to 10, from 1
// to 5, two to four on. Level 2: stops 0 to 10, back: from 4 to 9, two or three back.
const PATH = [
  { last: 5, from: [0, 1], by: [1, 2, 3], dir: 1 },
  { last: 10, from: [1, 2, 3, 4, 5], by: [2, 3, 4], dir: 1 },
  { last: 10, from: [4, 5, 6, 7, 8, 9], by: [2, 3], dir: -1 },
];
export function pathTask(state, random = Math.random) {
  const p = PATH[level(state, 'path')];
  const from = any(p.from, random),
    by = any(p.by, random);
  return { last: p.last, from, by, dir: p.dir, to: from + p.dir * by };
}

// The clock: full hours only. Level 0: 1 to 6 o'clock, every numeral on the face. Level 1: 1 to 12 o'clock.
// Level 2: 1 to 12 o'clock, only 12, 3, 6 and 9 written on the face, strokes for the others.
const CLOCK = [
  { hours: [1, 2, 3, 4, 5, 6], all: true },
  { hours: Array.from({ length: 12 }, (_, i) => i + 1), all: true },
  { hours: [1, 2, 4, 5, 7, 8, 10, 11, 3, 6, 9, 12], all: false },
];
export function clockTask(state, random = Math.random) {
  const c = CLOCK[level(state, 'clock')];
  // The clock starts at another hour, so the hand must move.
  const hour = any(c.hours, random);
  const start = any(
    [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((h) => h !== hour),
    random,
  );
  return { hour, start, all: c.all };
}
// The angle of the hour hand for a full hour, 0 at twelve.
export const handAngle = (hour) => (hour % 12) * 30;
