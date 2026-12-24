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
 * takes its turns by itself), goes out and in again and plays "find the pair" with the friend too. That was the second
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
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'levels',
    'how hard',
  );
  await shot(page, 'playground-2-levels');
  await tapIn(page, 'level-2');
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
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'games',
    'the tick leads to the games: one is left',
  );
  await page.waitForTimeout(400);
  await shot(page, 'playground-4b-games-again');
  // The way back to the map. One game is left, so the tent opens again.
  await tapBack(page);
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
  // Find the pair, level 3, the friend looks too: a wrong picture shakes, the right one takes the card.
  await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Playground').showLevels('pairs'));
  await tapIn(page, 'level-3');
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
    // The friend may be first: then the picture is on its way or gone, and the next card comes.
    await frames(page);
    const at = await inPlayground(page, (pg, n) => pg.screenOf(n), `pic-1-${state.shared}`);
    if (at) await page.mouse.click(at.x, at.y);
    await page.waitForTimeout(1600);
  }
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'end',
    'find the pair ends',
    60000,
  );
  const cards = await inPlayground(page, (pg) => pg.scores);
  check(cards.child + cards.friend === 9 && cards.child > 0, `every card went to a player (${JSON.stringify(cards)})`);
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('slides-and-ice.playground.x')));
  check(Number.isFinite(after['pairs-3']), 'the friend played along at find the pair');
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

/**
 * The bubbles, for one: the hand shows how, an aim below the loaded bubble shoots nothing, a tap on the
 * next bubble changes the two, and drags play a whole game of level 1 on a computer and of level 3
 * on a phone. The game counts as one of the two of this round from its first shot.
 */
export const bubbles = (browser, url) => playBubbles(browser, url, 1, {});
export const bubblesOnAPhone = (browser, url) =>
  playBubbles(browser, url, 3, { phone: true, viewport: { width: 844, height: 390 } });

async function playBubbles(browser, url, level, options) {
  const { page, errors, tap } = await openPage(browser, url, { rounds: 3, ...options });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  // The way to the tent is played in `playground`: here the child stands in front of it.
  await page.evaluate(() => {
    const map = globalThis.__slidesAndIce.game.scene.getScene('Map');
    map.round.at = map.mission.nodes.find((n) => n.type === 'playground').id;
    map.openPlayground();
  });
  await waitFor(page, () => globalThis.__slidesAndIce.game.scene.isActive('Playground'), 'the playground opens');
  await page.waitForTimeout(400);
  await shot(page, `bubbles-${level}-0-games`);
  await tapIn(page, 'game-bubbles');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'levels',
    'how hard',
  );
  await frames(page);
  await shot(page, `bubbles-${level}-1-levels`);
  await tapIn(page, `level-${level}`);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').bubbles?.demo,
    'the hand shows how',
  );
  await page.waitForTimeout(1300);
  await shot(page, `bubbles-${level}-2-hand`);
  const gamesLeft = () => inPlayground(page, (pg) => pg.round.gamesLeft());
  const state = () =>
    inPlayground(page, (pg) => ({
      shots: pg.bubbles.game.shots,
      loaded: pg.bubbles.game.loaded,
      next: pg.bubbles.game.next,
    }));
  const at = (dx, dy) =>
    inPlayground(page, (pg, [x, y]) => pg.pageOf({ x: pg.bubbles.home.x + x, y: pg.bubbles.home.y + y }), [dx, dy]);

  // Down on the field, then let go below the loaded bubble: no shot.
  const up = await at(-60, -200);
  const below = await at(-60, 40);
  await page.mouse.move(up.x, up.y);
  await page.mouse.down();
  await frames(page);
  check(await inPlayground(page, (pg) => !pg.bubbles.demo), 'a touch ends the hand');
  await shot(page, `bubbles-${level}-3-aim`);
  await page.mouse.move(below.x, below.y);
  await frames(page);
  await page.mouse.up();
  await frames(page);
  const before = await state();
  check(before.shots === 0 && (await gamesLeft()) === 2, 'let go below: no shot, and no game begun');

  await tapIn(page, 'swap');
  await waitFor(page, () => !globalThis.__slidesAndIce.game.scene.getScene('Playground').bubbles.busy, 'swapped');
  const swapped = await state();
  check(swapped.loaded === before.next && swapped.next === before.loaded, 'the two bubbles change places');

  const until = Date.now() + 240000;
  for (let n = 0; Date.now() < until; n++) {
    await waitFor(
      page,
      () => {
        const pg = globalThis.__slidesAndIce.game.scene.getScene('Playground');
        return pg.screen === 'end' || !pg.bubbles.busy;
      },
      'the bubbles are still',
    );
    // Where a child who looks would aim: at what pops most, else at a bubble of the same kind.
    const aim = await inPlayground(page, (pg) => {
      if (pg.screen === 'end') return null;
      const g = pg.bubbles.game;
      let best = { score: -1 };
      for (let a = -1.3; a <= 1.3; a += 0.02) {
        const { cell } = g.trace(a);
        const score = 10 * g.pops(cell, g.loaded).length + g.group(cell, g.loaded).length;
        if (score > best.score) best = { score, a };
      }
      const { home } = pg.bubbles;
      return pg.pageOf({ x: home.x + Math.sin(best.a) * 220, y: home.y - Math.cos(best.a) * 220 });
    });
    if (!aim) break;
    const { shots } = await state();
    const from = await at(0, -120);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(aim.x, aim.y, { steps: 3 });
    await frames(page);
    if (n === 2) await shot(page, `bubbles-${level}-4-play`);
    await page.mouse.up();
    await waitFor(
      page,
      `() => { const pg = globalThis.__slidesAndIce.game.scene.getScene('Playground'); return pg.screen === 'end' || pg.bubbles.game.shots > ${shots}; }`,
      'the bubble flies',
    );
    if (n === 0) check((await gamesLeft()) === 1, 'the first shot counts the game');
  }
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'end',
    'no bubble is left',
  );
  await page.waitForTimeout(1800);
  await shot(page, `bubbles-${level}-5-end`);
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('slides-and-ice.playground.x')));
  check(kept.shot && kept.last.game === 'bubbles', 'the child has shot once: no hand next time');
  await tapIn(page, 'next');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'games',
    'the tick leads to the games: one is left',
  );
  await tapIn(page, 'game-bubbles');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'levels',
    'how hard again',
  );
  // Out of a running game: nothing of it goes on.
  await tapIn(page, `level-${level}`);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Playground').screen === 'bubbles',
    'a second game',
  );
  await frames(page);
  check(await inPlayground(page, (pg) => !pg.bubbles.demo), 'no hand the second time');
  await page.mouse.click(up.x, up.y);
  await tapBack(page);
  await onTheMap(page, 'the second game was begun: the way back leads to the map');
  await page.waitForTimeout(400);
  await finish(page, errors);
}
