/**
 * Play tests in a real (headless) browser: they use the built game the way a child does, by
 * tapping, and catch what unit tests can't see (an empty screen after coming back).
 *
 *   npm run build && npm run test:e2e
 *   node e2e/play.mjs anotherWay            only the scenarios named
 *   SHOTS=/tmp/shots npm run test:e2e       also saves pictures of the scenes
 *   SHARD=2/8 PARALLEL=2 npm run test:e2e   one of eight shares, two at a time, as on GitHub
 *   SLOW=6 npm run test:e2e                 plays on a processor six times slower
 *   FPS=3 npm run test:e2e                  the game draws only three frames a second
 *
 * Each scenario has its own browser tab. Speech is replaced by a fast
 * fake that also notices lines spoken over each other. Chrome is taken from CHROME_PATH or the
 * usual places (GitHub's Ubuntu runners have Google Chrome installed).
 *
 * This file only runs the scenarios. They live in e2e/scenarios/, one file for each obstacle or
 * part of the game; what many of them share is in e2e/lib/ (page.mjs: opening the game, waiting
 * and checking; map.mjs: walking a round; closeup.mjs: playing one close-up).
 */
import { existsSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { animalCorners, backIsQuick, homeFromACloseUp, homeNeedsTwoTaps, sunSets } from './scenarios/frame.mjs';
import {
  offlineAfterFirstVisit,
  oldNamesMove,
  parentsPractiseOne,
  parentsTryTheGame,
  startAndComeBack,
  turnThePhone,
} from './scenarios/pages.mjs';
import {
  anotherWay,
  ballsAlreadyInside,
  bigRoundOnTheMap,
  firstRoundOnTheMap,
  uprightRound,
} from './scenarios/map.mjs';
import { numberBridge, plankBridge } from './scenarios/planks.mjs';
import { magicForm, magicMachine, magicTwoMachines, minusLift, minusStairs, plusPlanks } from './scenarios/magic.mjs';
import {
  boardBridge,
  pierBridge,
  planBridge,
  stairBridge,
  stoneBridge,
  wingsBridge,
  wingsHarder,
} from './scenarios/gaps.mjs';
import { ballBridge } from './scenarios/balls.mjs';
import { seesawBridge } from './scenarios/seesaw.mjs';
import { slopeBridge } from './scenarios/slope.mjs';
import { pikoHelpsAfterAPause, pikoHelpsAtTheDoor } from './scenarios/door.mjs';
import { flashHarder, flashWindow } from './scenarios/flash.mjs';
import { funnelsBoard, funnelsFive, funnelsOnIphone, funnelsTogether, splitTen } from './scenarios/funnels.mjs';
import { sorterByShape, sorterBySize, sorterMachine } from './scenarios/sorter.mjs';
import { scaleDigits, scaleMachine, scaleTwoWeights } from './scenarios/scale.mjs';
import { lockersSilent, lockersSixDoors, lockersWall } from './scenarios/lockers.mjs';
import { gateDressing, gateOwnSkills, gateQuestions } from './scenarios/gate.mjs';
import { changeDigits, changeMachine } from './scenarios/change.mjs';
import { knockMachine } from './scenarios/knock.mjs';
import { plugsMachine, plugsTen } from './scenarios/plugs.mjs';
import { trainFromTheRight, trainMachine } from './scenarios/train.mjs';
import { liftFromTen, liftMachine } from './scenarios/lift.mjs';
import { eggsFive, eggsLook, eggsTen } from './scenarios/eggs.mjs';
import { jarsMoreFewer, jarsThree } from './scenarios/jars.mjs';
import { handMovesA, handMovesB } from './scenarios/hints.mjs';
import {
  cookieTray,
  fiveFriendsHint,
  friendsTwoSteps,
  oneMoreTwoSteps,
  otherStages,
  sheetProbes,
  childrensSetups,
  cupsIntoGlasses,
  sheetsInTwoSteps,
} from './scenarios/questions.mjs';
import { bubbles, bubblesOnAPhone, playground } from './scenarios/playground.mjs';
import { sceneChecks, uprightChecks } from './scenarios/scenes.mjs';
import { friendShowsTheWay, tapChecks, tapChooses } from './scenarios/taps.mjs';

const started = Date.now();
const CHROME = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/opt/pw-browsers/chromium',
].find((p) => p && existsSync(p));
if (!CHROME) throw new Error('No Chrome found: set CHROME_PATH');
if (!existsSync('dist/index.html')) throw new Error('Build first: npm run build');

// Every scenario with how long it took on a GitHub machine (seconds, Dec 2026). The machines
// share the scenarios by these times, so that all of them are done at about the same moment.
// A new scenario without a time counts as a minute; add its time here once it has run.
const SECONDS = {
  childrensSetups: 80,
  cupsIntoGlasses: 20,
  sheetsInTwoSteps: 10,
  playground: 100,
  bubbles: 60,
  bubblesOnAPhone: 60,
  animalCorners: 15,
  sunSets: 3,
  cookieTray: 15,
  fiveFriendsHint: 60,
  otherStages: 200,
  sheetProbes: 60,
  offlineAfterFirstVisit: 3,
  oldNamesMove: 4,
  startAndComeBack: 7,
  turnThePhone: 6,
  parentsTryTheGame: 5,
  parentsPractiseOne: 4,
  firstRoundOnTheMap: 265,
  bigRoundOnTheMap: 74,
  uprightRound: 90,
  pikoHelpsAtTheDoor: 77,
  pikoHelpsAfterAPause: 24,
  ballsAlreadyInside: 46,
  anotherWay: 63,
  flashWindow: 45,
  flashHarder: 42,
  funnelsTogether: 46,
  funnelsBoard: 70,
  sorterMachine: 61,
  sorterBySize: 52,
  sorterByShape: 48,
  scaleMachine: 42,
  scaleDigits: 38,
  scaleTwoWeights: 29,
  lockersWall: 31,
  lockersSixDoors: 26,
  lockersSilent: 4,
  changeMachine: 39,
  changeDigits: 39,
  gateQuestions: 100,
  gateDressing: 60,
  knockMachine: 45,
  plugsMachine: 35,
  plugsTen: 35,
  trainMachine: 30,
  trainFromTheRight: 30,
  liftMachine: 40,
  liftFromTen: 40,
  eggsTen: 40,
  eggsFive: 35,
  eggsLook: 35,
  jarsMoreFewer: 45,
  jarsThree: 40,
  handMovesA: 90,
  handMovesB: 90,
  splitTen: 137,
  funnelsFive: 30,
  plankBridge: 108,
  numberBridge: 68,
  seesawBridge: 77,
  slopeBridge: 70,
  stoneBridge: 103,
  planBridge: 69,
  wingsBridge: 69,
  wingsHarder: 60,
  ballBridge: 62,
  stairBridge: 45,
  boardBridge: 39,
  pierBridge: 45,
  magicMachine: 60,
  magicForm: 60,
  magicTwoMachines: 60,
  minusLift: 60,
  minusStairs: 70,
  plusPlanks: 70,
  // Each scene check takes about 20 s (measured here, two at a time).
  ...Object.fromEntries([...Object.keys({ ...sceneChecks, ...uprightChecks, ...tapChecks })].map((name) => [name, 20])),
  tapChooses: 10,
  friendShowsTheWay: 20,
};
const scenarios = {
  animalCorners,
  sunSets,
  playground,
  bubbles,
  bubblesOnAPhone,
  cookieTray,
  fiveFriendsHint,
  oneMoreTwoSteps,
  friendsTwoSteps,
  otherStages,
  sheetProbes,
  childrensSetups,
  cupsIntoGlasses,
  sheetsInTwoSteps,
  offlineAfterFirstVisit,
  oldNamesMove,
  startAndComeBack,
  homeNeedsTwoTaps,
  homeFromACloseUp,
  backIsQuick,
  turnThePhone,
  parentsTryTheGame,
  parentsPractiseOne,
  firstRoundOnTheMap,
  bigRoundOnTheMap,
  uprightRound,
  pikoHelpsAtTheDoor,
  pikoHelpsAfterAPause,
  ballsAlreadyInside,
  anotherWay,
  flashWindow,
  flashHarder,
  funnelsTogether,
  funnelsBoard,
  funnelsOnIphone,
  sorterMachine,
  sorterBySize,
  sorterByShape,
  scaleMachine,
  scaleDigits,
  scaleTwoWeights,
  lockersWall,
  lockersSixDoors,
  lockersSilent,
  changeMachine,
  changeDigits,
  gateQuestions,
  gateOwnSkills,
  gateDressing,
  knockMachine,
  plugsMachine,
  plugsTen,
  trainMachine,
  trainFromTheRight,
  liftMachine,
  liftFromTen,
  eggsTen,
  eggsFive,
  eggsLook,
  jarsMoreFewer,
  jarsThree,
  handMovesA,
  handMovesB,
  splitTen,
  funnelsFive,
  plankBridge,
  numberBridge,
  seesawBridge,
  slopeBridge,
  stoneBridge,
  planBridge,
  wingsBridge,
  wingsHarder,
  ballBridge,
  stairBridge,
  boardBridge,
  pierBridge,
  magicMachine,
  magicForm,
  magicTwoMachines,
  minusLift,
  minusStairs,
  plusPlanks,
  ...sceneChecks,
  ...uprightChecks,
  ...tapChecks,
  tapChooses,
  friendShowsTheWay,
};
// `node e2e/play.mjs <name> ...` plays only the scenarios named; `scenes` stands for every
// scene check, `upright` for the same on a phone held upright, `taps` for every obstacle played with taps alone.
const only = process.argv
  .slice(2)
  .flatMap((name) =>
    name === 'scenes'
      ? Object.keys(sceneChecks)
      : name === 'upright'
        ? Object.keys(uprightChecks)
        : name === 'taps'
          ? Object.keys(tapChecks)
          : [name],
  );
const unknown = only.filter((name) => !scenarios[name]);
if (unknown.length) throw new Error(`No such scenario: ${unknown.join(', ')}`);
// `SHARD=2/8` plays the second of eight shares: the longest scenarios are dealt out first, each to
// the share with the least to do so far, and that share takes its turn in the "lanes" below.
const [part, parts] = (process.env.SHARD || '1/1').split('/').map(Number);
if (!(part >= 1 && part <= parts)) throw new Error(`SHARD must look like 2/8, got ${process.env.SHARD}`);
// `PARALLEL=2` plays two scenarios side by side in one browser. A GitHub machine has four cores:
// two at once slow each other down only a little.
const lanes = Math.max(1, Number(process.env.PARALLEL) || 1);
const seconds = (name) => SECONDS[name] ?? 60;
const byLength = Object.keys(scenarios).sort((a, b) => seconds(b) - seconds(a) || a.localeCompare(b));
const load = Array.from({ length: parts * lanes }, () => ({ total: 0, names: [] }));
for (const name of byLength) {
  const lane = load.reduce((min, l) => (l.total < min.total ? l : min));
  lane.total += seconds(name);
  lane.names.push(name);
}
// Lanes go round the shares, so each share gets `lanes` of them.
const mine = load
  .filter((_, i) => i % parts === part - 1)
  .map((l) => l.names.filter((name) => !only.length || only.includes(name)));

// What the machine is, so a slow run can be told from a broken game.
console.log(`machine: ${cpus().length} x ${cpus()[0]?.model ?? '?'}, ${Math.round(totalmem() / 2 ** 30)} GB`);
const server = await preview({ preview: { port: 4179, strictPort: false }, logLevel: 'error' });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  executablePath: CHROME,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
console.log(`browser: ${browser.version()}`);
let failed = 0;
let count = 0;
// Without SHARD and PARALLEL everything plays one after another, as before.
await Promise.all(
  mine.map(async (names) => {
    for (const name of names) {
      const t0 = Date.now();
      count += 1;
      // A scenario that fails never reaches its own `page.close()`. Its game would go on drawing
      // for the rest of the share and slow every scenario after it, so one failure became many:
      // whatever a scenario opened is closed here, however it ended.
      const opened = [];
      const own = {
        newPage: async (...args) => (opened.push(await browser.newPage(...args)), opened.at(-1)),
        newContext: async (...args) => (opened.push(await browser.newContext(...args)), opened.at(-1)),
      };
      try {
        await scenarios[name](own, url);
        console.log(`ok    ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
      } catch (e) {
        failed += 1;
        console.error(`FAIL  ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s): ${e.message}`);
      } finally {
        for (const o of opened) await o.close().catch(() => {});
      }
    }
  }),
);
await browser.close();
await server.close();
if (!count) {
  console.error('No scenario was played: check the names and SHARD.');
  process.exit(1);
}
console.log(`${count - failed} of ${count} scenarios passed in ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
