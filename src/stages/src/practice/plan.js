// The cookie tray (docs/stages.md): a stage with no story, but a living one. Pure: no DOM and no
// storage, so the order, the skipping and the progress can be tested.
//
// The steps come in the order of the learning trajectories (Clements and Sarama): count first, then compare,
// then make a set the same and find what is left, then one more and one less, and last a fair share.
// Every step asks one skill; "compare" asks either more or fewer, and each counts only for itself.
// The first level has no cookie that moves by itself: no cookie rolling under the cover (add), no bird taking one
// (take). Those come once counting, the same or not, and making the same are secure.
export const FIRST_LEVEL = ['count', 'same', 'match'];
// Bonds to 10 come once the bonds to 5 are secure.
export const FIVES = ['fill5', 'hidden5'];

export const STEPS = [
  { id: 'distribute', skills: [] },
  { id: 'count', skills: ['count'] },
  { id: 'same', skills: ['same'] },
  { id: 'compare', skills: ['more', 'fewer'] },
  { id: 'match', skills: ['match'] },
  { id: 'left', skills: ['left'] },
  { id: 'add', skills: ['add'], after: FIRST_LEVEL },
  { id: 'take', skills: ['take'], after: FIRST_LEVEL },
  // Fives and tens (number bonds): what is missing to 5, what is hidden under the cover; then the same to 10.
  { id: 'fill5', skills: ['fill5'], after: FIRST_LEVEL },
  { id: 'hidden5', skills: ['hidden5'], after: FIRST_LEVEL },
  { id: 'fill10', skills: ['fill10'], after: FIVES },
  { id: 'hidden10', skills: ['hidden10'], after: FIVES },
  { id: 'share', skills: ['share'] },
];

// Ids never change once released: the child's progress hangs on them.
export const SKILLS = STEPS.flatMap((s) => s.skills);

// A run ends after this many answers that did not fit, counted over the whole run.
export const MAX_MISSES = 2;

// A skill is secure after this many fitting answers in a row.
export const SECURE_AFTER = 2;

// How often a step whose skills are all secure still comes, as a short repetition.
export const REPEAT_SECURE = 0.25;

export const fresh = () => ({});

export const secure = (state, skill) => (state?.[skill]?.fits ?? 0) >= SECURE_AFTER;

// The state after one answer. fits: whether it fitted; null keeps the state (doing nothing is no mistake).
export function record(state, skill, fits) {
  if (!SKILLS.includes(skill)) throw new Error(`No such skill at the cookie tray: ${skill}`);
  if (fits === null || fits === undefined) return state;
  const fitsNow = fits ? (state?.[skill]?.fits ?? 0) + 1 : 0;
  return { ...state, [skill]: { fits: fitsNow } };
}

// The steps of one run. Sharing out the cookies always opens the run; a step that needs skills of an earlier
// level (after) waits until they are secure; a step whose skills are all secure mostly drops out and comes
// back now and then (random() < REPEAT_SECURE).
export const unlocked = (state, step) => (step.after ?? []).every((k) => secure(state, k));
export function planRun(state, random = Math.random) {
  return STEPS.filter(
    (s) =>
      unlocked(state, s) && (!s.skills.length || !s.skills.every((k) => secure(state, k)) || random() < REPEAT_SECURE),
  ).map((s) => s.id);
}

// Whether the run goes on after this many answers that did not fit.
export const goesOn = (misses) => misses < MAX_MISSES;

// Pairs on the two plates, as the stage lays them out: a red cookie and a blue cookie in the same column.
export function pairs(red, blue) {
  const paired = Math.min(red, blue);
  return { paired, extra: Math.abs(red - blue), more: red > blue ? 'red' : blue > red ? 'blue' : null };
}

// A fair share of n cookies on two plates: how many each plate gets and how many are left over.
export const fairShare = (n) => ({ each: Math.floor(n / 2), over: n % 2 });

// Other shapes, in the higher levels (docs/stages.md): the more skills are secure, the more cookies come in
// another geometric shape. Nothing announces it; the child just gets used to a square or a triangular cookie
// still being a cookie, counted with the others. Round (a circle) is the shape every cookie has at first.
export const SHAPES = ['square', 'triangle', 'rectangle', 'hexagon'];
// By the number of secure skills: [from, how many cookies of n are not round, how many other shapes].
export const SHAPE_LEVELS = [
  [0, () => 0, 0],
  [3, () => 1, 1],
  [6, () => 2, 2],
  [9, (n) => n - 2, 4],
];
export function shapeLevel(state) {
  const n = SKILLS.filter((k) => secure(state, k)).length;
  return SHAPE_LEVELS.reduce((level, [from], i) => (n >= from ? i : level), 0);
}

// The shape of each of n cookies for one run: 'round' or one of SHAPES, in mixed places.
export function shapesFor(state, n, random = Math.random) {
  const [, odd, kinds] = SHAPE_LEVELS[shapeLevel(state)];
  const shuffle = (list) =>
    list
      .map((x) => [random(), x])
      .sort((a, b) => a[0] - b[0])
      .map(([, x]) => x);
  const pool = shuffle(SHAPES).slice(0, kinds);
  const places = shuffle([...Array(n).keys()]).slice(0, Math.min(odd(n), n));
  const out = Array(n).fill('round');
  places.forEach((p, i) => {
    out[p] = pool[i % pool.length];
  });
  return out;
}

// What lies on the tray in a run: cookies, or for a change apples, strawberries or grapes. The math stays the same;
// only the picture and the word change. One kind for the whole run, picked anew each run. Only cookies come in
// other shapes (shapesFor); fruit keeps its own shape.
export const THINGS = ['cookie', 'apple', 'strawberry', 'grape'];
export const thingFor = (random = Math.random) =>
  THINGS[Math.min(THINGS.length - 1, Math.floor(random() * THINGS.length))];

// Right answers. In the first runs a right answer is checked on the stage as before (counted, paired) and the
// result is said; once the skill is secure only a green tick and the result. From the third run on a right
// answer gets only a short green tick: no counting, no pairing, no result. An answer that does not fit is
// always played out and compared. runs counts the finished runs.
export const RUNS_WITH_CHECK = 2;
export const runsDone = (state) => state?.runs ?? 0;
export const checksRight = (state) => runsDone(state) < RUNS_WITH_CHECK;
export const finishRun = (state) => ({ ...state, runs: runsDone(state) + 1 });

// How many cookies a run has. Small numbers, growing with the levels, and never the same amount every time:
// even and odd runs take turns, so sharing out leaves one over in one run and comes out even in the next.
export const AMOUNTS = [
  [3, 5],
  [4, 6],
  [6, 8],
];
export const MAX_COOKIES = AMOUNTS.at(-1)[1];
export function amountLevel(state) {
  if (!FIRST_LEVEL.every((k) => secure(state, k))) return 0;
  return SKILLS.filter((k) => secure(state, k)).length >= 7 ? 2 : 1;
}
export function cookiesFor(state, random = Math.random) {
  const [lo, hi] = AMOUNTS[amountLevel(state)];
  const odd = runsDone(state) % 2 === 0;
  const options = [];
  for (let n = lo; n <= hi; n++) if ((n % 2 === 1) === odd) options.push(n);
  return options[Math.floor(random() * options.length)];
}

// The number of cookies for a run with these steps: a run with bonds to 5 has at least 5 cookies, a run with
// bonds to 10 has exactly 10 (two full rows of five).
export function cookiesForRun(state, steps, random = Math.random) {
  const n = cookiesFor(state, random);
  if (steps.some((s) => s.endsWith('10'))) return 10;
  if (steps.some((s) => s.endsWith('5'))) return Math.max(5, n);
  return n;
}

// The child's own pace (docs/stages.md). The stage measures how long a child takes between two taps while
// counting, and how long until it answers a question. Per child it keeps only a running mean of about the
// last ten of each (and how many there were), on the device. Until five are measured the fixed values hold.
export const PACE = { samples: 10, enough: 5, cap: { tap: 8000, answer: 20000 } };
export const COUNT_WAIT = { fixed: 2500, min: 2500, max: 6000, factor: 1.5 };
export const NUDGE = { factor: 2, min: 4000 };
export function notePace(state, kind, ms) {
  const was = state?.pace?.[kind] ?? { ms: 0, n: 0 },
    x = Math.min(Math.max(0, ms), PACE.cap[kind]);
  const n = was.n + 1,
    mean = was.ms + (x - was.ms) / Math.min(n, PACE.samples);
  return { ...state, pace: { ...state?.pace, [kind]: { ms: Math.round(mean), n } } };
}
const known = (state, kind) => (state?.pace?.[kind]?.n ?? 0) >= PACE.enough;
// How long the stage waits for the next tap before it counts on by itself.
export function countWait(state) {
  if (!known(state, 'tap')) return COUNT_WAIT.fixed;
  return Math.round(Math.min(COUNT_WAIT.max, Math.max(COUNT_WAIT.min, state.pace.tap.ms * COUNT_WAIT.factor)));
}
// After how long the answer buttons start to pulse softly; null: not yet (too few answers measured).
export function nudgeAfter(state) {
  if (!known(state, 'answer')) return null;
  return Math.round(Math.max(NUDGE.min, state.pace.answer.ms * NUDGE.factor));
}

// One visit never asks the same question twice. A question is the
// same when its task is the same, timing aside (`ms`). The key of a task:
export const taskKey = (step, task) => `${step}:${JSON.stringify(task, (k, v) => (k === 'ms' ? undefined : v))}`;

// The levels tried, in this order, when the step's own level has no new question left: a level lower first
// (easier), then a level higher.
const NEAR = [0, -1, 1, -2, 2];

// A task of `step` that this visit has not asked yet; `seen` holds the keys of the visit and gets the new one.
// make(state) makes a task from the progress; the step's level is taken from state[step].level (0 to 2). When the
// step's level has nothing new left after a few tries, the nearest level that has one is used. Only when no
// level has a new one (no plan of the game gets there) is a task asked again.
export function freshTask(seen, step, state, make, { tries = 60, levels = 3 } = {}) {
  const at = state?.[step]?.level ?? 0;
  for (const d of NEAR) {
    const level = at + d;
    if (level < 0 || level >= levels) continue;
    const st = { ...state, [step]: { fits: 0, misses: 0, ...state?.[step], level } };
    for (let i = 0; i < tries; i++) {
      const task = make(st);
      const key = taskKey(step, task);
      if (!seen.has(key)) {
        seen.add(key);
        return task;
      }
    }
  }
  return make(state);
}
