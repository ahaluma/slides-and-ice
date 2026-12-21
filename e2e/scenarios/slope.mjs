/**
 * The slope bridge.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { walkToBridge } from '../lib/map.mjs';

const slopeReady = () => {
  const g = globalThis.__slidesAndIce.game;
  return g.scene.isActive('Slope') && g.scene.getScene('Slope').busy === false;
};
const slopeOver = () =>
  !globalThis.__slidesAndIce.game.scene.isActive('Slope') || globalThis.__slidesAndIce.game.scene.getScene('Slope').won;
const slopeState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Slope');
    const p = s.task.params;
    return {
      near: s.see.near.length,
      count: p.count,
      target: p.target,
      answer: p.answer,
      pin: p.pin,
      pinned: s.see.pinned,
      pile: s.see.pile.length,
      mistakes: s.see.mistakes,
      help: s.help.level,
      difference: s.difference(),
      angle: s.angle,
      arrow: !!s.arrow,
      won: s.won,
    };
  });

/** Drags an apple from `from` to `to` (names of the slope scene's screenOf), the way a finger does. */
async function dragSlope(page, from, to) {
  let a = null;
  let b = null;
  for (let i = 0; i < 50 && !(a && b); i++) {
    [a, b] = await page.evaluate(
      ([f, t]) => {
        const s = globalThis.__slidesAndIce.game.scene.getScene('Slope');
        return [...s.pile, ...s.near].some((thing) => thing.flying) ? [null, null] : [s.screenOf(f), s.screenOf(t)];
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
  const now = await page.evaluate((t) => globalThis.__slidesAndIce.game.scene.getScene('Slope').screenOf(t), to);
  if (now) await page.mouse.move(now.x, now.y);
  await page.mouse.up();
  await page.waitForTimeout(260);
}

async function pullSlopePin(page) {
  const at = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Slope').screenOf('pin'));
  check(at, 'the pin is in');
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(400);
}

/** Puts as many apples in as the flag asks, pulls the pin where there is one, and waits until the slide is over. */
export async function playSlope(page) {
  for (let i = 0; i < 30; i++) {
    await waitFor(
      page,
      () =>
        !globalThis.__slidesAndIce.game.scene.isActive('Slope') ||
        globalThis.__slidesAndIce.game.scene.getScene('Slope').won ||
        globalThis.__slidesAndIce.game.scene.getScene('Slope').busy === false,
      'the slope is ready for the child',
      60000,
    );
    if (await page.evaluate(slopeOver)) break;
    const st = await slopeState(page);
    if (st.difference < 0) await dragSlope(page, 'thing', 'basket');
    else if (st.difference > 0) await dragSlope(page, 'inside', 'pile');
    else if (st.pinned) await pullSlopePin(page);
    else await page.waitForTimeout(300); // it is judged after a still moment
  }
  await waitFor(
    page,
    () => !globalThis.__slidesAndIce.game.scene.isActive('Slope'),
    'both are over the slope and down the slide',
    60000,
  );
}

/**
 * The slope bridge with the pin (one more or one less): the board stays level while the child
 * fills, without a word. Pulling the pin with as many as over there (or one short) does not
 * hold: one mistake, the board swings back and the pin goes in again, the apples stay. With the
 * right amount the far end catches on the flag's rung, and both cross and slide.
 */
export async function slopeBridge(browser, url) {
  const skill = (level) => ({ level, attempts: 6, successes: 6, recent: [], fails: 0, eased: false, review: null });
  const { page, errors, tap } = await openPage(browser, url, {
    rounds: 12,
    skills: { count: skill(2), 'one-more': skill(2) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const bridge = await walkToBridge(page, 'slope', 'slope-one');
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, slopeReady, 'the slope is ready for the child', 40000);
  const start = await slopeState(page);
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the slope');
  check(
    start.near === 0 &&
      start.pin &&
      start.pinned &&
      start.angle === 0 &&
      Math.abs(start.target) === 1 &&
      start.pile > start.answer,
    `the pin holds the board level, the basket is empty, the flag is one rung off (${JSON.stringify(start)})`,
  );
  await shot(page, 'slope-1-question');

  // One short of the flag, then the pin: it does not hold.
  for (let i = 0; i < start.answer - 1; i++) await dragSlope(page, 'thing', 'basket');
  check((await slopeState(page)).angle === 0, 'the board stays level while the pin is in');
  await pullSlopePin(page);
  await page.waitForTimeout(600);
  await shot(page, 'slope-2-short');
  await waitFor(page, slopeReady, 'the miss is over: the child may go on', 40000);
  const missed = await slopeState(page);
  check(
    missed.mistakes === 1 && missed.pinned && missed.near === start.answer - 1 && !missed.won,
    `a pulled pin short of the flag is one mistake; the pin is back and the apples stay (${JSON.stringify(missed)})`,
  );

  await dragSlope(page, 'thing', 'basket');
  await pullSlopePin(page);
  await page.waitForTimeout(700);
  await shot(page, 'slope-3-held');
  await waitFor(
    page,
    () => !globalThis.__slidesAndIce.game.scene.isActive('Slope'),
    'both are over the slope and down the slide',
    60000,
  );
  const after = await page.evaluate((bridge) => {
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
    const e = m.mission.edges.find((x) => x.id === bridge);
    return { open: m.round.solved.has(e.obstacle.taskId), result: m.round.results.at(-1) };
  }, bridge);
  check(
    after.open && after.result.solved && after.result.mistakes === 1 && after.result.taskType === 'slope-one',
    `the slope is a bridge, solved after one mistake (${JSON.stringify(after)})`,
  );
  await finish(page, errors);
}
