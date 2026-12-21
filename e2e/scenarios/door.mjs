/**
 * The automatic door, and Piko's help there.
 */
import { check, finish, gameShows, openPage, pagesShow, shot, tapHome, waitFor } from '../lib/page.mjs';
import { passIceCream, playHome, tapPlace } from '../lib/map.mjs';

export const doorReady = () => {
  const g = globalThis.__slidesAndIce.game;
  return g.scene.isActive('Door') && g.scene.getScene('Door').busy === false;
};
export const doorState = (page) =>
  page.evaluate(() => {
    const d = globalThis.__slidesAndIce.game.scene.getScene('Door');
    return {
      ...d.door,
      start: d.door.start,
      free: d.free.length,
      shown: d.shown.filter((b) => b.alpha === 1).length,
      digit: d.digit?.text ?? null,
      hidden: d.show.hidden,
      tube: d.task.params.tube,
      type: d.task.type,
    };
  });

/**
 * Drags one ball from the basket into the slot, the way a finger does, and makes sure it went in.
 * On a busy test machine a drag can be lost (the ball was still rolling back to the basket when
 * the finger came): then the finger tries again, as a child would. Without that check a lost
 * ball turned "one too many" into exactly right, and the door opened where a test wanted a mistake.
 */
export async function throwBall(page) {
  const inside = () => page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Door').inside.length);
  const before = await inside();
  for (let attempt = 0; attempt < 3; attempt++) {
    const [from, to] = await page.evaluate(() => {
      const d = globalThis.__slidesAndIce.game.scene.getScene('Door');
      return [d.screenOf('ball'), d.screenOf('slot')];
    });
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, from.y - 60, { steps: 3 });
    await page.mouse.move(to.x, to.y - 8, { steps: 3 });
    await page.mouse.up();
    if ((await inside()) > before) return;
    await page.waitForTimeout(400);
  }
  throw new Error('a ball does not go into the machine');
}

export async function pressButton(page) {
  const at = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Door').screenOf('button'));
  await page.mouse.click(at.x, at.y);
}

/**
 * Plays the automatic door that is on. With `wrongFirst` the child first throws in one ball too
 * many and sees the balls come back; then it throws in the right amount and the door opens.
 */
export async function playDoor(page, { wrongFirst = false } = {}) {
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  const start = await doorState(page);
  const need = start.target - start.inside;
  check(need >= 1 && start.basket > need, `the basket holds more balls than needed (${start.basket} for ${need})`);
  if (wrongFirst) {
    for (let i = 0; i < need + 1; i++) await throwBall(page);
    check(
      (await doorState(page)).inside === start.inside + need + 1,
      'one ball too many is in the machine: nothing stops at the right amount',
    );
    await pressButton(page);
    await page.waitForTimeout(100);
    check(
      await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Door').busy),
      'a wrong answer gets a reaction at once',
    );
    await waitFor(page, doorReady, 'the balls are back in the basket', 40000);
    const again = await doorState(page);
    check(!again.open && again.mistakes === 1, 'the door stays closed after a wrong answer');
    check(
      again.inside === start.inside && again.basket === start.basket && again.free === start.basket,
      `the machine and the basket are as at the start (${again.inside} inside, ${again.free} in the basket)`,
    );
  }
  for (let i = 0; i < need; i++) await throwBall(page);
  await pressButton(page);
  await waitFor(
    page,
    () => !globalThis.__slidesAndIce.game.scene.isActive('Door'),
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
  return start;
}

/**
 * Starts the round over with one whose first village (the first stop on every way) is a ball
 * automat: for the scenarios about the ball automat. Call right after the game shows.
 */
export async function doorRound(page) {
  const ok = await page.evaluate(() => {
    const { app, game } = globalThis.__slidesAndIce;
    const make = app.newMission.bind(app);
    for (let seed = 1; seed < 400; seed++) {
      const m = make(seed);
      const way = m.edges.find((e) => e.from === m.start && m.nodes.find((n) => n.id === e.to).type === 'village');
      const first = m.nodes.find((n) => n.id === way.to);
      if (!first.obstacles.every((o) => o.kind === 'door')) continue;
      globalThis.__newMission = app.newMission;
      app.newMission = () => make(seed);
      game.scene.getScene('Map').scene.restart();
      return true;
    }
    return false;
  });
  check(ok, 'a round whose first village is a ball automat exists');
  await page.waitForTimeout(300);
  await page.evaluate(() => (globalThis.__slidesAndIce.app.newMission = globalThis.__newMission));
}

export const helpLevel = (page) =>
  page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Door').help.level);

/** One wrong answer: one ball too many, the button, and wait until the child may go on (after Piko's help). */
export async function answerWrong(page, what) {
  const d = await doorState(page);
  const need = d.target - d.inside;
  // After Piko's try or with balls inside already: add until it is one too many (or empty-handed when it is right now).
  for (let i = 0; i < Math.max(1, need + 1); i++) await throwBall(page);
  await pressButton(page);
  await page.waitForTimeout(150);
  await waitFor(page, doorReady, `${what}: the child may go on`, 60000);
}

/**
 * Piko's help in a round with no other way: after the first mistake his hand shows the steps,
 * after the second he tries himself and counts aloud (and is wrong here), after the third the
 * right amount rolls in and the child only presses the button.
 */
export async function pikoHelpsAtTheDoor(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await doorRound(page);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  await tapPlace(page, await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').mission.goal));
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  check((await helpLevel(page)) === 0, 'no help at the start');
  check(
    !(await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Door').help.canFail)),
    'a first round has no other way',
  );
  const start = await doorState(page);

  await answerWrong(page, 'first mistake');
  check((await helpLevel(page)) === 1, 'after the first mistake the hand shows the steps');
  check((await doorState(page)).inside === start.inside, 'the hand throws nothing in');

  // A first round may give a door with balls inside from the start: then the second mistake
  // brings Piko's question about them (see ballsAlreadyInside), and his try comes one mistake later.
  const reminded = start.start > 0;
  if (reminded) {
    await answerWrong(page, 'second mistake, Piko asks about the balls inside');
    check((await helpLevel(page)) === 1, 'Piko asks about the balls inside instead of having a try');
  }

  // Piko's try: here he is one off (he is right only about every second time).
  await page.evaluate(() => {
    window.__random = Math.random;
    Math.random = () => 0.9;
  });
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await answerWrong(page, 'the mistake before the try');
  await page.evaluate(() => (Math.random = window.__random));
  check((await helpLevel(page)) === 2, 'after the second mistake (the third with balls inside) Piko tries himself');
  const tried = await doorState(page);
  const thrown = tried.inside - start.inside;
  const need = start.target - start.inside;
  check(thrown >= 1 && Math.abs(thrown - need) === 1, `Piko threw ${thrown} for ${need}: one off`);
  const words = (await page.evaluate(() => window.__said)).slice(saidBefore);
  check(words.length === thrown + 1, `Piko says that he tries and counts every ball aloud (${words.join(' / ')})`);
  check(!tried.open, 'Piko does not press the button');
  check(
    await page.evaluate(() => !!globalThis.__slidesAndIce.game.scene.getScene('Door').pointer),
    'a hand points at the button',
  );
  await shot(page, 'help-2-piko-tried');

  // The child trusts Piko and presses: not right. Now the right amount rolls in by itself.
  await pressButton(page);
  await page.waitForTimeout(150);
  await waitFor(page, doorReady, 'third mistake: the child may go on', 60000);
  check((await helpLevel(page)) === 3, 'after the third mistake comes the rescue');
  const rescued = await doorState(page);
  check(
    rescued.inside === rescued.target && !rescued.open,
    'the right amount is in the machine, the door still closed',
  );
  check(await page.evaluate(() => !!globalThis.__slidesAndIce.game.scene.getScene('Door').blink), 'the button blinks');
  await shot(page, 'help-3-rescue');
  await pressButton(page);
  await passIceCream(page);
  await playHome(page, 'through the door and home', { shop: false });
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'end',
    'through the door and home',
    90000,
  );
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('slides-and-ice.learner.x')).history);
  check(
    history.length === 2 && history[0].solved && history[0].mistakes === (reminded ? 4 : 3) && history[0].maxHelp === 3,
    `the learner model knows it was the rescue (${JSON.stringify(history)})`,
  );
  await finish(page, errors);
}

/** After a pause without a move, Piko's hand shows the steps by itself. */
export async function pikoHelpsAfterAPause(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await doorRound(page);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  await tapPlace(page, await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').mission.goal));
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  await page.waitForTimeout(3000);
  check((await helpLevel(page)) === 0, 'no help in the first seconds');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Door').help.level === 1,
    'the hand comes after a pause',
    30000,
  );
  await page.waitForTimeout(1100);
  await shot(page, 'help-1-hand');
  await waitFor(page, doorReady, 'the child may go on after the hand', 30000);
  const d = await doorState(page);
  check(d.inside === d.start && d.mistakes === 0, 'a pause is not a mistake and throws nothing in');
  await tapHome(page, false);
  await waitFor(page, pagesShow, 'back on the landing page');
  check(
    (await page.evaluate(() => JSON.parse(localStorage.getItem('slides-and-ice.learner.x')).history.length)) === 0,
    'a round that was left is not recorded',
  );
  await finish(page, errors);
}
