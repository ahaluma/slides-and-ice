/**
 * The magic machine on the bridges, and plus and minus with it.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { passIceCream, walkToBridge } from '../lib/map.mjs';
import { dragPlank, playPlanks } from './planks.mjs';
import { dragPiece, playStairs, playStones } from './gaps.mjs';
import { dragTo, practise, readyAt, screenOf, throughTheDoor } from '../lib/closeup.mjs';
import { fillLift } from './lift.mjs';
const magicReady = () =>
  !globalThis.__slidesAndIce.game.scene.isActive('Stones') ||
  globalThis.__slidesAndIce.game.scene.getScene('Stones').won ||
  globalThis.__slidesAndIce.game.scene.getScene('Stones').busy === false;

const magicState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Stones');
    return {
      open: [...s.slots.open],
      mistakes: s.slots.mistakes,
      help: s.help.level,
      runs: s.magic?.runs ?? null,
      testerRuns: s.testerRuns ?? 0,
      out: s.magic?.out ?? null,
      tester: s.testerImg ? { x: Math.round(s.testerImg.x), y: Math.round(s.testerImg.y) } : null,
      won: s.won,
    };
  });

/**
 * The stone bridge with the magic machine, for a child who has learned the stone bridge. The holes
 * show colours and a stone is missing; the machine shows what it does. The test stone may go
 * through as often as the child likes: no mistake. A raw stone dropped into a hole is a mistake;
 * through the machine it comes out right and fits. The machine counts for its own skill.
 */
export async function magicMachine(browser, url, { level = 1, age = 5, shots = 'magic' } = {}) {
  const skills = {
    count: { level: 2, attempts: 6 },
    shapes: { level: 2, attempts: 8, review: { level: 1, step: 0, due: 99999 } },
    transform: { level, attempts: 6 },
  };
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, skills, age });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToBridge(page, 'stones', 'shapes', true);
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, magicReady, 'the stone bridge with the machine is ready', 40000);
  const start = await magicState(page);
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the machine');
  const rules = await page.evaluate(() =>
    globalThis.__slidesAndIce.game.scene
      .getScene('Stones')
      .params.machine.rules.map((r) => r.feature)
      .join('+'),
  );
  check(
    rules === { 1: 'color', 2: 'shape', 3: 'color+shape' }[level],
    `level ${level} of the machine changes ${rules}`,
  );
  check(
    start.testerRuns === 1 && start.runs === 0 && start.tester,
    `a child who does not know the machine sees the test stone go through once (${JSON.stringify(start)})`,
  );
  const home = start.tester;
  await shot(page, `${shots}-1-question`);

  // The test stone: through the machine and back home, no mistake, no stone changed.
  await dragTo(page, 'Stones', 'tester', 'machine');
  await page.waitForTimeout(1300);
  await shot(page, `${shots}-2-tester-out`);
  await waitFor(page, magicReady, 'the test stone is back', 20000);
  const tried = await magicState(page);
  check(
    tried.testerRuns === 2 &&
      tried.runs === 0 &&
      tried.mistakes === 0 &&
      tried.out === null &&
      tried.tester.x === home.x &&
      tried.tester.y === home.y,
    `the test stone is home again and nothing counts (${JSON.stringify(tried)})`,
  );

  // A raw stone straight into the hole that needs the machine does not fit: a mistake.
  for (let i = 0; i < 6 && !(await screenOf(page, 'Stones', 'raw')); i++) {
    await dragPiece(page, 'Stones', 'right');
    await page.waitForTimeout(400);
    await waitFor(page, magicReady, 'the next hole', 20000);
  }
  await dragTo(page, 'Stones', 'raw', 'gap');
  await page.waitForTimeout(150);
  await waitFor(page, magicReady, 'after the mistake', 20000);
  const wrong = await magicState(page);
  check(wrong.mistakes === 1, `a raw stone does not fit before the machine (${JSON.stringify(wrong)})`);

  // Through the machine it comes out changed and waits at the mouth; then it fits.
  await dragTo(page, 'Stones', 'raw', 'machine');
  await waitFor(page, magicReady, 'the machine made a stone', 20000);
  const made = await magicState(page);
  check(
    made.out !== null && made.mistakes === 1,
    `the stone waits at the machine's mouth, and that is no mistake (${JSON.stringify(made)})`,
  );
  await shot(page, `${shots}-3-made`);
  await dragTo(page, 'Stones', 'out', 'gap');
  await page.waitForTimeout(600);
  await waitFor(page, magicReady, 'the made stone went in', 20000);
  const fitted = await magicState(page);
  check(fitted.open.length === made.open.length - 1 || fitted.won, `the made stone fits (${JSON.stringify(fitted)})`);
  await shot(page, `${shots}-4-fits`);

  await playStones(page);
  await passIceCream(page);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase !== 'reward',
    'the map is back',
  );
  const learned = await page.evaluate(() => {
    const { app } = globalThis.__slidesAndIce;
    return app.learner.history
      .slice(-2)
      .map((r) => ({ skill: r.skill, taskType: r.taskType, solved: r.solved, difficulty: r.difficulty }));
  });
  check(
    learned[0].skill === 'shapes' &&
      learned[0].difficulty === 1 &&
      learned[1].skill === 'transform' &&
      learned[1].taskType === 'magic' &&
      learned[1].solved,
    `the bridge counts for shapes and the machine for transforming (${JSON.stringify(learned)})`,
  );
  await finish(page, errors);
}
/**
 * The minus-1 machine at the lift or the stairs: the test piece goes through and comes back, nothing
 * counts. A raw piece (one higher than the missing one) does not fit as it is: a mistake. Through
 * the machine it comes out one less and fits. A piece put in again comes out as it went in.
 */
async function minusChecks(page, scene, shots) {
  const state = () =>
    page.evaluate((k) => {
      const s = globalThis.__slidesAndIce.game.scene.getScene(k);
      return {
        open: [...s.slots.open],
        mistakes: s.slots.mistakes,
        runs: s.magic?.runs ?? null,
        testerRuns: s.testerRuns ?? 0,
        out: s.magic?.out ?? null,
        won: !!s.won,
        rules: s.params.machine?.rules,
      };
    }, scene);
  const ready = readyAt(scene);
  await waitFor(page, ready, `the ${scene} with the machine is ready`, 40000);
  const start = await state();
  check(
    start.rules?.length === 1 && start.rules[0].add === -1,
    `the machine takes one away (${JSON.stringify(start.rules)})`,
  );
  check(
    start.testerRuns === 1 && start.runs === 0,
    `a child who does not know the machine sees the test piece go through once (${JSON.stringify(start)})`,
  );
  await shot(page, `${shots}-1-question`);

  await dragTo(page, scene, 'tester', 'machine');
  await page.waitForTimeout(1300);
  await shot(page, `${shots}-2-tester-out`);
  await waitFor(page, ready, 'the test piece is back', 20000);
  const tried = await state();
  check(
    tried.testerRuns === 2 && tried.runs === 0 && tried.mistakes === 0 && tried.out === null,
    `the test piece is home again and nothing counts (${JSON.stringify(tried)})`,
  );

  for (let i = 0; i < 6 && !(await screenOf(page, scene, 'raw')); i++) {
    await dragTo(page, scene, 'right', 'gap');
    await page.waitForTimeout(400);
    await waitFor(page, ready, 'the next gap', 20000);
  }
  await dragTo(page, scene, 'raw', 'gap');
  await page.waitForTimeout(150);
  await waitFor(page, ready, 'after the mistake', 30000);
  check((await state()).mistakes === 1, 'the raw piece does not fit before the machine');

  await dragTo(page, scene, 'raw', 'machine');
  await waitFor(page, ready, 'the machine made a piece', 20000);
  const made = await state();
  check(
    made.out !== null && made.runs === 1 && made.mistakes === 1,
    `the piece waits at the mouth, and that is no mistake (${JSON.stringify(made)})`,
  );
  await shot(page, `${shots}-3-made`);
  // Put in again, it comes out as it went in: the machine changes a piece once.
  const value = () =>
    page.evaluate(
      ([k, id]) => {
        const s = globalThis.__slidesAndIce.game.scene.getScene(k);
        return (s.params.pieces ?? s.params.blocks).find((x) => x.id === id);
      },
      [scene, made.out],
    );
  const once = await value();
  await dragTo(page, scene, 'out', 'machine');
  await waitFor(page, ready, 'the machine had the piece again', 20000);
  check(
    JSON.stringify(await value()) === JSON.stringify(once),
    'a piece goes through once: put in again it stays as it is',
  );
  await dragTo(page, scene, 'out', 'gap');
  await page.waitForTimeout(600);
  await waitFor(page, ready, 'the made piece went in', 20000);
  const fitted = await state();
  check(fitted.open.length === made.open.length - 1 || fitted.won, `the made piece fits (${JSON.stringify(fitted)})`);
  await shot(page, `${shots}-4-fits`);
}

/**
 * The plank bridge with numbers and the plus-1 machine: the test plank goes through and comes back,
 * nothing counts. The plank one less does not fit the gap as it is: a mistake. Through the
 * machine it comes out one more and fits; a new plank of its old kind appears on the board.
 */
export async function plusPlanks(browser, url) {
  const skills = {
    count: { level: 2, attempts: 6 },
    'number-sequence': { level: 2, attempts: 8, review: { level: 1, step: 0, due: 99999 } },
    transform: { level: 1, attempts: 6 },
  };
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, skills, age: 5 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToBridge(page, 'planks', 'number-row', true);
  const ready = readyAt('Planks');
  const state = () =>
    page.evaluate(() => {
      const s = globalThis.__slidesAndIce.game.scene.getScene('Planks');
      return {
        open: [...s.deck.open],
        mistakes: s.deck.mistakes,
        runs: s.runs,
        testerRuns: s.testerRuns,
        out: s.out ? s.out.token : null,
        board: s.choices
          .map((c) => c.orig)
          .sort()
          .join(','),
        won: s.won,
        rules: s.task.params.machine?.rules,
      };
    });
  await waitFor(page, ready, 'the plank bridge with the machine is ready', 40000);
  const start = await state();
  check(start.rules?.length === 1 && start.rules[0].add === 1, `the machine adds one (${JSON.stringify(start.rules)})`);
  check(
    start.testerRuns === 1 && start.runs === 0,
    `a child who does not know the machine sees the test plank go through once (${JSON.stringify(start)})`,
  );
  await shot(page, 'plus-planks-1-question');

  await dragTo(page, 'Planks', 'tester', 'machine');
  await page.waitForTimeout(1300);
  await shot(page, 'plus-planks-2-tester-out');
  await waitFor(page, ready, 'the test plank is back', 20000);
  const tried = await state();
  check(
    tried.testerRuns === 2 && tried.runs === 0 && tried.mistakes === 0 && tried.out === null,
    `the test plank is home again and nothing counts (${JSON.stringify(tried)})`,
  );

  for (let i = 0; i < 4 && !(await screenOf(page, 'Planks', 'raw')); i++) {
    await dragPlank(page, 'right');
    await page.waitForTimeout(400);
    await waitFor(page, ready, 'the next gap', 20000);
  }
  await dragTo(page, 'Planks', 'raw', 'gap');
  await page.waitForTimeout(150);
  await waitFor(page, ready, 'after the mistake', 30000);
  check((await state()).mistakes === 1, 'the plank one less does not fit before the machine');

  await dragTo(page, 'Planks', 'raw', 'machine');
  await waitFor(page, ready, 'the machine made a plank', 20000);
  const made = await state();
  check(
    made.out !== null && made.runs === 1 && made.mistakes === 1,
    `the plank waits at the mouth, and that is no mistake (${JSON.stringify(made)})`,
  );
  await shot(page, 'plus-planks-3-made');
  await dragTo(page, 'Planks', 'out', 'machine');
  await waitFor(page, ready, 'the machine had the plank again', 20000);
  check((await state()).out === made.out, 'a plank goes through once: put in again it stays as it is');
  await dragTo(page, 'Planks', 'out', 'gap');
  await page.waitForTimeout(600);
  await waitFor(page, ready, 'the made plank went in', 20000);
  const fitted = await state();
  check(fitted.open.length === made.open.length - 1 || fitted.won, `the made plank fits (${JSON.stringify(fitted)})`);
  check(
    fitted.won || fitted.board === start.board,
    `the board has its planks again (${fitted.board} / ${start.board})`,
  );
  await shot(page, 'plus-planks-4-fits');
  await playPlanks(page);
  await passIceCream(page);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase !== 'reward',
    'the map is back',
  );
  const learned = await page.evaluate(() =>
    globalThis.__slidesAndIce.app.learner.history
      .slice(-2)
      .map((r) => ({ skill: r.skill, taskType: r.taskType, solved: r.solved, difficulty: r.difficulty })),
  );
  check(
    learned[0].skill === 'number-sequence' && learned[1].skill === 'transform' && learned[1].taskType === 'plus',
    `the bridge counts for its skill and the machine for transforming (${JSON.stringify(learned)})`,
  );
  await finish(page, errors);
}

export async function minusLift(browser, url) {
  const { page, errors } = await practise(browser, url, {
    kind: 'lift',
    type: 'count-down',
    level: 1,
    scene: 'Lift',
    machine: 1,
  });
  await minusChecks(page, 'Lift', 'minus-lift');
  await fillLift(page);
  await throughTheDoor(page, 'Lift');
  await finish(page, errors);
}

export async function minusStairs(browser, url) {
  const skills = {
    count: { level: 2, attempts: 6 },
    'order-size': { level: 2, attempts: 8, review: { level: 1, step: 0, due: 99999 } },
    transform: { level: 1, attempts: 6 },
  };
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, skills, age: 5 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToBridge(page, 'stairs', 'order-size', true);
  await minusChecks(page, 'Stairs', 'minus-stairs');
  await playStairs(page);
  await passIceCream(page);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase !== 'reward',
    'the map is back',
  );
  const learned = await page.evaluate(() =>
    globalThis.__slidesAndIce.app.learner.history
      .slice(-2)
      .map((r) => ({ skill: r.skill, taskType: r.taskType, solved: r.solved, difficulty: r.difficulty })),
  );
  check(
    learned[0].skill === 'order-size' &&
      learned[1].skill === 'transform' &&
      learned[1].taskType === 'minus' &&
      learned[1].difficulty === 1,
    `the stairs count for their skill and the machine for transforming (${JSON.stringify(learned)})`,
  );
  await finish(page, errors);
}

export const magicForm = (browser, url) => magicMachine(browser, url, { level: 2, shots: 'magic-form' });
export const magicTwoMachines = (browser, url) => magicMachine(browser, url, { level: 3, age: 6, shots: 'magic-two' });
