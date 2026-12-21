/**
 * The plank bridge.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { passIceCream, playHome, walkToBridge } from '../lib/map.mjs';
import { dragTo, readyAt, screenOf } from '../lib/closeup.mjs';

const planksReady = () => {
  const g = globalThis.__slidesAndIce.game;
  return g.scene.isActive('Planks') && g.scene.getScene('Planks').busy === false;
};
const planksState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Planks');
    return {
      open: [...s.deck.open],
      mistakes: s.deck.mistakes,
      help: s.help.level,
      canFail: s.help.canFail,
      board: s.choices.length,
      wanted: s.task.params.choices.length,
      type: s.task.type,
      arrow: !!s.arrow,
      back: !!s.back,
      won: s.won,
    };
  });

/** Drags a plank of the board ('right' or 'wrong' for the next gap) to the gap, or `beside` it, the way a finger does. */
export async function dragPlank(page, which, { beside = false } = {}) {
  const [from, gap] = await page.evaluate((w) => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Planks');
    return [s.screenOf(w), s.screenOf('gap')];
  }, which);
  check(from && gap, `there is a ${which} plank on the board and a gap`);
  const to = beside ? { x: gap.x, y: gap.y - 230 } : { x: gap.x, y: gap.y - 6 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
}

/** Lays the right plank into every gap and waits until the slide is over and the map is back. */
export async function playPlanks(page) {
  for (let i = 0; i < 6; i++) {
    await waitFor(
      page,
      () =>
        !globalThis.__slidesAndIce.game.scene.isActive('Planks') ||
        globalThis.__slidesAndIce.game.scene.getScene('Planks').won ||
        globalThis.__slidesAndIce.game.scene.getScene('Planks').busy === false,
      'the bridge is ready for the child',
      60000,
    );
    if (
      !(await page.evaluate(() => globalThis.__slidesAndIce.game.scene.isActive('Planks'))) ||
      (await planksState(page)).won
    )
      break;
    // With the plus-1 machine a gap whose plank is not on the board gets one made by the machine.
    if (!(await screenOf(page, 'Planks', 'right'))) {
      await dragTo(page, 'Planks', 'raw', 'machine');
      await waitFor(page, readyAt('Planks'), 'the machine made a plank', 30000);
      await dragTo(page, 'Planks', 'out', 'gap');
    } else await dragPlank(page, 'right');
    await page.waitForTimeout(350);
  }
  await waitFor(
    page,
    () => !globalThis.__slidesAndIce.game.scene.isActive('Planks'),
    'both are over the bridge and down the slide',
    60000,
  );
}

/**
 * The plank bridge with a pattern: the question shows without a word, a plank let go beside the
 * gap goes back, a wrong plank falls back and is noticed. Piko helps one level at a time: his
 * hand shows the way, then he lays a plank himself (the wrong one here), then comes the rescue
 * or the offer of another way. Over the bridge, down the slide, on to the far bank and home.
 */
export async function plankBridge(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const bridge = await walkToBridge(page, 'planks', 'pattern-row');
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, planksReady, 'the bridge is ready for the child', 40000);
  const start = await planksState(page);
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the bridge');
  check(
    start.open.length >= 1 && start.board === start.wanted && start.arrow,
    `gaps, the planks of the board and an arrow show the question (${JSON.stringify(start)})`,
  );
  await shot(page, 'planks-1-question');

  await dragPlank(page, 'right', { beside: true });
  await page.waitForTimeout(500);
  const beside = await planksState(page);
  check(
    beside.open.length === start.open.length && beside.mistakes === 0 && beside.board === start.board,
    'a plank let go beside the gap goes back to the board and is no mistake',
  );

  await dragPlank(page, 'wrong');
  await page.waitForTimeout(150);
  check(
    await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Planks').busy),
    'a wrong plank gets a reaction at once',
  );
  await waitFor(page, planksReady, 'first mistake: the child may go on', 40000);
  const first = await planksState(page);
  check(
    first.mistakes === 1 && first.open.length === start.open.length && first.board === start.board,
    'the wrong plank is back on the board and the gap is open',
  );
  check(first.help === 1 && first.arrow, 'after the first mistake the hand shows the way, and the arrow is back');

  // Piko's try: here he takes the wrong plank (he is right only about every second time).
  await page.evaluate(() => {
    window.__random = Math.random;
    Math.random = () => 0.9;
  });
  const before = (await page.evaluate(() => window.__said)).length;
  await dragPlank(page, 'wrong');
  await page.waitForTimeout(150);
  await waitFor(page, planksReady, 'second mistake: the child may go on', 60000);
  await page.evaluate(() => (Math.random = window.__random));
  const second = await planksState(page);
  check(
    second.help === 2 && (await page.evaluate(() => window.__said)).length === before + 1,
    'after the second mistake Piko says that he tries',
  );
  check(
    second.mistakes === 2 && second.open.length === start.open.length,
    `Piko's wrong plank fell back and is not the child's mistake (${JSON.stringify(second)})`,
  );
  await shot(page, 'planks-2-piko-tried');

  await dragPlank(page, 'wrong');
  await page.waitForTimeout(150);
  await waitFor(
    page,
    () =>
      !globalThis.__slidesAndIce.game.scene.isActive('Planks') ||
      globalThis.__slidesAndIce.game.scene.getScene('Planks').won ||
      globalThis.__slidesAndIce.game.scene.getScene('Planks').busy === false,
    'third mistake: the game goes on',
    60000,
  );
  const third = await planksState(page);
  if (start.canFail) {
    check(
      third.help === 4 && third.back && third.open.length === start.open.length,
      'where there is another way, Piko offers it and lays nothing himself',
    );
  } else {
    check(
      third.help === 3 && third.open.length === start.open.length - 1,
      'with no other way, the right plank goes into the gap by itself',
    );
  }
  await shot(page, 'planks-3-last-help');
  await playPlanks(page);
  await passIceCream(page);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase !== 'reward',
    'the map is back',
  );
  const after = await page.evaluate((bridge) => {
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
    const e = m.mission.edges.find((x) => x.id === bridge);
    return {
      open: m.round.solved.has(e.obstacle.taskId),
      at: m.round.at,
      ends: [e.from, e.to],
      result: m.round.results.at(-1),
    };
  }, bridge);
  check(
    after.open && after.ends.includes(after.at),
    `the bridge is whole and the child is on its far side (${JSON.stringify(after)})`,
  );
  const stands = await page.evaluate(() => {
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
    const node = m.byId[m.round.at];
    return {
      phase: m.round.phase,
      away: Math.hypot(m.child.x - node.x * 170, m.child.y - node.y * 170),
      seen: m.cameras.main.worldView.contains(m.child.x, m.child.y),
    };
  });
  if (stands.phase === 'map')
    check(
      stands.away > 40 && stands.seen,
      `after the slide the child stands past the bridge on the way, not on a place (${Math.round(stands.away)} px from the next place)`,
    );
  check(
    after.result.solved && after.result.mistakes === 3 && after.result.taskType === 'pattern-row',
    `the round knows: solved after three mistakes (${JSON.stringify(after.result)})`,
  );
  await page.waitForTimeout(1200);
  await shot(page, 'planks-4-far-bank');
  await playHome(page, 'after the bridge');
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('slides-and-ice.learner.x')).history);
  check(
    history.some((h) => h.taskType === 'pattern-row' || h.type === 'pattern-row' || h.skill === 'pattern'),
    `the learner model keeps the bridge (${JSON.stringify(history).slice(0, 300)})`,
  );
  await finish(page, errors);
}

/** The plank bridge with numbers in order: the planks show amounts, and the child lays the missing number. */
export async function numberBridge(browser, url) {
  // A child that counts well: number rows open when counting is at level 2.
  const skill = (level) => ({ level, attempts: 6, successes: 6, recent: [], fails: 0, eased: false, review: null });
  const { page, errors, tap } = await openPage(browser, url, {
    rounds: 12,
    skills: { count: skill(2), 'number-sequence': skill(2) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToBridge(page, 'planks', 'number-row');
  await waitFor(page, planksReady, 'the bridge is ready for the child', 40000);
  const start = await planksState(page);
  check(start.type === 'number-row' && start.open.length >= 1, 'numbers are missing on the bridge');
  await shot(page, 'planks-5-numbers');
  await playPlanks(page);
  const result = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').round.results.at(-1));
  check(
    result.solved && result.mistakes === 0 && result.maxHelp === 0,
    `laid right at once, without help (${JSON.stringify(result)})`,
  );
  await finish(page, errors);
}
