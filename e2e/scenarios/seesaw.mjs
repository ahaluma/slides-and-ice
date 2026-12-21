/**
 * The seesaw bridge.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { walkToBridge } from '../lib/map.mjs';

const seesawReady = () => {
  const g = globalThis.__slidesAndIce.game;
  return g.scene.isActive('Seesaw') && g.scene.getScene('Seesaw').busy === false;
};
const seesawOver = () =>
  !globalThis.__slidesAndIce.game.scene.isActive('Seesaw') ||
  globalThis.__slidesAndIce.game.scene.getScene('Seesaw').won;
const seesawState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Seesaw');
    return {
      near: [...s.see.near],
      far: s.task.params.far,
      count: s.task.params.count,
      pile: s.see.pile.length,
      mistakes: s.see.mistakes,
      help: s.help.level,
      canFail: s.help.canFail,
      difference: s.difference(),
      angle: s.angle,
      arrow: !!s.arrow,
      back: !!s.back,
      won: s.won,
    };
  });

/** Drags a thing from `from` to `to` (names of the scene's screenOf), the way a finger does. */
async function dragThing(page, from, to) {
  // A thing that is still rolling to its place cannot be taken yet, and one that rolls past
  // lies over the others for a moment: the hand waits until the pile lies still.
  let a = null;
  let b = null;
  for (let i = 0; i < 50 && !(a && b); i++) {
    [a, b] = await page.evaluate(
      ([f, t]) => {
        const s = globalThis.__slidesAndIce.game.scene.getScene('Seesaw');
        return s.pile.some((thing) => thing.flying) ? [null, null] : [s.screenOf(f), s.screenOf(t)];
      },
      [from, to],
    );
    if (!(a && b)) await page.waitForTimeout(60);
  }
  check(a && b, `there is something to drag from ${from} to ${to}`);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, Math.min(a.y, b.y) - 50, { steps: 3 });
  await page.mouse.move(b.x, b.y, { steps: 3 });
  // The basket moves while the board swings: the thing is let go where the place is now.
  const now = await page.evaluate((t) => globalThis.__slidesAndIce.game.scene.getScene('Seesaw').screenOf(t), to);
  if (now) await page.mouse.move(now.x, now.y);
  await page.mouse.up();
  await page.waitForTimeout(260);
}

/** Makes the near basket hold what the far one holds, thing by thing, and waits until the slide is over. */
export async function playSeesaw(page) {
  for (let i = 0; i < 30; i++) {
    await waitFor(
      page,
      () =>
        !globalThis.__slidesAndIce.game.scene.isActive('Seesaw') ||
        globalThis.__slidesAndIce.game.scene.getScene('Seesaw').won ||
        globalThis.__slidesAndIce.game.scene.getScene('Seesaw').busy === false,
      'the seesaw is ready for the child',
      60000,
    );
    if (await page.evaluate(seesawOver)) break;
    const [kind, d] = Object.entries((await seesawState(page)).difference)[0] ?? [];
    if (!kind) {
      await page.waitForTimeout(300); // level: it is judged after a still moment
      continue;
    }
    await (d > 0 ? dragThing(page, `take:${kind}`, 'pile') : dragThing(page, `put:${kind}`, 'basket'));
  }
  await waitFor(
    page,
    () => !globalThis.__slidesAndIce.game.scene.isActive('Seesaw'),
    'both are over the seesaw and down the slide',
    60000,
  );
}

/**
 * The seesaw bridge: the far basket shows the amount and the tilt shows that something is
 * missing, without a word. Nothing stops at the right amount: one apple too many tips the board
 * the other way and is noticed. Piko's hand shows the steps; then Piko fills the basket himself,
 * counts aloud and is one off. The child sets it right: level, across, down the slide.
 */
export async function seesawBridge(browser, url) {
  const skill = (level) => ({ level, attempts: 6, successes: 6, recent: [], fails: 0, eased: false, review: null });
  const { page, errors, tap } = await openPage(browser, url, {
    rounds: 12,
    skills: { count: skill(2), 'compare-sets': skill(1) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const bridge = await walkToBridge(page, 'seesaw', 'balance');
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, seesawReady, 'the seesaw is ready for the child', 40000);
  const start = await seesawState(page);
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the seesaw');
  check(
    start.near.length === 0 && start.angle > 0 && start.arrow && start.pile > start.count,
    `the far side is down, the near basket empty, and the pile holds more than needed (${JSON.stringify(start)})`,
  );
  await shot(page, 'seesaw-1-question');

  // A thing let go beside the basket goes back to the pile.
  await dragThing(page, 'thing', 'pile');
  check((await seesawState(page)).near.length === 0, 'a thing let go beside the basket is not put in');

  // One too many: the board tips the other way, and that is noticed.
  const kind = Object.keys(start.far)[0];
  // The board is judged when it has stood still for a moment. A slow test machine must not be
  // judged at the right amount on the way to one too many, so the moment is long until the last one.
  await page.evaluate(() => (globalThis.__slidesAndIce.game.scene.getScene('Seesaw').stillMs = 20000));
  for (let i = 0; i < start.count; i++) await dragThing(page, `put:${kind}`, 'basket');
  await page.evaluate(() => (globalThis.__slidesAndIce.game.scene.getScene('Seesaw').stillMs = 1300));
  await dragThing(page, `put:${kind}`, 'basket');
  const over = await seesawState(page);
  check(
    over.near.length === start.count + 1,
    `one thing too many is in the basket: nothing stops at the right amount (${JSON.stringify(over)})`,
  );
  await page.waitForTimeout(1500);
  await waitFor(page, seesawReady, 'first mistake: the child may go on', 40000);
  const first = await seesawState(page);
  check(
    first.angle < 0 && first.mistakes === 1 && !first.won,
    `the near side is down and the board is no bridge (${JSON.stringify(first)})`,
  );
  check(first.help === 1, 'after the first mistake the hand shows the steps');
  await shot(page, 'seesaw-2-too-many');

  // Still wrong: Piko has a try, counts aloud, and is one off here.
  await page.evaluate(() => {
    window.__random = Math.random;
    Math.random = () => 0.9;
  });
  const before = (await page.evaluate(() => window.__said)).length;
  await dragThing(page, `put:${kind}`, 'basket');
  await page.waitForTimeout(1500);
  await waitFor(page, seesawReady, 'second mistake: the child may go on', 60000);
  await page.evaluate(() => (Math.random = window.__random));
  const second = await seesawState(page);
  const words = (await page.evaluate(() => window.__said)).slice(before);
  check(
    second.help === 2 && second.mistakes === 2,
    `after the second mistake Piko tries, and his try is not the child's mistake (${JSON.stringify(second)})`,
  );
  check(
    Math.abs(second.near.length - start.count) === 1 && !second.won,
    `Piko put in ${second.near.length} for ${start.count}: one off`,
  );
  check(
    words.length === second.near.length + 1,
    `Piko says that he tries and counts every thing aloud (${words.join(' / ')})`,
  );
  await shot(page, 'seesaw-3-piko-tried');

  await playSeesaw(page);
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
    `the seesaw is a bridge and the child is on its far side (${JSON.stringify(after)})`,
  );
  check(
    after.result.solved &&
      after.result.mistakes === 2 &&
      after.result.maxHelp === 2 &&
      after.result.taskType === 'balance',
    `the round knows: solved after two mistakes with Piko's try (${JSON.stringify(after.result)})`,
  );
  await page.waitForTimeout(1200);
  await shot(page, 'seesaw-4-far-bank');
  await finish(page, errors);
}
