/**
 * Whole rounds on the map, and taking another way.
 */
import { check, finish, gameShows, openPage, pagesShow, shot, tapHome, waitFor } from '../lib/page.mjs';
import { passIceCream, phaseIs, playHome, playOnTheWay, playShop, tapNext, tapPlace } from '../lib/map.mjs';
import { answerWrong, doorReady, doorRound, doorState, helpLevel, playDoor, pressButton, throwBall } from './door.mjs';

/**
 * A child's first round: nothing is said and nothing points, the shop invites by blinking.
 * The child taps the shop and comes to the automatic door. One wrong answer, then the right one,
 * down the slide and on to the shop: the smallest card gives ice cream too. Then the next round.
 */
export async function firstRoundOnTheMap(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await doorRound(page);
  check(await phaseIs(page, 'intro'), 'the round starts with the greeting');
  const first = await page.evaluate(() => {
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
    return { nodes: m.mission.nodes.length, goal: m.mission.goal, seed: m.mission.seed };
  });
  // A tap during the greeting does nothing: the child cannot walk off while Piko talks.
  await tapPlace(page, first.goal);
  check(await phaseIs(page, 'intro'), 'a tap during the greeting is ignored');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  check(
    !(await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').signs.length)),
    'no hand and no instruction: the shop invites by itself',
  );
  check(
    (await page.evaluate(() => window.__said)).length === 0,
    `nothing is said at the start, not even a hello (${(await page.evaluate(() => window.__said)).join(' | ')})`,
  );
  // The child taps home right away: the way is closed at the village, so the walk stops there.
  await tapPlace(page, first.goal);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase !== 'map',
    'the child walks',
  );
  // The walk ends at the village: the close-up of the automatic door opens.
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  const door = await doorState(page);
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the door');
  check(
    door.digit ? door.digit === String(door.target) : door.shown === door.target,
    `the display shows the question without sound (${door.type})`,
  );
  check(
    await page.evaluate(() => !!globalThis.__slidesAndIce.game.scene.getScene('Door').arrow),
    'an arrow points at the slot',
  );
  await shot(page, 'door-1-question');
  // The way back is there from the start. Looking and leaving is no try: nothing is recorded.
  const back = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Door').screenOf('back'));
  check(back && back.x > 0 && back.y > 0, 'every close-up has a way back to the map');
  await page.mouse.click(back.x, back.y);
  await waitFor(
    page,
    () =>
      !globalThis.__slidesAndIce.game.scene.isActive('Door') &&
      globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    'back on the map',
    30000,
  );
  check(
    (await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').round.results.length)) === 0,
    'looking at the door and going back is not counted as a try',
  );
  await tapPlace(page, first.goal);
  await waitFor(page, doorReady, 'the door is ready again', 40000);
  // A ball let go beside the slot rolls back: nothing is thrown in by accident.
  const miss = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Door').screenOf('ball'));
  await page.mouse.move(miss.x, miss.y);
  await page.mouse.down();
  await page.mouse.move(miss.x - 120, miss.y - 160, { steps: 3 });
  await page.mouse.up();
  check((await doorState(page)).inside === door.inside, 'a ball let go beside the slot is not thrown in');
  await page.waitForTimeout(400);
  await playDoor(page, { wrongFirst: true });
  await passIceCream(page);
  // Every village is closed: the second and last village comes on the way.
  await playHome(page, 'first round', { shop: false });
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'end',
    'the child comes to the ice-cream shop',
    60000,
  );
  const home = await page.evaluate(() => {
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
    const goal = m.byId[m.mission.goal];
    const learner = JSON.parse(localStorage.getItem('slides-and-ice.learner.x'));
    return {
      far: Math.hypot(m.child.x - goal.x * 170, m.child.y - goal.y * 170),
      open: m.round.solved.size,
      stored: learner.missionsCompleted,
      history: learner.history,
    };
  });
  check(home.far < 140, `the child stands at the shop (${Math.round(home.far)} px away)`);
  check(home.open >= 1, 'the door on the way is open');
  check(home.stored === 1, `the round is counted, stored: ${home.stored}`);
  check(
    home.history.length === 2 && home.history[0].solved && home.history[0].mistakes === 1,
    `the learner model knows: two tasks, the first solved after one wrong answer (${JSON.stringify(home.history)})`,
  );
  // The smaller card gives ice cream too: nobody goes away empty.
  await playShop(page, { pick: 'smallest' });
  await tapNext(page);
  await waitFor(
    page,
    () => {
      const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
      return m.round.phase === 'intro' || m.round.phase === 'map';
    },
    'a new round starts',
  );
  const second = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').mission.seed);
  check(second !== first.seed, 'the next round is a new one');
  check(
    !(await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Hud').next)),
    'the next button is gone',
  );
  await playHome(page, 'second round');
  check(
    (await page.evaluate(() => JSON.parse(localStorage.getItem('slides-and-ice.learner.x')).missionsCompleted)) === 2,
    'the second round is counted',
  );
  await tapHome(page, false);
  await waitFor(page, pagesShow, 'back on the landing page');
  await finish(page, errors);
}

/** A big round with detours and a bridge: every tap leads on, the camera keeps the child in view. */
export async function bigRoundOnTheMap(browser, url) {
  // After twelve rounds the way holds four tasks: with the fork, the playground, the signpost and
  // the shop at least seven places, nine with a detour.
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, age: 5 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const { size, places } = await page.evaluate(() => {
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map').mission;
    return { size: m.size, places: m.nodes.length };
  });
  // Every village is closed: four tasks on the way.
  check(size === 4 && places >= 7, `a child of 5 with 12 rounds gets a big round (${size} tasks, ${places} places)`);
  const taps = await playHome(page, 'big round');
  check(taps >= 2, `a big round needs several taps (${taps})`);
  const seen = await page.evaluate(() => {
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
    const v = m.cameras.main.worldView;
    return { child: v.contains(m.child.x, m.child.y), all: m.round.solved.size, zoom: m.cameras.main.zoom };
  });
  check(seen.child, 'the child is on the screen at the end');
  check(seen.zoom >= 0.5, `the map is never shrunk below finger size (zoom ${seen.zoom})`);
  await finish(page, errors);
}

/**
 * A big round on a phone held upright: the way runs from the start at the top to the shop at the bottom.
 * Turned, the map lies from left to right, and back again; then the round is played home.
 */
export async function uprightRound(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    rounds: 12,
    age: 5,
    viewport: { width: 390, height: 844 },
    phone: true,
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  for (const upright of [true, false, true]) {
    await page.setViewportSize(upright ? { width: 390, height: 844 } : { width: 844, height: 390 });
    await waitFor(
      page,
      `() => globalThis.__slidesAndIce.game.scene.getScene('Map').upright === ${upright}`,
      'the map takes the shape of the screen',
    );
    const { start, goal, child, seen } = await page.evaluate(() => {
      const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
      const at = (id) => m.screenOf(id);
      return {
        start: at(m.mission.start),
        goal: at(m.mission.goal),
        child: Math.hypot(m.child.x - m.byId.start.x * 170, m.child.y - m.byId.start.y * 170),
        seen: !m.follows,
      };
    });
    check(child < 2, `the child still stands at the start (${Math.round(child)} px away)`);
    if (upright) {
      check(goal.y - start.y > 400, 'held upright, the shop lies far below the start');
      check(Math.abs(goal.x - start.x) < 80, 'and the way runs straight down');
      check(seen && start.y > 0 && goal.y < 844, 'both are on the screen at once');
    } else check(goal.x - start.x > 400, 'in landscape the shop lies far to the right of the start');
  }
  await shot(page, 'upright-round');
  await playHome(page, 'upright round');
  await finish(page, errors);
}

/**
 * A door that has a way around it: Piko never solves it. After his try he offers the other way;
 * the child goes back to the map, where the hand shows that way, and comes home on it.
 */
export async function anotherWay(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  // A round whose first choice has a village with a door on its short way.
  const found = await page.evaluate(() => {
    const { app, game } = globalThis.__slidesAndIce;
    const make = app.newMission.bind(app);
    for (let seed = 1; seed < 400; seed++) {
      const m = make(seed);
      const first = m.choices[0];
      if (!first || m.tasks[first.short.taskId]?.obstacle !== 'door') continue;
      app.newMission = () => make(seed);
      game.scene.getScene('Map').scene.restart();
      return { seed, task: first.short.taskId };
    }
    return null;
  });
  check(found, 'a round with a door at a choice exists');
  await waitFor(
    page,
    () =>
      globalThis.__slidesAndIce.game.scene.getScene('Map').mission.seed !== undefined &&
      globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    'the chosen round starts',
    40000,
  );
  await page.evaluate(() => delete globalThis.__slidesAndIce.app.newMission);
  // Walk towards the door of the short way, solving what lies before it.
  let atDoor = false;
  for (let taps = 0; taps < 12 && !atDoor; taps++) {
    await waitFor(
      page,
      () =>
        globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map' ||
        [
          'Door',
          'Flash',
          'Funnels',
          'Sorter',
          'Scale',
          'Lockers',
          'Change',
          'Gate',
          'Knock',
          'Plugs',
          'Train',
          'Lift',
          'Eggs',
          'Jars',
          'Planks',
          'Seesaw',
          'Slope',
          'Stones',
          'Plan',
          'Wings',
          'Balls',
          'Stairs',
          'Board',
          'Pier',
        ].some((k) => globalThis.__slidesAndIce.game.scene.isActive(k)),
      'on the way to the choice',
      40000,
    );
    if (
      !(await page.evaluate(() => globalThis.__slidesAndIce.game.scene.isActive('Door'))) &&
      (await playOnTheWay(page))
    )
      continue;
    if (await page.evaluate(() => globalThis.__slidesAndIce.game.scene.isActive('Door'))) {
      await waitFor(page, doorReady, 'the door is ready', 40000);
      atDoor = await page.evaluate(
        (id) => globalThis.__slidesAndIce.game.scene.getScene('Door').task.id === id,
        found.task,
      );
      if (!atDoor) await playDoor(page);
      continue;
    }
    const target = await page.evaluate((id) => {
      const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
      return m.mission.nodes.find((n) => n.obstacles?.some((o) => o.taskId === id)).id;
    }, found.task);
    await tapPlace(page, target);
    await page.waitForTimeout(300);
  }
  check(atDoor, 'the child stands at the door of the short way');
  check(
    await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Door').help.canFail),
    'this door has a way around it',
  );
  await answerWrong(page, 'first mistake');
  // With balls inside from the start, the second mistake brings Piko's question first.
  if ((await doorState(page)).start > 0) await answerWrong(page, 'Piko asks about the balls inside');
  await answerWrong(page, 'second mistake');
  check((await helpLevel(page)) === 2, 'Piko tried');
  // Whatever Piko threw, the child makes it wrong and presses.
  const d = await doorState(page);
  if (d.inside === d.target) await throwBall(page);
  await pressButton(page);
  await page.waitForTimeout(150);
  await waitFor(page, doorReady, 'third mistake: the child may go on', 60000);
  check((await helpLevel(page)) === 4, 'Piko does not solve it: he offers the other way');
  const after = await doorState(page);
  check(!after.open && after.inside !== after.target, 'nothing was solved for the child');
  const back = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Door').screenOf('back'));
  await page.waitForTimeout(500);
  await shot(page, 'help-4-other-way');
  await page.mouse.click(back.x, back.y);
  await waitFor(
    page,
    () =>
      !globalThis.__slidesAndIce.game.scene.isActive('Door') &&
      globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    'back on the map',
    30000,
  );
  const map = await page.evaluate((id) => {
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
    return { closed: !m.round.solved.has(id), hand: m.signs.some((s) => s.isHand), result: m.round.results.at(-1) };
  }, found.task);
  check(map.closed, 'the door stays closed');
  check(map.hand, 'the hand shows the other way');
  await shot(page, 'help-4-map');
  check(
    map.result.solved === false && map.result.maxHelp === 4,
    `the try is kept as not solved (${JSON.stringify(map.result)})`,
  );
  await finish(page, errors);
}

/**
 * Some balls are in the machine from the start. After the second wrong answer Piko asks whether
 * they were counted too, and only after the third he has a try himself.
 */
export async function ballsAlreadyInside(browser, url) {
  const skill = (level) => ({ level, attempts: 6, successes: 6, recent: [], fails: 0, eased: false, review: null });
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, skills: { count: skill(2) } });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map')?.round?.phase === 'map',
    'the first greeting ends',
    30000,
  );
  // A round whose first door on the way holds balls already.
  const found = await page.evaluate(() => {
    const { app } = globalThis.__slidesAndIce;
    for (let s = 1; s < 4000; s++) {
      const m = app.newMission(s);
      const node = m.nodes.find(
        (n) =>
          n.obstacles?.some((o) => m.tasks[o.taskId].type === 'complete-amount') &&
          m.edges.some((e) => !e.obstacle && [e.from, e.to].includes(m.start) && [e.from, e.to].includes(n.id)),
      );
      if (node) return { seed: s, place: node.id };
    }
    return null;
  });
  check(found, 'some round has a door with balls already inside next to the start');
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
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  const start = await doorState(page);
  check(
    start.type === 'complete-amount' && start.start > 0,
    `balls are inside from the start (${JSON.stringify(start)})`,
  );
  const said = () => page.evaluate(() => window.__said.slice());
  const asked = (lines) => lines.filter((l) => l.includes('schon drin'));

  await answerWrong(page, 'first mistake');
  check((await helpLevel(page)) === 1, 'after the first mistake the hand shows the steps');
  check(asked(await said()).length === 0, 'Piko does not ask after the first mistake');

  await answerWrong(page, 'second mistake');
  const lines = asked(await said());
  check(
    lines.length === 1,
    `after the second mistake Piko asks about the balls inside (${JSON.stringify((await said()).slice(-3))})`,
  );
  check(
    start.start === 1 ? lines[0].toLowerCase().includes('eine kugel') : lines[0].includes('Kugeln'),
    `the line names how many are inside (${lines[0]})`,
  );
  check((await helpLevel(page)) === 1, 'Piko asks instead of having a try');
  check((await doorState(page)).inside === start.start, 'the balls from the start are still inside');
  await shot(page, 'already-1-piko-asks');

  await answerWrong(page, 'third mistake');
  check((await helpLevel(page)) >= 2, 'after the third mistake the help goes on');
  check(asked(await said()).length === 1, 'Piko asks only once');
  await finish(page, errors);
}
