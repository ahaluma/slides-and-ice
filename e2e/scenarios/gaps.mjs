/**
 * The bridges with empty places: stones, building plan, wings, stairs, board and pier.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { passIceCream, tapPlace, walkToBridge } from '../lib/map.mjs';
import { dragTo, skillAt, practise, readyAt, screenOf } from '../lib/closeup.mjs';

const gapState = (page, scene) =>
  page.evaluate((k) => {
    const s = globalThis.__slidesAndIce.game.scene.getScene(k);
    return {
      open: [...s.slots.open],
      free: [...s.slots.free],
      mistakes: s.slots.mistakes,
      help: s.help.level,
      canFail: s.help.canFail,
      board: s.choices.length,
      places: s.lay.spots.length,
      arrow: !!s.arrow,
      back: !!s.back,
      won: s.won,
    };
  }, scene);

/** Drags a piece of the board ('right' or 'wrong' for the next place) into the place, or `beside` it, the way a finger does. */
export async function dragPiece(page, scene, which, { beside = false } = {}) {
  const [from, place] = await page.evaluate(
    ([k, w]) => {
      const s = globalThis.__slidesAndIce.game.scene.getScene(k);
      return [s.screenOf(w), s.screenOf('gap')];
    },
    [scene, which],
  );
  check(from && place, `there is a ${which} piece on the board and an empty place`);
  const to = beside ? { x: place.x, y: place.y - 260 } : { x: place.x, y: place.y };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
}

/** Puts the right piece into every place and waits until the slide is over and the map is back. */
export async function playGap(page, scene) {
  for (let i = 0; i < 10; i++) {
    await waitFor(
      page,
      `() => !globalThis.__slidesAndIce.game.scene.isActive('${scene}') || globalThis.__slidesAndIce.game.scene.getScene('${scene}').won || globalThis.__slidesAndIce.game.scene.getScene('${scene}').busy === false`,
      `the ${scene} bridge is ready for the child`,
      60000,
    );
    if (
      await page.evaluate(
        (k) =>
          !globalThis.__slidesAndIce.game.scene.isActive(k) || globalThis.__slidesAndIce.game.scene.getScene(k).won,
        scene,
      )
    )
      break;
    await dragPiece(page, scene, 'right');
    await page.waitForTimeout(350);
  }
  await waitFor(
    page,
    `() => !globalThis.__slidesAndIce.game.scene.isActive('${scene}')`,
    `both are over the ${scene} bridge and down the slide`,
    60000,
  );
}
/** A bridge that may have a magic machine (stones, stairs): a place that no piece fits gets one made by the machine first. */
async function playMachineGap(page, scene) {
  const magic = await page.evaluate((k) => !!globalThis.__slidesAndIce.game.scene.getScene(k).magic, scene);
  if (!magic) return playGap(page, scene);
  const ready = readyAt(scene);
  for (let i = 0; i < 12; i++) {
    await waitFor(page, ready, `the ${scene} bridge is ready for the child`, 60000);
    if (
      await page.evaluate(
        (k) =>
          !globalThis.__slidesAndIce.game.scene.isActive(k) || globalThis.__slidesAndIce.game.scene.getScene(k).won,
        scene,
      )
    )
      break;
    if (await screenOf(page, scene, 'right')) await dragPiece(page, scene, 'right');
    else {
      await dragTo(page, scene, 'raw', 'machine');
      await waitFor(page, ready, 'the machine made a piece', 30000);
      await dragTo(page, scene, 'out', 'gap');
    }
    await page.waitForTimeout(350);
  }
  await waitFor(
    page,
    `() => !globalThis.__slidesAndIce.game.scene.isActive('${scene}')`,
    `both are over the ${scene} bridge and down the slide`,
    60000,
  );
}
export const playStones = (page) => playMachineGap(page, 'Stones');
export const playPlan = (page) => playGap(page, 'Plan');
export const playWings = (page) => playGap(page, 'Wings');
export const playStairs = (page) => playMachineGap(page, 'Stairs');
export const playBoard = (page) => playGap(page, 'Board');
export const playPier = (page) => playGap(page, 'Pier');

/**
 * A bridge with empty places: the places and the pieces show the question without a word.
 * Looking and going back is no try. A piece let go beside the place goes back and is no mistake;
 * a piece that does not fit is a mistake, and the hand shows the way. Then Piko tries, and the
 * bridge is finished: over it, down the slide, and the child stands on the way past the bridge.
 */
async function gapBridge(browser, url, { scene, kind, type, shots, open = {} }) {
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, ...open });
  const ready = `() => { const g = globalThis.__slidesAndIce.game; return g.scene.isActive('${scene}') && g.scene.getScene('${scene}').busy === false; }`;
  const goesOn = `() => !globalThis.__slidesAndIce.game.scene.isActive('${scene}') || globalThis.__slidesAndIce.game.scene.getScene('${scene}').won || globalThis.__slidesAndIce.game.scene.getScene('${scene}').busy === false`;
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const bridge = await walkToBridge(page, kind, type);
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, ready, `the ${scene} bridge is ready for the child`, 40000);
  const start = await gapState(page, scene);
  check((await page.evaluate(() => window.__said)).length === saidBefore, `nobody speaks at the ${scene} bridge`);
  check(
    start.open.length === start.places && start.board >= start.places && start.arrow && start.back,
    `empty places, pieces on the board, an arrow and the way back show (${JSON.stringify(start)})`,
  );
  await shot(page, `${shots}-1-question`);

  // Looking and going back is no try.
  const tries = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').round.results.length);
  const back = await page.evaluate((k) => globalThis.__slidesAndIce.game.scene.getScene(k).screenOf('back'), scene);
  await page.mouse.click(back.x, back.y);
  await waitFor(
    page,
    `() => !globalThis.__slidesAndIce.game.scene.isActive('${scene}') && globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map'`,
    'back on the map',
    30000,
  );
  check(
    (await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').round.results.length)) === tries,
    `looking at the ${scene} bridge and going back is not counted`,
  );
  await tapPlace(page, bridge);
  await waitFor(page, ready, `the ${scene} bridge is ready again`, 40000);

  await dragPiece(page, scene, 'right', { beside: true });
  await page.waitForTimeout(500);
  const beside = await gapState(page, scene);
  check(
    beside.open.length === start.places && beside.mistakes === 0 && beside.board === start.board,
    'a piece let go beside the place goes back to the board and is no mistake',
  );

  await dragPiece(page, scene, 'wrong');
  await page.waitForTimeout(150);
  check(
    await page.evaluate((k) => globalThis.__slidesAndIce.game.scene.getScene(k).busy, scene),
    'a piece that does not fit gets a reaction at once',
  );
  await waitFor(page, ready, 'first mistake: the child may go on', 40000);
  const first = await gapState(page, scene);
  check(
    first.mistakes === 1 && first.open.length === start.places && first.board === start.board,
    `the piece is back on the board and the place is open (${JSON.stringify(first)})`,
  );
  check(first.help === 1 && first.arrow, 'after the first mistake the hand shows the way, and the arrow is back');
  await shot(page, `${shots}-2-after-mistake`);

  // Piko's try, here the right piece: it goes in and is not the child's.
  await page.evaluate(() => {
    window.__random = Math.random;
    Math.random = () => 0.1;
  });
  const left = await gapState(page, scene);
  const wrong = await page.evaluate((k) => !!globalThis.__slidesAndIce.game.scene.getScene(k).screenOf('wrong'), scene);
  if (wrong) {
    await dragPiece(page, scene, 'wrong');
    await page.waitForTimeout(150);
    await waitFor(page, goesOn, 'second mistake: Piko has his try', 60000);
    await page.evaluate(() => (Math.random = window.__random));
    const second = await gapState(page, scene);
    check(
      second.help === 2 && second.mistakes === 2 && second.open.length === left.open.length - 1,
      `Piko put the right piece in, and only the child's pieces are mistakes (${JSON.stringify(second)})`,
    );
    await shot(page, `${shots}-3-piko-tried`);
  } else await page.evaluate(() => (Math.random = window.__random));

  await playGap(page, scene);
  await passIceCream(page);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase !== 'reward',
    'the map is back',
  );
  const after = await page.evaluate((bridge) => {
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
    const e = m.mission.edges.find((x) => x.id === bridge);
    const node = m.byId[m.round.at];
    return {
      open: m.round.solved.has(e.obstacle.taskId),
      at: m.round.at,
      ends: [e.from, e.to],
      result: m.round.results.at(-1),
      phase: m.round.phase,
      away: Math.hypot(m.child.x - node.x * 170, m.child.y - node.y * 170),
    };
  }, bridge);
  check(
    after.open && after.ends.includes(after.at),
    `the ${scene} bridge is whole and the child is on its far side (${JSON.stringify(after)})`,
  );
  if (after.phase === 'map')
    check(
      after.away > 40,
      `after the slide the child stands past the bridge on the way, not on a place (${Math.round(after.away)} px)`,
    );
  check(
    after.result.solved && after.result.taskType === type && after.result.mistakes === (wrong ? 2 : 1),
    `the round knows the bridge and the child's mistakes only (${JSON.stringify(after.result)})`,
  );
  await page.waitForTimeout(1200);
  await shot(page, `${shots}-4-far-bank`);
  await finish(page, errors);
}

export const stoneBridge = (browser, url) =>
  gapBridge(browser, url, { scene: 'Stones', kind: 'stones', type: 'shapes', shots: 'stones' });
export const planBridge = (browser, url) =>
  gapBridge(browser, url, { scene: 'Plan', kind: 'plan', type: 'position', shots: 'plan' });
export const wingsBridge = (browser, url) =>
  gapBridge(browser, url, {
    scene: 'Wings',
    kind: 'wings',
    type: 'symmetry',
    shots: 'wings',
    open: { skills: { position: skillAt(2), symmetry: skillAt(1) } },
  });

/** The butterfly bridge, levels 2 and 3 from the parent area: a wedge that leans, two rows. */
export async function wingsHarder(browser, url) {
  for (const level of [2, 3]) {
    const { page, errors } = await practise(browser, url, { kind: 'wings', type: 'symmetry', level, scene: 'Wings' });
    await shot(page, `wings-level-${level}`);
    await playWings(page);
    await finish(page, errors);
  }
}
export const stairBridge = (browser, url) =>
  gapBridge(browser, url, { scene: 'Stairs', kind: 'stairs', type: 'order-size', shots: 'stairs' });
export const boardBridge = (browser, url) =>
  gapBridge(browser, url, { scene: 'Board', kind: 'board', type: 'compare-length', shots: 'board' });
export const pierBridge = (browser, url) =>
  gapBridge(browser, url, {
    scene: 'Pier',
    kind: 'pier',
    type: 'plank-pair',
    shots: 'pier',
    open: { age: 5, skills: { count: skillAt(2), split: skillAt(1) } },
  });
