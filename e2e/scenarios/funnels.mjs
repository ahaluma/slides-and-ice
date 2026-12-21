/**
 * The two-funnel automat, and the splits of five and ten.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { passIceCream, tapPlace } from '../lib/map.mjs';
import { playDoor } from './door.mjs';
import { playGap } from './gaps.mjs';
import { skillAt, practise } from '../lib/closeup.mjs';

const funnelsReady = () => {
  const g = globalThis.__slidesAndIce.game;
  return g.scene.isActive('Funnels') && g.scene.getScene('Funnels').busy === false;
};
const funnelsState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Funnels');
    return {
      ...s.funnels,
      help: s.help.level,
      arrow: !!s.arrow,
      params: s.task.params,
      inBox: s.inside.left.length + s.inside.right.length,
    };
  });

/**
 * Drags one ball from the basket into the 'left' or 'right' funnel. On a slow machine a ball can
 * still be rolling into the basket when the hand reaches for it and the drag misses: the hand
 * waits until the funnel counts the ball, and reaches again (at most three times) if it does not.
 */
async function dropBall(page, side) {
  const inFunnel = () =>
    page.evaluate((side) => globalThis.__slidesAndIce.game.scene.getScene('Funnels').funnels[side], side);
  const before = await inFunnel();
  for (let attempt = 0; attempt < 3; attempt++) {
    const [from, to] = await page.evaluate((side) => {
      const s = globalThis.__slidesAndIce.game.scene.getScene('Funnels');
      return [s.screenOf('ball'), s.screenOf(side)];
    }, side);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, Math.min(from.y, to.y) - 40, { steps: 3 });
    await page.mouse.move(to.x, to.y + 4, { steps: 3 });
    await page.mouse.up();
    for (let i = 0; i < 20; i++) {
      if ((await inFunnel()) > before) return;
      await page.waitForTimeout(75);
    }
  }
}

const pressFunnels = async (page) => {
  const at = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Funnels').screenOf('button'));
  await page.mouse.click(at.x, at.y);
};

/** A right answer for the automat that is on: the signs' parts, the board's split, or any split. */
const rightSplitOf = (p) => {
  if (p.parts) return { left: p.parts[0], right: p.parts[1] };
  if (p.given) return { left: p.given[0], right: p.given[1] };
  const left = Math.floor(p.target / 2);
  return { left, right: p.target - left };
};

async function fillFunnels(page, n) {
  for (const side of ['left', 'right']) for (let i = 0; i < n[side]; i++) await dropBall(page, side);
}

/** Plays the two-funnel automat that is on. */
export async function playFunnels(page) {
  await waitFor(page, funnelsReady, 'the two-funnel automat is ready for the child', 40000);
  await fillFunnels(page, rightSplitOf((await funnelsState(page)).params));
  await page.waitForTimeout(600);
  await pressFunnels(page);
  await waitFor(
    page,
    () => !globalThis.__slidesAndIce.game.scene.isActive('Funnels'),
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

/** Starts a round whose place next to the start has the two-funnel automat at `level`, and walks there. */
/** Starts a round with a two-funnel automat (task type `two-funnels`, not friends of five) on `level` next to the start, and walks there. */
async function walkToFunnels(page, level) {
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
          n.obstacles?.some(
            (o) =>
              m.tasks[o.taskId].obstacle === 'funnels' &&
              m.tasks[o.taskId].type === 'two-funnels' &&
              m.tasks[o.taskId].difficulty === level,
          ) && m.edges.some((e) => !e.obstacle && [e.from, e.to].includes(m.start) && [e.from, e.to].includes(n.id)),
      );
      if (node) return { seed: s, place: node.id };
    }
    return null;
  }, level);
  check(found, `some round has a two-funnel automat on level ${level} next to the start`);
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
  await waitFor(page, funnelsReady, 'the two-funnel automat is ready', 40000);
}

/**
 * Put together on a phone: each funnel's sign shows its part. The child swaps the parts (the
 * whole is right, the parts are not): both signs wobble and the balls come back. Then the right
 * parts, the door opens.
 */
export async function funnelsTogether(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 5,
    rounds: 3,
    skills: { count: skillAt(2), split: skillAt(1) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToFunnels(page, 1);
  const start = await funnelsState(page);
  check(start.mode === 'join' && start.parts[0] !== undefined, 'the signs show what each funnel wants');
  check(start.arrow, 'an arrow points at the funnels');
  await shot(page, 'funnels-1-together');
  const right = rightSplitOf(start.params);
  const swapped =
    right.left === right.right
      ? { left: right.left + 1, right: right.right }
      : { left: right.right, right: right.left };
  await fillFunnels(page, swapped);
  await page.waitForTimeout(700);
  check((await funnelsState(page)).inBox === swapped.left + swapped.right, 'the balls are in the shared box');
  await shot(page, 'funnels-2-in-the-box');
  await pressFunnels(page);
  await page.waitForTimeout(500);
  await shot(page, 'funnels-3-signs-wobble');
  await waitFor(page, funnelsReady, 'the balls are back in the basket', 40000);
  const after = await funnelsState(page);
  check(
    after.mistakes === 1 && after.left === 0 && after.right === 0 && !after.open,
    'a mistake, the box is empty again',
  );
  check(after.help === 1, 'the hand shows the steps after the mistake');
  await playFunnels(page);
  await finish(page, errors);
}

/**
 * The board on a phone: the board over the funnels shows the split to make. The child puts in
 * its mirror (the whole is right, the split is not): the board wobbles. Then the board's split
 * opens the door.
 */
export async function funnelsBoard(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 6,
    rounds: 3,
    skills: { count: skillAt(3), split: skillAt(3) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToFunnels(page, 3);
  const start = await funnelsState(page);
  check(start.given && start.given[0] + start.given[1] === start.target, 'the board shows a split of the whole');
  await shot(page, 'funnels-4-board');
  const [l, r] = start.given;
  const wrong = l === r ? { left: l + 1, right: r - 1 } : { left: r, right: l };
  await fillFunnels(page, wrong);
  await page.waitForTimeout(600);
  await pressFunnels(page);
  await page.waitForTimeout(500);
  await shot(page, 'funnels-5-not-the-board');
  await waitFor(page, funnelsReady, 'the balls are back', 40000);
  check((await funnelsState(page)).mistakes === 1, 'a split that is not the one on the board is a mistake');
  await playFunnels(page);
  await finish(page, errors);
}

/**
 * On an iPhone held sideways, Safari does not pass on touches near the top of the page (WebKit
 * bug 209470), and the iPhone has no fullscreen. So the game starts a band lower there, and the
 * balls on the hanging board can still be taken.
 */
export async function funnelsOnIphone(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    iphone: true,
    age: 5,
    rounds: 3,
    skills: { count: skillAt(2), split: skillAt(1) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const top = await page.evaluate(() => globalThis.__slidesAndIce.game.canvas.getBoundingClientRect().top);
  check(top >= 40, `the game starts a band below the top of the page (${top})`);
  await walkToFunnels(page, 1);
  await shot(page, 'funnels-iphone');
  await playFunnels(page);
  await finish(page, errors);
}

/** The fourth levels with a whole of ten (friends of ten): the two funnels, the pier bridge and completing at the automatic door. */
export async function splitTen(browser, url) {
  let { page, errors } = await practise(browser, url, {
    kind: 'funnels',
    type: 'two-funnels',
    level: 4,
    scene: 'Funnels',
  });
  check((await funnelsState(page)).params.target === 10, 'the two funnels want ten');
  await shot(page, 'split-ten-1-funnels');
  await playFunnels(page);
  await finish(page, errors);
  ({ page, errors } = await practise(browser, url, { kind: 'pier', type: 'plank-pair', level: 4, scene: 'Pier' }));
  check(
    await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Pier').task.params.total === 10),
    'the river is ten wide',
  );
  await shot(page, 'split-ten-2-pier');
  await playGap(page, 'Pier');
  await finish(page, errors);
  ({ page, errors } = await practise(browser, url, { kind: 'door', type: 'complete-amount', level: 4, scene: 'Door' }));
  const door = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Door').task.params);
  check(
    door.target === 10 && door.already >= 1 && door.already <= 9,
    `the door wants ten, some balls are inside (${door.already})`,
  );
  await shot(page, 'split-ten-3-door');
  await playDoor(page);
  await finish(page, errors);
}

/** Friends of five on the two funnels, level 3: the whole is always 5, the display shows only the digit, the board the split to make. */
export async function funnelsFive(browser, url) {
  const { page, errors } = await practise(browser, url, {
    kind: 'funnels',
    type: 'funnel-five',
    level: 3,
    scene: 'Funnels',
  });
  const p = (await funnelsState(page)).params;
  check(
    p.target === 5 && p.given[0] + p.given[1] === 5 && p.digitOnly,
    'the two funnels want five, after the board, only the digit',
  );
  check(
    await page.evaluate(() =>
      globalThis.__slidesAndIce.game.scene.getScene('Funnels').shown.every((b) => b.alpha === 0),
    ),
    'the balls of the display are hidden',
  );
  await shot(page, 'funnels-five-1');
  await playFunnels(page);
  await finish(page, errors);
}
