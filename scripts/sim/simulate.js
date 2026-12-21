/**
 * The simulation (docs/technical.md, "Simulation"): simulated children play many rounds with the
 * game's own generator, learner model and round sizes, and a report says how the game behaves over
 * weeks: how often a question comes again, how varied the automats are, how fast levels and round
 * size grow, and where a child gets stuck. It checks the tuning constants (docs/technical.md,
 * "Tuning constants") with numbers instead of guesses.
 *
 * A simulated child has an ability per skill: `start`, growing by `learn` with every task of that
 * skill. A task of difficulty d is clean with the chance logistic(SLOPE * (ability - d + EASE)):
 * smaller numbers (`eased`) count as a little easier. A task that is not clean is solved with a
 * mistake or a hint most of the time, else with the emergency solution. A stretch the child fails
 * is left, and the detour is taken. A `tired` child gets worse and slower after `tiredAfter` tasks
 * in a round. Days pass: `perDay` rounds a day.
 *
 * Pure: no DOM; randomness only from the seed. Runs in Node through Vite (scripts/simulate.mjs).
 */
import { generateMission } from '../../src/core/generator.js';
import { createLearner, recordTask, completeMission, dayNumber } from '../../src/core/learner.js';
import { beginRound, endRound, playing, hadTrouble } from '../../src/core/stamina.js';
import { openSkills } from '../../src/core/skills.js';
import { createRng } from '../../src/core/random.js';
import { HELP } from '../../src/core/help.js';

/** Kinds of children. `tiredAfter`: tasks in a round after which the child tires. */
export const CHILDREN = {
  weak: { start: 0.4, learn: 0.03, tiredAfter: Infinity },
  average: { start: 1, learn: 0.06, tiredAfter: Infinity },
  strong: { start: 1.8, learn: 0.1, tiredAfter: Infinity },
  tired: { start: 1, learn: 0.06, tiredAfter: 3 },
};
const SLOPE = 2.2;
const EASE = 0.3;
const EASED_BONUS = 0.7;
const TIRED_DROP = 0.8;
const TIRED_SLOWER = 2.5;

const logistic = (x) => 1 / (1 + Math.exp(-x));

/** One task played by the child: the result the round would pass on (core/round.js). */
function play(task, child, ability, tired, rng) {
  const a = ability + (task.eased ? EASED_BONUS : 0) - (tired ? TIRED_DROP : 0);
  const clean = rng.next() < logistic(SLOPE * (a - task.difficulty + EASE));
  const seconds = Math.round(25 * (1 + rng.next() * 0.4) * (tired ? TIRED_SLOWER : 1));
  const base = {
    skill: task.skill,
    taskType: task.type,
    difficulty: task.difficulty,
    role: task.role,
    eased: task.eased,
    review: Boolean(task.review),
    seconds,
    obstacle: task.obstacle,
    guess: task.guess ?? 0,
    // The question's key (core/asked.js); a game from before the keys: all its params.
    key: task.key ?? JSON.stringify(task.params),
  };
  if (clean) return { ...base, solved: true, mistakes: 0, maxHelp: HELP.NONE };
  // A stretch that does not come out is left: the detour is there for it.
  if (task.role === 'stretch' && rng.next() < 0.6) return { ...base, solved: false, mistakes: 1, maxHelp: HELP.AVOID };
  if (rng.next() < 0.65) return { ...base, solved: true, mistakes: 1 + (rng.next() < 0.3 ? 1 : 0), maxHelp: HELP.HINT };
  return { ...base, solved: true, mistakes: 2, maxHelp: HELP.SOLVE };
}

/** Where a task stands along the way (its place, or the middle of its bridge). */
const along = (m, task) => {
  const byId = Object.fromEntries(m.nodes.map((n) => [n.id, n]));
  if (byId[task.at]) return byId[task.at].x;
  const e = m.edges.find((x) => x.id === task.at);
  return (byId[e.from].x + byId[e.to].x) / 2;
};

/**
 * Plays `rounds` rounds for one child. Returns the rounds as they were played and the learner.
 * options: { kind, rounds, perDay, seed, age, sound, content, start (a Date) }
 */
export function simulate({
  kind = 'average',
  rounds = 60,
  perDay = 2,
  seed = 1,
  age = 5,
  sound = true,
  content,
  start = new Date(2026, 0, 5),
}) {
  const child = CHILDREN[kind];
  const { catalog, skills, template, regions } = content;
  const rng = createRng(seed);
  const learner = createLearner(skills);
  const practice = new Map(); // skill -> tasks played
  const played = [];
  for (let r = 0; r < rounds; r++) {
    const date = new Date(start.getTime() + Math.floor(r / perDay) * 86400000 + (r % perDay) * 3600000);
    beginRound(learner, template, age, date.getTime());
    const levelsBefore = Object.fromEntries(Object.entries(learner.skills).map(([id, st]) => [id, st.level]));
    const m = generateMission({
      template,
      regions,
      learner,
      catalog,
      skills,
      seed: rng.int(0, 2 ** 31 - 1),
      age,
      day: dayNumber(date),
      sound,
    });
    playing(learner, m.size);
    const tasks = Object.values(m.tasks);
    const way = tasks.filter((t) => t.role !== 'easy').sort((a, b) => along(m, a) - along(m, b));
    const detour = new Set(m.choices.flatMap((ch) => ch.detour.taskIds));
    const results = [];
    let n = 0;
    for (const task of way) {
      const ability = child.start + child.learn * (practice.get(task.skill) ?? 0);
      const t = new Date(date.getTime() + n * 60000);
      const result = play(task, child, ability, n >= child.tiredAfter, rng);
      n++;
      practice.set(task.skill, (practice.get(task.skill) ?? 0) + 1);
      recordTask(learner, skills, result, t);
      results.push({ ...result, at: task.at });
      if (task.role === 'stretch' && !result.solved) {
        for (const id of detour) {
          const dt = m.tasks[id];
          const a2 = child.start + child.learn * (practice.get(dt.skill) ?? 0);
          const r2 = play(dt, child, a2, n >= child.tiredAfter, rng);
          n++;
          practice.set(dt.skill, (practice.get(dt.skill) ?? 0) + 1);
          recordTask(learner, skills, r2, new Date(date.getTime() + n * 60000));
          results.push({ ...r2, at: dt.at });
        }
      }
    }
    endRound(learner, template, age);
    completeMission(learner);
    const dropped = Object.entries(learner.skills)
      .filter(([id, st]) => st.level < (levelsBefore[id] ?? 1))
      .map(([id]) => id);
    played.push({
      round: r + 1,
      day: Math.floor(r / perDay) + 1,
      size: m.size,
      bridge: m.edges.some((e) => e.type === 'bridge'),
      results,
      dropped,
      open: openSkills(skills, learner).length,
    });
  }
  return { rounds: played, learner };
}

const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '–');
const avg = (list) => (list.length ? list.reduce((x, y) => x + y, 0) / list.length : 0);

/**
 * The numbers of simulations of one kind of child (several seeds): rates over all their tasks,
 * the rest averaged over the children.
 */
export function measure(runs, skills) {
  const rounds = runs.flatMap((r) => r.rounds);
  const all = rounds.flatMap((r) => r.results);
  // A question again: the same key as the last task of its type, or among its last six, for the
  // same child. The question gate's task only names the skill and level (its question is made at
  // the gate, and the sheets keep their own list), so gate tasks are left out here.
  const againBy = new Map();
  let again = 0;
  let againSoon = 0;
  let asked = 0;
  let sameSet = 0;
  const kindsOf = (r) => [...new Set(r.results.map((x) => x.obstacle))].sort().join(',');
  for (const run of runs) {
    const last = new Map();
    for (const r of run.rounds.flatMap((x) => x.results)) {
      if (r.taskType.startsWith('gate.')) continue;
      asked++;
      const list = last.get(r.taskType) ?? [];
      if (list.at(-1) === r.key) {
        again++;
        againBy.set(r.taskType, (againBy.get(r.taskType) ?? 0) + 1);
      }
      if (list.includes(r.key)) againSoon++;
      last.set(r.taskType, [...list, r.key].slice(-6));
    }
    // Rounds that show the same set of automats as the round before.
    for (let i = 1; i < run.rounds.length; i++) if (kindsOf(run.rounds[i]) === kindsOf(run.rounds[i - 1])) sameSet++;
  }
  const perChild = (fn) => avg(runs.map(fn));
  const third = Math.ceil(runs[0].rounds.length / 3);
  const played = (run) =>
    Object.entries(run.learner.skills).filter(([id, st]) => !skills[id].tool && (st.attempts > 0 || st.level > 1));
  return {
    children: runs.length,
    rounds: runs[0].rounds.length,
    days: runs[0].rounds.at(-1)?.day ?? 0,
    tasks: Math.round(all.length / runs.length),
    clean: pct(all.filter((r) => r.solved && r.mistakes === 0 && r.maxHelp <= HELP.HINT).length, all.length),
    trouble: pct(all.filter(hadTrouble).length, all.length),
    again: pct(again, asked),
    againSoon: pct(againSoon, asked),
    againBy:
      [...againBy]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([t, n]) => `${t} (${n})`)
        .join(', ') || '–',
    automatsPerRound: avg(rounds.map((r) => new Set(r.results.map((x) => x.obstacle)).size)).toFixed(1),
    sameAutomats: pct(sameSet, rounds.length - runs.length),
    bridgeRounds: pct(rounds.filter((r) => r.bridge).length, rounds.length),
    size: [0, 1, 2]
      .map((k) => perChild((run) => avg(run.rounds.slice(k * third, (k + 1) * third).map((r) => r.size))).toFixed(1))
      .join(' → '),
    skillsPlayed: perChild((run) => played(run).length).toFixed(1),
    skillsOpen: perChild((run) => run.rounds.at(-1)?.open ?? 0).toFixed(1),
    averageLevel: perChild((run) => avg(played(run).map(([, st]) => st.level))).toFixed(2),
    learnedToTop: perChild((run) => Object.values(run.learner.skills).filter((st) => st.done).length).toFixed(1),
    drops: perChild((run) => run.rounds.reduce((n, r) => n + r.dropped.length, 0)).toFixed(1),
    eased: pct(all.filter((r) => r.eased).length, all.length),
    stuck: stuckSkills(runs),
  };
}

/** Skills with the longest runs of tasks in trouble (at least four in a row, the longest of any child): where a child gets stuck. */
function stuckSkills(runs) {
  const worst = new Map();
  for (const run of runs) {
    const streak = new Map();
    for (const r of run.rounds.flatMap((x) => x.results)) {
      const n = hadTrouble(r) ? (streak.get(r.skill) ?? 0) + 1 : 0;
      streak.set(r.skill, n);
      worst.set(r.skill, Math.max(worst.get(r.skill) ?? 0, n));
    }
  }
  return (
    [...worst]
      .filter(([, n]) => n >= 4)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([s, n]) => `${s} (${n})`)
      .join(', ') || '–'
  );
}

/** The rows of the report, one column per kind of child. */
export const ROWS = [
  ['rounds', 'Children × rounds (days)', (m) => `${m.children} × ${m.rounds} (${m.days})`],
  ['tasks', 'Tasks played per child', (m) => m.tasks],
  ['clean', 'Clean (aim: about 75–85%)', (m) => m.clean],
  ['trouble', 'With trouble', (m) => m.trouble],
  ['again', 'Same question as last time of its type', (m) => m.again],
  ['againSoon', 'Same question within its last six', (m) => m.againSoon],
  ['againBy', 'Task types that came again most', (m) => m.againBy],
  ['automatsPerRound', 'Different automats per round', (m) => m.automatsPerRound],
  ['sameAutomats', 'Same automats as the round before', (m) => m.sameAutomats],
  ['bridgeRounds', 'Rounds with a bridge', (m) => m.bridgeRounds],
  ['size', 'Round size (first → last third)', (m) => m.size],
  ['skillsPlayed', 'Skills played / open', (m) => `${m.skillsPlayed} / ${m.skillsOpen}`],
  ['averageLevel', 'Average level of skills played', (m) => m.averageLevel],
  ['learnedToTop', 'Skills learned to the top', (m) => m.learnedToTop],
  ['drops', 'Levels lost per child', (m) => m.drops],
  ['eased', 'Tasks with smaller numbers', (m) => m.eased],
  ['stuck', 'Stuck (most tasks in trouble in a row)', (m) => m.stuck],
];

/** A Markdown table: one row per number, one column per kind of child. */
export function report(byKind) {
  const kinds = Object.keys(byKind);
  const lines = [`| | ${kinds.join(' | ')} |`, `| --- |${kinds.map(() => ' --- |').join('')}`];
  for (const [, label, get] of ROWS) lines.push(`| ${label} | ${kinds.map((k) => get(byKind[k])).join(' | ')} |`);
  return lines.join('\n');
}
