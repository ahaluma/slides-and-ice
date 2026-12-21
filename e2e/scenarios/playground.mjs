/**
 * The playground.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { CLOSE_UPS, playOnTheWay, tapPlace } from '../lib/map.mjs';

const inPlayground = (page, fn, arg) =>
  page.evaluate(
    ([f, a]) =>
      new Function('p', 'a', `return (${f})(p, a)`)(globalThis.__slidesAndIce.game.scene.getScene('Playground'), a),
    [fn.toString(), arg],
  );

/**
 * Waits until the game has drawn two more frames. A thing put on the screen this frame is not
 * tappable before the game has drawn it once; on a slow machine a tap came in between and was lost.
 */
async function frames(page) {
  const frame = await page.evaluate(() => globalThis.__slidesAndIce.game.loop.frame);
  await waitFor(
    page,
    `() => globalThis.__slidesAndIce.game.loop.frame >= ${frame + 2}`,
    'the game draws two frames',
    10000,
  );
}

async function tapIn(page, name) {
  await frames(page);
  const p = await inPlayground(page, (pg, n) => pg.screenOf(n), name);
  check(p && p.x > 0 && p.y > 0, `${name} is on the screen`);
  await page.mouse.click(p.x, p.y);
}

/** Taps the way back, top left. */
async function tapBack(page) {
  const back = await inPlayground(page, (pg) => {
    const cam = pg.cameras.main;
    const box = pg.game.canvas.getBoundingClientRect();
    const s = box.width / pg.scale.width;
    return {
      x: box.left + (pg.back.x - cam.worldView.x) * cam.zoom * s,
      y: box.top + (pg.back.y - cam.worldView.y) * cam.zoom * s,
    };
  });
  await page.mouse.click(back.x, back.y);
}

const onTheMap = (page, what) =>
  waitFor(
    page,
    () =>
      !globalThis.__slidesAndIce.game.scene.isActive('Playground') &&
      globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    what,
    20000,
  );

/**
 * The playground off the fork before the last village: the child walks there, plays memory with the friend (the friend
 * takes its turns by itself), goes out and in again and plays "find the pair" alone. That was the second
 * game, so the tent is shut; the round goes on as before.
 */
export async function playground(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, { rounds: 3 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  const id = await page.evaluate(
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').mission.nodes.find((n) => n.type === 'playground').id,
  );
  await shot(page, 'playground-0-map');
  // The playground hangs off the fork after the second last task: each walk there stops at an automat first.
  let stops = 0;
  for (; stops < 8; stops++) {
    // The close-up of the last automat may still be closing while the map already goes on.
    await waitFor(
      page,
      `() => !${JSON.stringify(CLOSE_UPS)}.some((k) => globalThis.__slidesAndIce.game.scene.isActive(k))`,
      'the automat is closed',
      20000,
    );
    await frames(page);
    await tapPlace(page, id);
    await waitFor(
      page,
      `() => globalThis.__slidesAndIce.game.scene.isActive('Playground') || ${JSON.stringify(CLOSE_UPS)}.some((k) => globalThis.__slidesAndIce.game.scene.isActive(k))`,
      'the walk ends at an automat or at the playground',
      40000,
    );
    if (await page.evaluate(() => globalThis.__slidesAndIce.game.scene.isActive('Playground'))) break;
    await playOnTheWay(page);
  }
  check(stops >= 1, `the tasks before the fork come before the playground (${stops} automats)`);
  const solved = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').round.results.length);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'games',
    'the round knows the child is at the games',
    10000,
  );
  await page.waitForTimeout(400);
  await shot(page, 'playground-1-games');
  // Memory with the friend, level 1: the child turns pairs it knows; the friend plays its turns.
  await tapIn(page, 'game-memory');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'who',
    'who plays and how hard',
  );
  await shot(page, 'playground-2-who');
  await tapIn(page, 'level-friend-2');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'memory',
    'memory starts',
  );
  await page.waitForTimeout(300);
  await shot(page, 'playground-3-memory');
  let shotFriend = false;
  // Bounded by time, not by polls: while the friend plays, every poll counts, and on a slow
  // machine a few long friend turns used up a fixed number of them before the game was over.
  // Each card is tapped only when the game is ready for it. The second card used to follow the
  // first after a fixed 350 ms; on a slow machine the first card was still turning then, the tap
  // was ignored, and the test waited for a move the child never finished until it timed out.
  const until = Date.now() + 240000;
  let second = -1; // the card the child means to turn after the first one
  for (let turns = 0; Date.now() < until;) {
    const state = await inPlayground(page, (pg) => ({
      screen: pg.screen,
      mine: pg.turnOf === 'child' && !pg.busy,
      shown: [...pg.mem.shown],
      open: pg.mem.deal.cards.map((c, i) => (pg.mem.found.has(i) ? null : c.pair)),
    }));
    if (state.screen !== 'memory') break;
    if (!state.mine || state.shown.length > 1) {
      if (
        !state.mine &&
        !shotFriend &&
        state.shown.length === 1 &&
        (await inPlayground(page, (pg) => pg.mem.shown.length === 1 && pg.turnOf === 'friend'))
      ) {
        shotFriend = true;
        await shot(page, 'playground-3b-friend-turns');
      }
      await page.waitForTimeout(150);
      continue;
    }
    if (!state.shown.length) {
      const i = state.open.findIndex((p) => p !== null);
      const j = state.open.findIndex((p, k) => k !== i && p === state.open[i]);
      // Every third turn of the child a wrong card first, so the friend gets turns.
      const wrong =
        turns++ % 3 === 0 ? state.open.findIndex((p, k) => k !== i && p !== null && p !== state.open[i]) : -1;
      second = wrong >= 0 ? wrong : j;
      await tapIn(page, `card-${i}`);
    } else {
      // One card is up: turn the planned one, or (if the plan no longer fits) its partner.
      const [first] = state.shown;
      const card =
        second !== first && state.open[second] != null
          ? second
          : state.open.findIndex((p, k) => k !== first && p === state.open[first]);
      second = -1;
      await tapIn(page, `card-${card}`);
    }
    await page.waitForTimeout(150);
  }
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'end',
    'memory ends',
    90000,
  );
  const scores = await inPlayground(page, (pg) => pg.scores);
  check(scores.child + scores.friend === 6, `every pair went to a player (${JSON.stringify(scores)})`);
  await page.waitForTimeout(1800);
  await shot(page, 'playground-4-memory-end');
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('slides-and-ice.playground.x')));
  check(kept && Number.isFinite(kept['memory-2']), "the friend's strength is kept for the child");
  await tapIn(page, 'next');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'who',
    'back to the choice',
  );
  // The way back: to the games, to the map. One game is left, so the tent opens again.
  for (let n = 0; n < 2; n++) {
    await tapBack(page);
    await page.waitForTimeout(400);
  }
  await onTheMap(page, 'back on the map');
  await page.waitForTimeout(400);
  await tapPlace(page, id);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.isActive('Playground'),
    'the playground opens again',
    30000,
  );
  await page.waitForTimeout(400);
  // Find the pair alone, level 3: a wrong picture shakes, the right one takes the card.
  await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Playground').showWho('pairs'));
  await tapIn(page, 'level-alone-3');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'pairs',
    'find the pair starts',
  );
  await page.waitForTimeout(500);
  await shot(page, 'playground-5-pairs');
  for (let guard = 0; guard < 100; guard++) {
    const state = await inPlayground(page, (pg) => ({
      screen: pg.screen,
      ready: !pg.busy && !pg.resting,
      shared: pg.deal.shared,
      round: pg.deal.round,
      other: pg.deal.left.find((p) => p.symbol.id !== pg.deal.shared).symbol.id,
    }));
    if (state.screen !== 'pairs') break;
    if (!state.ready) {
      await page.waitForTimeout(150);
      continue;
    }
    if (state.round === 1 && guard === 0) {
      await tapIn(page, `pic-0-${state.other}`);
      // Waited for, not checked after a fixed 100 ms: on a slow machine the tap lands a frame later.
      await waitFor(
        page,
        () => {
          const pg = globalThis.__slidesAndIce.game.scene.getScene('Playground');
          return pg.resting && pg.deal.round === 1;
        },
        'a wrong picture only shakes',
        10000,
      );
      await page.waitForTimeout(500);
      continue;
    }
    await tapIn(page, `pic-1-${state.shared}`);
    await page.waitForTimeout(1600);
  }
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'end',
    'find the pair ends',
    60000,
  );
  check((await inPlayground(page, (pg) => pg.scores.child)) === 9, "alone, every card is the child's");
  // That was the second game, the last one of this round: the tick leads to the map, the tent is shut.
  await page.waitForTimeout(1800);
  await tapIn(page, 'next');
  await onTheMap(page, 'after two games back on the map');
  check(
    (await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').round.results.length)) === solved,
    'the games are not counted for the learner model',
  );
  await page.waitForTimeout(400);
  await shot(page, 'playground-6-tent-shut');
  await tapPlace(page, id);
  await page.waitForTimeout(1500);
  check(
    await page.evaluate(() => {
      const { scene } = globalThis.__slidesAndIce.game;
      return !scene.isActive('Playground') && scene.getScene('Map').round.phase === 'map';
    }),
    'after two games the tent stays shut',
  );
  // The round goes on: the child walks from the playground to the last village.
  const next = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').nextPlace());
  await tapPlace(page, next);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase !== 'map',
    'the child walks on',
  );
  await finish(page, errors);
}
