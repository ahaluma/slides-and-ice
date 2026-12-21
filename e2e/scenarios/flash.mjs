/**
 * The flash window.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { passIceCream, playHome, tapPlace } from '../lib/map.mjs';

const flashReady = () => {
  const g = globalThis.__slidesAndIce.game;
  return g.scene.isActive('Flash') && g.scene.getScene('Flash').busy === false && !g.scene.getScene('Flash').resting;
};
const flashState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Flash');
    return {
      ...s.flash,
      flap: s.flapOpen,
      help: s.help.level,
      arrow: !!s.arrow,
      params: s.task.params,
      type: s.task.type,
    };
  });
const tapFlash = async (page, what) => {
  const at = await page.evaluate((w) => globalThis.__slidesAndIce.game.scene.getScene('Flash').screenOf(w), what);
  await page.mouse.click(at.x, at.y);
};

/** Plays the flash window that is on. With `wrongFirst` the child first taps a wrong cup. */
export async function playFlash(page, { wrongFirst = false } = {}) {
  await waitFor(page, flashReady, 'the flash window is ready for the child', 40000);
  if (wrongFirst) {
    await tapFlash(page, 'wrong');
    await waitFor(page, flashReady, 'the wrong cup is back', 40000);
  }
  await tapFlash(page, 'right');
  await waitFor(
    page,
    () => !globalThis.__slidesAndIce.game.scene.isActive('Flash'),
    'through the door and onto the slide',
    60000,
  );
  await passIceCream(page);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.isActive('Map'),
    'down the slide and back on the map',
    60000,
  );
}

/**
 * The flash window on a phone: the window shows the balls and closes, nobody speaks, the cups
 * stand apart. A wrong cup pairs up with the balls and goes back, and the cups rest for a
 * moment; a tap during the rest does nothing. The eye opens the window again. After the mistake
 * Piko's hand shows the steps; then the right cup opens the door.
 */
export async function flashWindow(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 4,
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const found = await page.evaluate(() => {
    const { app, game } = globalThis.__slidesAndIce;
    const make = app.newMission.bind(app);
    for (let seed = 1; seed < 400; seed++) {
      const m = make(seed);
      // The flash window in the first village, the first stop on every way.
      const way = m.edges.find((e) => e.from === m.start && m.nodes.find((n) => n.id === e.to).type === 'village');
      if (!m.nodes.find((n) => n.id === way.to).obstacles.some((o) => o.kind === 'flash')) continue;
      globalThis.__newMission = app.newMission;
      app.newMission = () => make(seed);
      game.scene.getScene('Map').scene.restart();
      return true;
    }
    return false;
  });
  check(found, 'a first round with the flash window exists');
  await page.waitForTimeout(300);
  await page.evaluate(() => (globalThis.__slidesAndIce.app.newMission = globalThis.__newMission));
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await tapPlace(page, await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').mission.goal));
  await waitFor(
    page,
    () =>
      globalThis.__slidesAndIce.game.scene.isActive('Flash') &&
      globalThis.__slidesAndIce.game.scene.getScene('Flash').flapOpen,
    'the window shows its balls',
    40000,
  );
  await page.waitForTimeout(350);
  await shot(page, 'flash-1-window-open');
  await waitFor(page, flashReady, 'the flash window is ready for the child', 40000);
  const start = await flashState(page);
  check(!start.flap, 'the flap is closed when the child may choose');
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the flash window');
  check(start.arrow, 'an arrow points at the cups');
  check(start.params.cups.amounts.length === 3, 'three cups');
  await shot(page, 'flash-2-cups');
  // The eye opens the window again; looking is no mistake.
  await tapFlash(page, 'eye');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Flash').flapOpen,
    'the eye opens the window',
    5000,
  );
  await waitFor(page, flashReady, 'the window is closed again', 20000);
  const looked = await flashState(page);
  check(looked.looks === 1 && looked.mistakes === 0, 'looking again is counted as a look, not a mistake');
  // A wrong cup: pairs up, wobbles, goes back.
  await tapFlash(page, 'wrong');
  await page.waitForTimeout(1500);
  await shot(page, 'flash-3-wrong-cup');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Flash').resting,
    'the cups rest after a mistake',
    20000,
  );
  await shot(page, 'flash-4-cups-rest');
  await tapFlash(page, 'right');
  await page.waitForTimeout(200);
  check(!(await flashState(page)).open, 'a tap during the rest does nothing');
  await waitFor(page, flashReady, 'the child may go on after the hand', 40000);
  const after = await flashState(page);
  check(after.mistakes === 1 && !after.open, 'one mistake, the door is still closed');
  check(after.help === 1, 'after the mistake the hand shows the steps');
  await tapFlash(page, 'right');
  await page.waitForTimeout(1300);
  await shot(page, 'flash-5-right-cup');
  await passIceCream(page);
  // Every village is closed: the island and the last village come on the short way.
  await playHome(page, 'through the door and home', { shop: false });
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'end',
    'through the door and home',
    90000,
  );
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('slides-and-ice.learner.x')).history);
  check(
    history.length >= 2 && history[0].skill === 'subitize' && history[0].solved && history[0].mistakes === 1,
    `the learner model knows (${JSON.stringify(history)})`,
  );
  await finish(page, errors);
}

/**
 * The flash window on its hardest level: the cups show fingers. Two wrong cups bring Piko, who
 * opens the window and counts the balls aloud; the window stays open and the child picks.
 */
export async function flashHarder(browser, url) {
  const skill = (level) => ({ level, attempts: 8, successes: 8, recent: [], fails: 0, eased: false, review: null });
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 5,
    rounds: 3,
    skills: { subitize: skill(3), count: skill(3) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map')?.round?.phase === 'map',
    'the first greeting ends',
    30000,
  );
  const found = await page.evaluate(() => {
    const { app } = globalThis.__slidesAndIce;
    for (let s = 1; s < 4000; s++) {
      const m = app.newMission(s);
      const node = m.nodes.find(
        (n) =>
          n.obstacles?.some((o) => m.tasks[o.taskId].obstacle === 'flash' && m.tasks[o.taskId].difficulty === 3) &&
          m.edges.some((e) => !e.obstacle && [e.from, e.to].includes(m.start) && [e.from, e.to].includes(n.id)),
      );
      if (node) return { seed: s, place: node.id };
    }
    return null;
  });
  check(found, 'some round has a hard flash window next to the start');
  await page.evaluate((seed) => {
    globalThis.__slidesAndIce.director.clear();
    globalThis.__slidesAndIce.game.scene.start('Map', { seed });
  }, found.seed);
  await page.waitForTimeout(300);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map')?.round?.phase === 'map',
    'the greeting ends',
    40000,
  );
  await tapPlace(page, found.place);
  await waitFor(page, flashReady, 'the flash window is ready', 40000);
  const start = await flashState(page);
  check(start.params.cups.look === 'fingers', `the cups show fingers (${start.params.cups.look})`);
  check(
    start.params.cups.amounts.some((n) => Math.abs(n - start.target) === 1),
    'one cup is a neighbour of the right amount',
  );
  await shot(page, 'flash-6-fingers');
  for (const what of ['first', 'second']) {
    await tapFlash(page, 'wrong');
    await page.waitForTimeout(300);
    await waitFor(page, flashReady, `${what} mistake: the child may go on`, 60000);
  }
  const helped = await flashState(page);
  check(helped.help === 2, `after the second mistake Piko counts (help ${helped.help})`);
  check(helped.flap, 'the window stays open after Piko counted');
  const counted = (await page.evaluate(() => window.__said)).slice(-start.target);
  check(counted.length === start.target, `Piko counted the balls aloud (${counted.join(' / ')})`);
  await shot(page, 'flash-7-piko-counted');
  await tapFlash(page, 'right');
  await waitFor(page, () => !globalThis.__slidesAndIce.game.scene.isActive('Flash'), 'through the door', 60000);
  await finish(page, errors);
}
