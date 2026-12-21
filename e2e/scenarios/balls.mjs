/**
 * The ball bridge.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { passIceCream, tapPlace, walkToBridge } from '../lib/map.mjs';

const ballsState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Balls');
    return {
      next: s.balls.next,
      places: s.balls.params.gaps.length,
      tray: s.balls.tray.length,
      mistakes: s.balls.mistakes,
      help: s.help.level,
      arrow: !!s.arrow,
      back: !!s.back,
      won: s.won,
      machines: s.balls.machines.length,
    };
  });
const ballsReady = () => {
  const g = globalThis.__slidesAndIce.game;
  return g.scene.isActive('Balls') && g.scene.getScene('Balls').busy === false;
};
const ballsGoOn = () =>
  !globalThis.__slidesAndIce.game.scene.isActive('Balls') ||
  globalThis.__slidesAndIce.game.scene.getScene('Balls').won ||
  globalThis.__slidesAndIce.game.scene.getScene('Balls').busy === false;

async function tapMachine(page, which) {
  const at = await page.evaluate((w) => globalThis.__slidesAndIce.game.scene.getScene('Balls').screenOf(w), which);
  check(at, `there is a ${which} machine`);
  await page.mouse.click(at.x, at.y);
}

/** Always taps the better machine until the bridge is whole (bad luck only takes longer), then waits for the map. */
export async function playBalls(page) {
  for (let i = 0; i < 40; i++) {
    await waitFor(page, ballsGoOn, 'the ball bridge is ready for the child', 60000);
    if (
      await page.evaluate(
        () =>
          !globalThis.__slidesAndIce.game.scene.isActive('Balls') ||
          globalThis.__slidesAndIce.game.scene.getScene('Balls').won,
      )
    )
      break;
    await tapMachine(page, 'better');
    await page.waitForTimeout(300);
  }
  await waitFor(
    page,
    () => !globalThis.__slidesAndIce.game.scene.isActive('Balls'),
    'both are over the ball bridge and down the slide',
    60000,
  );
}

/**
 * The ball bridge: the rings in the places and the balls in the globes show the question without
 * a word. Looking and going back is no try. Tapping the worse machine is a mistake whatever comes
 * out, and the hand shows the way; Piko turns a machine himself; then the child always takes the
 * better machine, a wrong colour from it is only bad luck, and the bridge is whole.
 */
export async function ballBridge(browser, url) {
  const skill = (level) => ({ level, attempts: 6, successes: 6, recent: [], fails: 0, eased: false, review: null });
  const { page, errors, tap } = await openPage(browser, url, {
    rounds: 12,
    age: 5,
    skills: { count: skill(2), 'compare-sets': skill(3) },
  }); // chance needs comparing at level 3
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const bridge = await walkToBridge(page, 'balls', 'chance');
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, ballsReady, 'the ball bridge is ready for the child', 40000);
  const start = await ballsState(page);
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the ball bridge');
  check(
    start.next === 0 && start.places >= 1 && start.machines >= 2 && start.arrow && start.back,
    `places, machines, an arrow and the way back show (${JSON.stringify(start)})`,
  );
  await shot(page, 'balls-1-question');

  const tries = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').round.results.length);
  const back = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Balls').screenOf('back'));
  await page.mouse.click(back.x, back.y);
  await waitFor(
    page,
    () =>
      !globalThis.__slidesAndIce.game.scene.isActive('Balls') &&
      globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    'back on the map',
    30000,
  );
  check(
    (await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').round.results.length)) === tries,
    'looking at the ball bridge and going back is not counted',
  );
  await tapPlace(page, bridge);
  await waitFor(page, ballsReady, 'the ball bridge is ready again', 40000);

  // A tap beside the machines does nothing.
  const gap = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Balls').screenOf('gap'));
  await page.mouse.click(gap.x, gap.y - 140);
  await page.waitForTimeout(300);
  const beside = await ballsState(page);
  check(
    beside.mistakes === 0 && beside.tray === 0 && beside.next === 0,
    'a tap beside the machines does nothing and is no mistake',
  );

  await tapMachine(page, 'worse');
  await page.waitForTimeout(150);
  check(
    await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Balls').busy),
    'the machine turns at once',
  );
  await waitFor(page, ballsReady, 'first mistake: the child may go on', 40000);
  const first = await ballsState(page);
  check(
    first.mistakes === 1 && first.help === 1 && first.arrow,
    `the worse machine is a mistake whatever came out, and the hand shows the way (${JSON.stringify(first)})`,
  );
  await shot(page, 'balls-2-after-mistake');

  // Piko's try: here he takes the better machine; his choice is never the child's mistake.
  const worseLeft = await page.evaluate(
    () => !!globalThis.__slidesAndIce.game.scene.getScene('Balls').screenOf('worse'),
  );
  if (worseLeft && !first.won) {
    await page.evaluate(() => {
      window.__random = Math.random;
      Math.random = () => 0.1;
    });
    await tapMachine(page, 'worse');
    await page.waitForTimeout(150);
    await waitFor(page, ballsGoOn, 'second mistake: Piko has his try', 60000);
    await page.evaluate(() => (Math.random = window.__random));
    const second = await ballsState(page);
    check(
      second.help === 2 && second.mistakes === 2,
      `Piko turned a machine, and only the child's choices are mistakes (${JSON.stringify(second)})`,
    );
    await shot(page, 'balls-3-piko-tried');
  }
  const mistakes = (await ballsState(page)).mistakes;

  await playBalls(page);
  await passIceCream(page);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase !== 'reward',
    'the map is back',
  );
  const after = await page.evaluate((bridge) => {
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
    const e = m.mission.edges.find((x) => x.id === bridge);
    const node = m.byId[m.round.at];
    return {
      open: m.round.solved.has(e.obstacle.taskId),
      at: m.round.at,
      ends: [e.from, e.to],
      result: m.round.results.at(-1),
      phase: m.round.phase,
      away: Math.hypot(m.child.x - node.x * 170, m.child.y - node.y * 170),
    };
  }, bridge);
  check(
    after.open && after.ends.includes(after.at),
    `the ball bridge is whole and the child is on its far side (${JSON.stringify(after)})`,
  );
  if (after.phase === 'map')
    check(
      after.away > 40,
      `after the slide the child stands past the bridge on the way, not on a place (${Math.round(after.away)} px)`,
    );
  check(
    after.result.solved && after.result.taskType === 'chance' && after.result.mistakes === mistakes,
    `bad luck from the better machine is no mistake (${JSON.stringify(after.result)})`,
  );
  await page.waitForTimeout(1200);
  await shot(page, 'balls-4-far-bank');
  await finish(page, errors);
}
