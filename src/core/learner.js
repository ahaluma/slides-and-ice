import { HELP } from './help.js';
import { recordTraps } from './traps.js';
import { noteAsked } from './asked.js';

/**
 * What the game knows about one child: a level per skill, and how the last tasks went.
 *
 * Three rules move a child, all counted per skill:
 *
 * - **Moving up.** A level is learned when three of the last four tasks at that level were
 *   clean (solved at the first try, with no more help than Piko's hand showing *where*) and
 *   those clean tasks fall on at least two different days. What still works the next day is
 *   really learned. A pause that brought the hand is thinking time, not a mistake: the hand
 *   never shows which piece or how many (help.js, HINT).
 * - **Not by luck.** A task with few choices (two jars, three doors) can come out clean by
 *   guessing. Each task knows that chance (`guess`, from its task type). The clean tasks that
 *   move a level up must together be unlikely to come from guessing alone: at most LUCK
 *   (1 in 16). So with two choices it takes four clean tasks of four, with three choices three.
 *   That alone looks only at the last four tasks, and a child who guesses long enough gets four
 *   lucky ones in a row some day. So the last GUESS.look tasks of the level that could be guessed
 *   (`tries`) must also show clearly more clean ones than guessing alone would give: GUESS.clear
 *   standard deviations more. A child who knows it is not slowed: four clean of four, or three
 *   of three with three choices, are already that clear.
 * - **A new automat is learned first.** The first NEW_KIND tasks a child plays on an obstacle
 *   kind (`learning`) teach how it is played. A clean one counts as always; one that went wrong
 *   counts for nothing: not against the level, not for smaller numbers, not for the round size.
 * - **Coming back.** A learned level returns after 2, then 5, then 10 days (`review`). When it
 *   no longer works, the count starts again from the shortest gap.
 * - **Struggling.** After two tasks that ended with the emergency solution or on the detour,
 *   or three in a row that were solved only with trouble (Piko's try, or two mistakes or more),
 *   the same skill comes with smaller numbers (`eased`). Only after four such tasks the level
 *   goes down. A task above the child's level (a stretch) never costs anything. A task with
 *   smaller numbers that came out clean says nothing about the level: it does not move the
 *   child up, and it does not push a clean task out of the last four either.
 *
 * Learner: { version, missionsCompleted, skills, history, stamina, kinds, asked }
 *   kinds: how many tasks the child has played on each obstacle kind ({ door: 3, ... })
 *   asked: the keys of the questions asked lately, by task type (core/asked.js)
 * Skill state: { level, attempts, successes, cleanTasks, recent, fails, eased, review, done, traps }
 *   traps:  the named wrong answers of this skill and how far each is (core/traps.js)
 *   done:   the top level is learned as well: the skill only comes back (skills.js, focusSkills)
 *   cleanTasks: all clean tasks of the skill, at any level (not eased); opens the next branch (skills.js)
 *   recent: the last tasks at the current level, [{ clean, day, guess }], at most MASTERY.window
 *   tries:  the last tasks at the current level that could be guessed, [{ clean, guess }], at most GUESS.look
 *   fails:  failed tasks at the level since the last clean one
 *   struggles: tasks at the level with trouble (failed, Piko's try, two mistakes) since the last clean one
 *   review: null or { level, step, due } - the learned level, which gap is next, the day it is due
 * Days are whole local days (see `dayNumber`).
 */
export const LEARNER_VERSION = 5;
export const MASTERY = { window: 4, clean: 3, days: 2 };
export const REVIEW_DAYS = [2, 5, 10];
export const EASE_AFTER = 2;
export const DROP_AFTER = 4;
/** Tasks in a row at the level with trouble (failed, Piko's try, or two mistakes) before smaller numbers come. */
export const EASE_AFTER_STRUGGLES = 3;
/** The most that guessing alone may explain of the clean tasks that move a level up. */
export const LUCK = 1 / 16;
/**
 * Guessing over many tasks: of the last `look` tasks of the level that could be guessed, the
 * clean ones must lie `clear` standard deviations above what guessing alone would give.
 */
export const GUESS = { look: 12, clear: 2 };
/** How many tasks on an obstacle kind are for learning how it is played. */
export const NEW_KIND = 2;
/** The highest help a clean task may have had: Piko's hand showing where, never the math. */
export const CLEAN_HELP = HELP.HINT;

/** Solved at the first try, with at most the hand showing where. */
export const isClean = (r) => Boolean(r.solved) && (r.maxHelp ?? 0) <= CLEAN_HELP && (r.mistakes ?? 0) === 0;
const HISTORY_MAX = 300;

/** A whole number per local day, so days can be compared and added. */
export function dayNumber(date = new Date()) {
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

const newSkill = () => ({
  level: 1,
  attempts: 0,
  successes: 0,
  cleanTasks: 0,
  recent: [],
  tries: [],
  fails: 0,
  struggles: 0,
  eased: false,
  review: null,
  done: false,
  traps: {},
});

export function createLearner(skills) {
  const learner = {
    version: LEARNER_VERSION,
    missionsCompleted: 0,
    skills: {},
    history: [],
    stamina: { size: 2, round: null, log: [] },
    kinds: {},
    asked: {},
  };
  for (const id of Object.keys(skills)) learner.skills[id] = newSkill();
  return learner;
}

/** Brings a stored learner up to date: new skills, and the fields older versions did not have. */
export function migrateLearner(learner, skills) {
  // A damaged learner (a copy changed by hand, a half-written value) must not stop the game:
  // what cannot be read starts anew, the rest stays.
  if (!isRecord(learner)) return createLearner(skills);
  if (!Array.isArray(learner.history)) learner.history = [];
  learner.history = learner.history.filter(isRecord);
  if (!isRecord(learner.skills)) learner.skills = {};
  if (learner.kinds != null && !isRecord(learner.kinds)) learner.kinds = null;
  if (learner.stamina != null && !isRecord(learner.stamina)) learner.stamina = null;
  // The questions asked lately (core/asked.js): a list of short keys per group, nothing else.
  if (!isRecord(learner.asked)) learner.asked = {};
  for (const [g, keys] of Object.entries(learner.asked))
    if (!Array.isArray(keys)) delete learner.asked[g];
    else learner.asked[g] = keys.filter((k) => typeof k === 'string');
  if (!Number.isFinite(learner.missionsCompleted)) learner.missionsCompleted = null;
  for (const id of Object.keys(skills)) {
    const old = isRecord(learner.skills[id]) ? learner.skills[id] : {};
    const st = { ...newSkill(), ...old };
    if (!Array.isArray(st.recent)) st.recent = [];
    // Learners from before the guessable tasks were kept: those still among the last tasks.
    if (!Array.isArray(old.tries))
      st.tries = st.recent.filter((r) => r?.guess > 0).map((r) => ({ clean: Boolean(r.clean), guess: r.guess }));
    if (!isRecord(st.traps)) st.traps = {};
    if (st.review != null && !isRecord(st.review)) st.review = null;
    // Learners from before the count was kept: the clean tasks still in the history.
    if (old.cleanTasks == null)
      st.cleanTasks = learner.history.filter((r) => r.skill === id && isClean(r) && !r.eased).length;
    learner.skills[id] = st;
  }
  learner.missionsCompleted ??= 0;
  // Learners from before version 4 did not count tasks per obstacle kind: the history that has it.
  learner.kinds ??= countKinds(learner.history);
  // Learners from before rounds were sized in play (stamina.js): about the size they had reached.
  learner.stamina ??= {
    size: learner.missionsCompleted >= 7 ? 4 : learner.missionsCompleted >= 4 ? 3 : 2,
    round: null,
  };
  learner.version = LEARNER_VERSION;
  return learner;
}

const isRecord = (v) => v != null && typeof v === 'object' && !Array.isArray(v);

export function levelOf(learner, skill) {
  return learner.skills[skill]?.level ?? 1;
}

/** Whether the next task of this skill comes with smaller numbers. */
export function isEased(learner, skill) {
  return Boolean(learner.skills[skill]?.eased);
}

/** The learned levels that are due again today: [{ skill, level }]. */
export function dueReviews(learner, day = dayNumber()) {
  return Object.entries(learner.skills)
    .filter(([, st]) => st.review && st.review.due <= day)
    .map(([skill, st]) => ({ skill, level: st.review.level }));
}

/**
 * Records one finished task and applies the three rules.
 *
 * result: { skill, taskType, difficulty, solved, mistakes, maxHelp, role, eased, review, route, seconds }
 *   solved:   false when the child took another way
 *   maxHelp:  the highest help level reached (see help.js)
 *   eased:    the task came with smaller numbers; it does not count towards moving up
 *   review:   the task brought back a learned level (see generator.js)
 *   route:    only on the first task tried at a choice: 'short' or 'detour'
 *   seconds:  how long the task took, from the close-up to the end (stamina.js)
 *   obstacle: the obstacle kind it was played on (door, jars, ...): its first tasks are `learning`
 *   guess:    the chance that guessing alone solves it clean (0 when guessing cannot)
 *   count:    false for a result that counts besides another one (the magic machine) and is
 *             not a play of its own on the obstacle kind
 *   traps:    the named wrong answers, [{ id, fast }] (core/traps.js); `open`: the traps the task
 *             made possible; `control`: the traps it is the control for (the same task without
 *             the trap, core/traps.js); `trap`: the trap the task was made for
 *   ms:       milliseconds from when the child could answer to the first answer
 *   fastWrong, early: wrong answers faster than FAST_MS, taps while the question still played
 */
export function recordTask(learner, skills, result, now = new Date()) {
  const st = learner.skills[result.skill];
  if (!st) return learner;
  const day = dayNumber(now);
  const maxLevel = skills[result.skill]?.maxLevel ?? 3;
  const difficulty = result.difficulty ?? st.level;
  const mistakes = result.mistakes ?? 0;
  const maxHelp = result.maxHelp ?? 0;
  const solved = Boolean(result.solved);
  const clean = isClean({ solved, maxHelp, mistakes });
  const failed = !solved || maxHelp >= HELP.SOLVE;
  const guess = result.guess ?? 0;
  // The first tasks on an obstacle kind teach how it is played: a slip there is not the math.
  learner.kinds ??= {};
  const kind = result.obstacle ?? null;
  // The question gate's questions (saved with the obstacle 'station') are no automat: their sheets
  // are learned in their own way (a new view starts a level lower, sheets/session.js), so they are
  // never `learning`.
  const learning = Boolean(kind) && kind !== 'station' && (learner.kinds[kind] ?? 0) < NEW_KIND;
  if (kind && result.count !== false) learner.kinds[kind] = (learner.kinds[kind] ?? 0) + 1;
  const ignored = learning && !clean;

  st.attempts += 1;
  if (solved) st.successes += 1;
  if (clean && !result.eased) st.cleanTasks += 1;

  // A task at or below a learned level is that level coming back; any other task at the
  // child's level or above counts towards moving up.
  const isReview = Boolean(st.review) && difficulty <= st.review.level;
  if (isReview && !ignored) review(st, { clean, lost: failed || maxHelp >= HELP.TRY, day });
  if (difficulty >= st.level && !ignored) {
    // A clean task with smaller numbers says nothing about the level: it is left out.
    if (!isReview && !(clean && result.eased)) {
      st.recent = [...st.recent, { clean, day, guess }].slice(-MASTERY.window);
      if (guess > 0) st.tries = [...(st.tries ?? []), { clean, guess }].slice(-GUESS.look);
    }
    if (clean) {
      st.fails = 0;
      st.struggles = 0;
      st.eased = false;
    } else if (difficulty === st.level) {
      // Solved, but only with Piko's try or two mistakes or more: a struggle. Several in a row
      // bring smaller numbers too, though only failed tasks take a level away.
      if (failed || maxHelp >= HELP.TRY || mistakes >= 2) st.struggles = (st.struggles ?? 0) + 1;
      if (st.struggles >= EASE_AFTER_STRUGGLES) st.eased = true;
      if (failed) {
        st.fails += 1;
        if (st.fails >= EASE_AFTER) st.eased = true;
        if (st.fails >= DROP_AFTER) drop(st);
      }
    }
    if (!isReview && hasLearned(st.recent, st.tries)) learned(st, maxLevel, day);
  }

  // The named wrong answers: which trap the child falls into, and which it no longer does.
  if (result.count !== false)
    recordTraps(st, {
      traps: result.traps ?? [],
      open: result.open ?? [],
      control: result.control ?? [],
      clean,
      learning,
      day,
    });

  // The question was asked: the next rounds make another one (core/asked.js).
  if (result.key && result.taskType) noteAsked(learner, result.taskType, result.key);

  // The round that last brought a learned level back: the next round without a detour skips it.
  if (result.review) learner.reviewRound = learner.missionsCompleted;
  learner.history.push({
    skill: result.skill,
    taskType: result.taskType,
    difficulty,
    solved,
    mistakes,
    maxHelp,
    role: result.role ?? null,
    eased: Boolean(result.eased),
    review: Boolean(result.review),
    ...(result.route ? { route: result.route } : {}),
    ...(result.seconds != null ? { seconds: result.seconds } : {}),
    ...(kind ? { obstacle: kind } : {}),
    ...(guess ? { guess } : {}),
    ...(learning ? { learning: true } : {}),
    ...extras(result),
    at: now.getTime(),
    day,
  });
  if (learner.history.length > HISTORY_MAX) learner.history.splice(0, learner.history.length - HISTORY_MAX);
  return learner;
}

/** What a history entry keeps of how the child answered (only what is there). */
function extras(r) {
  const out = {};
  if (r.traps?.length) out.traps = r.traps.map((t) => (t.fast ? { id: t.id, fast: true } : { id: t.id }));
  if (r.open?.length) out.open = r.open.slice();
  if (r.trap) out.trap = r.trap;
  if (r.ms != null) out.ms = r.ms;
  if (r.fastWrong) out.fastWrong = r.fastWrong;
  if (r.early) out.early = r.early;
  return out;
}

/**
 * Three of the last four clean, on at least two days, and not explained by guessing: neither
 * these clean tasks alone (`LUCK`), nor, where each of them could be guessed, the last tasks of
 * the level that could be guessed (`tries`, see `beatsGuessing`).
 */
export function hasLearned(recent, tries = recent.filter((r) => r.guess > 0)) {
  const clean = recent.filter((r) => r.clean);
  if (clean.length < MASTERY.clean || new Set(clean.map((r) => r.day)).size < MASTERY.days) return false;
  const chance = luck(clean);
  if (chance === 0) return true; // one of them cannot be guessed: that settles it
  return chance <= LUCK && beatsGuessing(tries);
}

/**
 * Are clearly more of these guessable tasks clean than guessing alone would give? "Clearly" is
 * GUESS.clear standard deviations above the number guessing gives on average.
 */
export function beatsGuessing(tries) {
  const got = tries.filter((r) => r.clean).length;
  const mean = tries.reduce((sum, r) => sum + r.guess, 0);
  const spread = Math.sqrt(tries.reduce((sum, r) => sum + r.guess * (1 - r.guess), 0));
  return got - mean >= GUESS.clear * spread - 1e-9;
}

/** The chance that guessing alone made all these tasks clean (0 as soon as one cannot be guessed). */
export function luck(clean) {
  return clean.reduce((p, r) => p * (r.guess ?? 0), 1);
}

/** Tasks per obstacle kind, from a history. */
function countKinds(history) {
  const kinds = {};
  for (const r of history) if (r.obstacle && r.skill !== 'transform') kinds[r.obstacle] = (kinds[r.obstacle] ?? 0) + 1;
  return kinds;
}

function learned(st, maxLevel, day) {
  st.review = { level: st.level, step: 0, due: day + REVIEW_DAYS[0] };
  if (st.level < maxLevel) st.level += 1;
  else st.done = true; // the top level is learned too
  st.recent = [];
  st.tries = [];
  st.fails = 0;
  st.struggles = 0;
  st.eased = false;
}

function drop(st) {
  st.fails = 0;
  st.struggles = 0;
  if (st.level === 1) return; // nothing below: the numbers stay small
  st.level -= 1;
  st.done = false;
  st.recent = [];
  st.tries = [];
  st.eased = false;
  if (st.review && st.review.level >= st.level) st.review = null;
}

/** A learned level came back. Too early does not count; it only tells when it no longer works. */
function review(st, { clean, lost, day }) {
  if (lost) {
    st.review = { ...st.review, step: 0, due: day + 1 };
    return;
  }
  if (!clean || day < st.review.due) return;
  const step = st.review.step + 1;
  st.review = step < REVIEW_DAYS.length ? { ...st.review, step, due: day + REVIEW_DAYS[step] } : null;
}

export function completeMission(learner) {
  learner.missionsCompleted += 1;
  return learner;
}
