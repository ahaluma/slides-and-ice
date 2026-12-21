/**
 * The change automat.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { passIceCream, tapPlace } from '../lib/map.mjs';
import { skillAt } from '../lib/closeup.mjs';

const changeReady = () => {
  const g = globalThis.__slidesAndIce.game;
  return g.scene.isActive('Change') && g.scene.getScene('Change').busy === false && !g.scene.getScene('Change').resting;
};
const changeState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Change');
    return {
      target: s.change.target,
      inside: s.change.inside,
      mistakes: s.change.mistakes,
      open: s.change.open,
      inFrame: s.inFrame(),
      help: s.help.level,
      arrow: !!s.arrow,
      dots: s.dotsShown,
      params: s.task.params,
    };
  });

/** Drags a piece ('rod' or 'one' from the shelf) onto the slot. */
async function changeOne(page, kind) {
  const [a, b] = await page.evaluate((k) => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Change');
    return [s.screenOf(k), s.screenOf('slot')];
  }, kind);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, Math.min(a.y, b.y) - 20, { steps: 3 });
  await page.mouse.move(b.x, b.y, { steps: 3 });
  await page.mouse.up();
  await page.waitForTimeout(350);
}
const tapChange = async (page, what) => {
  const at = await page.evaluate((w) => globalThis.__slidesAndIce.game.scene.getScene('Change').screenOf(w), what);
  await page.mouse.click(at.x, at.y);
};

/** Puts in rods and singles for `n` and presses the button. */
async function fillChange(page, n) {
  for (let i = 0; i < Math.floor(n / 5); i++) await changeOne(page, 'rod');
  for (let i = 0; i < n % 5; i++) await changeOne(page, 'one');
}

/** Plays the change automat that is on. */
export async function playChange(page) {
  await waitFor(page, changeReady, 'the change automat is ready for the child', 40000);
  const s = await changeState(page);
  await fillChange(page, s.target);
  await tapChange(page, 'button');
  await waitFor(
    page,
    () => !globalThis.__slidesAndIce.game.scene.isActive('Change'),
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

/** Starts a round whose place next to the start has the change automat at `level`, and walks there. */
async function walkToChange(page, level) {
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map')?.round?.phase === 'map',
    'the first greeting ends',
    30000,
  );
  const found = await page.evaluate((level) => {
    const { app } = globalThis.__slidesAndIce;
    for (let s = 1; s < 4000; s++) {
      const m = app.newMission(s);
      const node = m.nodes.find(
        (n) =>
          n.obstacles?.some((o) => m.tasks[o.taskId].obstacle === 'change' && m.tasks[o.taskId].difficulty === level) &&
          m.edges.some((e) => !e.obstacle && [e.from, e.to].includes(m.start) && [e.from, e.to].includes(n.id)),
      );
      if (node) return { seed: s, place: node.id };
    }
    return null;
  }, level);
  check(found, `some round has a change automat on level ${level} next to the start`);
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
  await waitFor(page, changeReady, 'the change automat is ready', 40000);
}

/**
 * The change automat on a phone, age 5, level 1: digit and dots, rods and singles on the shelf.
 * A rod fills a row of the frame; a single tapped in the frame comes out again. Too few: the wanted
 * cells light up, all goes back, the pieces rest. The hand shows a rod; rod and singles open the door.
 */
export async function changeMachine(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 5,
    rounds: 1,
    skills: { count: skillAt(3), subitize: skillAt(2), complete: skillAt(2), 'match-sets': skillAt(3) },
  }); // five and ten need the same amount at level 3
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToChange(page, 1);
  const start = await changeState(page);
  check(
    start.dots && start.arrow && [6, 7].includes(start.target),
    `6 or 7 with dots, an arrow at the slot (${start.target})`,
  );
  check(start.params.ones < start.target, 'not enough singles without a rod');
  await shot(page, 'change-1-start');
  await changeOne(page, 'rod');
  check((await changeState(page)).inFrame === 5, 'a rod is five');
  await changeOne(page, 'one');
  const one = (await changeState(page)).inside.find((id) => id.startsWith('o'));
  await shot(page, 'change-2-rod-and-one');
  await tapChange(page, `piece:${one}`);
  await page.waitForTimeout(350);
  check((await changeState(page)).inFrame === 5, 'a tapped ball comes out again');
  await tapChange(page, 'button');
  await page.waitForTimeout(700);
  await shot(page, 'change-3-too-few');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Change').resting,
    'the pieces rest after a wrong amount',
    20000,
  );
  await changeOne(page, 'rod');
  check((await changeState(page)).inFrame === 0, 'a drag during the rest does nothing');
  await waitFor(page, changeReady, 'the child may go on after the hand', 40000);
  const after = await changeState(page);
  check(
    after.mistakes === 1 && after.help === 1 && after.inFrame === 0,
    'one mistake, the frame is empty, the hand showed the way',
  );
  await fillChange(page, after.target);
  await shot(page, 'change-4-right');
  await tapChange(page, 'button');
  await waitFor(
    page,
    () => !globalThis.__slidesAndIce.game.scene.isActive('Change'),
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
  const results = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').round.results);
  check(
    results.some((r) => r.skill === 'five-frame' && r.solved && r.mistakes === 1),
    `the round knows (${JSON.stringify(results)})`,
  );
  await finish(page, errors);
}

/** Level 2: the digit alone; ten needs both rods, and an eleventh ball does not fit. */
export async function changeDigits(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 6,
    rounds: 3,
    skills: { count: skillAt(3), subitize: skillAt(3), complete: skillAt(3), 'five-frame': skillAt(2) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToChange(page, 2);
  const s = await changeState(page);
  check(!s.dots, 'the digit alone on level 2');
  await changeOne(page, 'rod');
  await changeOne(page, 'rod');
  await changeOne(page, 'one');
  check((await changeState(page)).inFrame === 10, 'two rods are ten, and an eleventh ball bounces back');
  await shot(page, 'change-5-ten');
  // On a busy machine a piece may still be on its way when the next tap comes, and that tap is
  // lost: tap what is still inside again, as a child would.
  for (let round = 0; round < 4; round++) {
    const inside = (await changeState(page)).inside;
    if (!inside.length) break;
    for (const id of inside) {
      await tapChange(page, `piece:${id}`);
      await page.waitForTimeout(300);
    }
    await page.waitForTimeout(400);
  }
  const left = await changeState(page);
  check(left.inFrame === 0, `all out again (${JSON.stringify(left.inside)})`);
  await shot(page, 'change-6-digit');
  await playChange(page);
  await finish(page, errors);
}
