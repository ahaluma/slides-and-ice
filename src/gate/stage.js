/**
 * A stage (src/stages/) at the question gate, instead of sheets (docs/stages.md). It fills the
 * questions' layer (gate/questions.js); the way back stays at
 * the top left. The questions come from the game's plan for the visit (core/stages.js,
 * `stageTasks`); every answer counts in the game's learner model like a sheet.
 */
import './stage.css';
import { stageTasks, stageResult, STAGE_VIEW } from '../core/stages.js';
import { canSpeak } from '../core/i18n.js';

const PLAYERS = {
  cookies: () => import('../stages/src/practice/cookie-stage.js').then((m) => m.playCookies),
  buttons: () => import('../stages/src/buttons/stage.js').then((m) => m.playButtons),
  bus: () => import('../stages/src/bus/stage.js').then((m) => m.playBus),
  machine: () => import('../stages/src/machine/stage.js').then((m) => m.playMachine),
  toyroom: () => import('../stages/src/toyroom/stage.js').then((m) => m.playToyroom),
  beads: () => import('../stages/src/beads/stage.js').then((m) => m.playBeads),
  workbench: () => import('../stages/src/workbench/stage.js').then((m) => m.playWorkbench),
  blocks: () => import('../stages/src/blocks/stage.js').then((m) => m.playBlocks),
};

/** For the browser tests: the stage on screen and its answers. */
globalThis.__stage = { tasks: [], answers: [] };

/**
 * Plays one visit on the stage of `stage` in `root`. Resolves with { results } (true for an answer
 * that fitted), or { results, stopped: true } when the child left first.
 *   items     the visit's items (from the question gate, or a test probe's plan)
 *   learner   the learner model: the cookie tray does not ask again what it asked lately (core/asked.js)
 *   memory    what the stage keeps about the child (its pace, its runs); keep(memory) stores it
 *   onResult(result, view)  an answer, as a result for the learner model
 *   silentRight  a right answer gets only the tick, no result said (the question gate)
 *   hints     after a first miss a hint (a picture where there is one) and one more try
 */
export async function playStage({
  stage,
  skill,
  items,
  learner = null,
  root,
  lang,
  memory = {},
  keep = () => {},
  onResult = () => {},
  signal,
  random = Math.random,
  silentRight = false,
  hints = false,
}) {
  const tasks = stageTasks(skill, items, random, learner);
  globalThis.__stage = { tasks, answers: [] };
  const play = await PLAYERS[stage]();
  const results = [];
  const out = await play({
    root,
    lang,
    mute: !canSpeak(),
    progress: memory,
    random,
    tasks,
    signal,
    silentRight,
    hints,
    onAnswer: (answer) => {
      results.push(Boolean(answer.fits));
      globalThis.__stage.answers.push(answer.fits);
      onResult(stageResult(skill, answer), STAGE_VIEW);
    },
  });
  keep(out.progress);
  return { results, stopped: Boolean(out.stopped) };
}
