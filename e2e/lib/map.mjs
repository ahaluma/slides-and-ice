/**
 * The map: walking to places, the ice-cream shop, coming home, and playing whatever close-up
 * opens on the way (`playOnTheWay`), so a scenario can walk a whole round.
 */
import { check, shot, waitFor } from './page.mjs';
import { playDoor } from '../scenarios/door.mjs';
import { playPlanks } from '../scenarios/planks.mjs';
import { playBoard, playPier, playPlan, playStairs, playStones, playWings } from '../scenarios/gaps.mjs';
import { playBalls } from '../scenarios/balls.mjs';
import { playSeesaw } from '../scenarios/seesaw.mjs';
import { playSlope } from '../scenarios/slope.mjs';
import { playFlash } from '../scenarios/flash.mjs';
import { playFunnels } from '../scenarios/funnels.mjs';
import { playSorter } from '../scenarios/sorter.mjs';
import { playScale } from '../scenarios/scale.mjs';
import { playLockers } from '../scenarios/lockers.mjs';
import { playGate } from '../scenarios/gate.mjs';
import { playChange } from '../scenarios/change.mjs';
import { playKnock } from '../scenarios/knock.mjs';
import { playPlugs } from '../scenarios/plugs.mjs';
import { playTrain } from '../scenarios/train.mjs';
import { playLift } from '../scenarios/lift.mjs';
import { playEggs } from '../scenarios/eggs.mjs';
import { playJars } from '../scenarios/jars.mjs';

export const phaseIs = (page, phase) =>
  page.evaluate((p) => globalThis.__slidesAndIce.game.scene.getScene('Map')?.round?.phase === p, phase);

/** Taps a place of the map, or the middle of a bridge. */
export async function tapPlace(page, id) {
  const p = await page.evaluate((x) => globalThis.__slidesAndIce.game.scene.getScene('Map').screenOf(x), id);
  check(
    p.x > 0 && p.x < page.viewportSize().width && p.y > 0 && p.y < page.viewportSize().height,
    `place ${id} is on the screen (${Math.round(p.x)}, ${Math.round(p.y)})`,
  );
  await page.mouse.click(p.x, p.y);
}

/**
 * Taps a place to walk there, and makes sure the walk starts. On a slow machine a tap can come
 * while a close-up is still closing, and is lost; and right after the tap the map still waits,
 * one frame before the walk starts. So the finger waits for the map to take taps, and taps again
 * if nobody walks.
 */
async function walkTowards(page, id) {
  const closeUps = [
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
    'IceCream',
  ];
  const mapTakesTaps = (keys) =>
    globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map' &&
    !keys.some((k) => globalThis.__slidesAndIce.game.scene.isActive(k));
  const walks = (keys) =>
    globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase !== 'map' ||
    keys.some((k) => globalThis.__slidesAndIce.game.scene.isActive(k));
  for (let tries = 0; tries < 4; tries++) {
    await waitFor(page, `() => (${mapTakesTaps})(${JSON.stringify(closeUps)})`, `the map takes a tap on ${id}`, 40000);
    await tapPlace(page, id);
    const end = Date.now() + 8000;
    while (Date.now() < end) {
      if (await page.evaluate(walks, closeUps)) return;
      await page.waitForTimeout(100);
    }
  }
  throw new Error(`a tap on ${id} starts no walk`);
}

/** After a close-up the map goes on (the ice-cream shop waits only at the end of the round). */
export async function passIceCream(page) {
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase !== 'reward',
    'the map goes on',
    40000,
  );
  return false;
}

/**
 * The ice-cream shop at the end of a round. Nobody speaks; the bear holds out two or three cards
 * with digits or dots. `pick` is 'smallest' or 'biggest' (default). Both get as many scoops as
 * the card shows, sit on the bench and eat; then "next" shows. Returns the cards and the pick.
 */
export async function playShop(page, { pick = 'biggest' } = {}) {
  await waitFor(
    page,
    () => {
      const g = globalThis.__slidesAndIce.game;
      return g.scene.isActive('IceCream') && g.scene.getScene('IceCream').isBusy === false;
    },
    'the bear holds out the cards',
    40000,
  );
  const said = (await page.evaluate(() => window.__said)).length;
  const { choices, at, n } = await page.evaluate((pick) => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('IceCream');
    const ns = s.choices.map((c) => c.n);
    const n = pick === 'smallest' ? Math.min(...ns) : Math.max(...ns);
    return { choices: s.choices, at: s.screenOf(`card:${n}`), n };
  }, pick);
  check(
    choices.length >= 2 && choices.length <= 3 && choices.every((c) => c.n >= 1 && c.n <= 10),
    `two or three cards from 1 to 10 (${JSON.stringify(choices)})`,
  );
  await shot(page, `shop-1-cards-${pick}`);
  await page.mouse.click(at.x, at.y);
  await waitFor(
    page,
    () => {
      const s = globalThis.__slidesAndIce.game.scene.getScene('IceCream');
      return s.child.body.cones?.length && s.piko.body.cones?.length;
    },
    'the child and the friend each have an ice cream',
    40000,
  );
  const scoops = await page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('IceCream');
    return [s.child.body.cones[0].scoops, s.piko.body.cones[0].scoops];
  });
  check(scoops[0] === n && scoops[1] === n, `as many scoops as the card shows, for both (${scoops} for ${n})`);
  await waitFor(
    page,
    () =>
      !!globalThis.__slidesAndIce.game.scene.getScene('Hud').next ||
      globalThis.__slidesAndIce.game.scene.isActive('GoodNight'),
    'both eat on the bench, then "next"',
    30000,
  );
  await shot(page, `shop-2-bench-${pick}`);
  check((await page.evaluate(() => window.__said)).length === said, 'nobody says a word at the shop');
  return { choices, n };
}

/** Plays the round that is on: taps the next place on the way, again and again, until home. */
export async function playHome(page, what, { shop = true } = {}) {
  // Where nothing is left on the way, both walk home by themselves.
  await waitFor(
    page,
    () => ['map', 'home', 'end'].includes(globalThis.__slidesAndIce.game.scene.getScene('Map')?.round?.phase),
    `${what}: the child may walk`,
    30000,
  );
  for (let taps = 0; taps < 30; taps++) {
    if (await phaseIs(page, 'home'))
      await waitFor(
        page,
        () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'end',
        `${what}: home`,
        30000,
      );
    if (await phaseIs(page, 'end')) {
      if (shop && (await page.evaluate(() => globalThis.__slidesAndIce.game.scene.isActive('IceCream'))))
        await playShop(page);
      return taps;
    }
    if (await phaseIs(page, 'map')) {
      const next = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').nextPlace());
      await walkTowards(page, next);
    }
    await waitFor(
      page,
      () =>
        ['map', 'end'].includes(globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase) ||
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
      `${what}: the walk ends (tap ${taps + 1})`,
      40000,
    );
    const closeUp = await page.evaluate(
      () =>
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
        ].find((k) => globalThis.__slidesAndIce.game.scene.isActive(k)) ?? null,
    );
    if (closeUp) {
      await {
        Door: playDoor,
        Flash: playFlash,
        Funnels: playFunnels,
        Sorter: playSorter,
        Scale: playScale,
        Lockers: playLockers,
        Change: playChange,
        Gate: playGate,
        Knock: playKnock,
        Plugs: playPlugs,
        Train: playTrain,
        Lift: playLift,
        Eggs: playEggs,
        Jars: playJars,
        Planks: playPlanks,
        Seesaw: playSeesaw,
        Slope: playSlope,
        Stones: playStones,
        Plan: playPlan,
        Wings: playWings,
        Balls: playBalls,
        Stairs: playStairs,
        Board: playBoard,
        Pier: playPier,
      }[closeUp](page);
      await passIceCream(page);
      await waitFor(
        page,
        () =>
          ['map', 'walking', 'home', 'end'].includes(globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase),
        `${what}: the map goes on after the ${closeUp}`,
        40000,
      );
    }
  }
  throw new Error(`${what}: not home after 30 taps`);
}

/** Taps the big "next" button (bottom right, in game coordinates). */
export async function tapNext(page) {
  if (
    await page.evaluate(
      () =>
        globalThis.__slidesAndIce.game.scene.isActive('IceCream') &&
        !globalThis.__slidesAndIce.game.scene.getScene('IceCream').chosen,
    )
  )
    await playShop(page);
  // The button grows in first; on a slow machine a tap while it is still small misses it, so the
  // finger waits until it is full size, and taps again while it is still there.
  for (let tries = 0; tries < 4; tries++) {
    await waitFor(
      page,
      () => globalThis.__slidesAndIce.game.scene.getScene('Hud').next?.scale >= 1,
      'the next button shows',
      20000,
    );
    const p = await page.evaluate(() => {
      const g = globalThis.__slidesAndIce.game;
      const r = g.canvas.getBoundingClientRect();
      const k = r.width / g.scale.width;
      return { x: r.left + (g.scale.width - 120) * k, y: r.top + (g.scale.height - 110) * k };
    });
    await page.mouse.click(p.x, p.y);
    const end = Date.now() + 5000;
    while (Date.now() < end) {
      if (await page.evaluate(() => !globalThis.__slidesAndIce.game.scene.getScene('Hud').next)) return;
      await page.waitForTimeout(100);
    }
  }
  throw new Error('a tap on the next button is not taken');
}

export const CLOSE_UPS = [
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
];

/** How the child plays the close-up `scene` right (it opens). */
export function playerOf(scene) {
  return {
    Door: playDoor,
    Flash: playFlash,
    Funnels: playFunnels,
    Sorter: playSorter,
    Scale: playScale,
    Lockers: playLockers,
    Change: playChange,
    Gate: playGate,
    Knock: playKnock,
    Plugs: playPlugs,
    Train: playTrain,
    Lift: playLift,
    Eggs: playEggs,
    Jars: playJars,
    Planks: playPlanks,
    Seesaw: playSeesaw,
    Slope: playSlope,
    Stones: playStones,
    Plan: playPlan,
    Wings: playWings,
    Balls: playBalls,
    Stairs: playStairs,
    Board: playBoard,
    Pier: playPier,
  }[scene];
}

/** If a close-up is open, the child plays it to the end and the map goes on. Returns its name, or null. */
export async function playOnTheWay(page) {
  const open = await page.evaluate(
    (keys) => keys.find((k) => globalThis.__slidesAndIce.game.scene.isActive(k)) ?? null,
    CLOSE_UPS,
  );
  if (!open) return null;
  await playerOf(open)(page);
  await passIceCream(page);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    `the map goes on after the ${open}`,
    40000,
  );
  return open;
}

/** Starts a round that has a bridge of `kind` with a task of `type`, and walks to the bridge (doors on the way are played). */
export async function walkToBridge(page, kind, type, machine = false) {
  const scene = {
    planks: 'Planks',
    seesaw: 'Seesaw',
    slope: 'Slope',
    stones: 'Stones',
    plan: 'Plan',
    wings: 'Wings',
    balls: 'Balls',
    stairs: 'Stairs',
    board: 'Board',
    pier: 'Pier',
  }[kind];
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map')?.round?.phase === 'map',
    'the first greeting ends',
    30000,
  );
  const seed = await page.evaluate(
    ([kind, want, machine]) => {
      const { app } = globalThis.__slidesAndIce;
      for (let s = 1; s < 4000; s++) {
        const m = app.newMission(s);
        if (
          m.edges.some(
            (e) =>
              e.obstacle?.kind === kind &&
              m.tasks[e.obstacle.taskId].type === want &&
              !!m.tasks[e.obstacle.taskId].machine === machine,
          )
        )
          return s;
      }
      return null;
    },
    [kind, type, machine],
  );
  check(seed !== null, `some round has a ${kind} bridge with ${type}`);
  await page.evaluate((seed) => {
    globalThis.__slidesAndIce.director.clear();
    globalThis.__slidesAndIce.game.scene.start('Map', { seed });
  }, seed);
  await page.waitForTimeout(300);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map')?.round?.phase === 'map',
    'the greeting ends',
    40000,
  );
  const bridge = await page.evaluate(
    ([kind, want, machine]) => {
      const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
      return m.mission.edges.find(
        (e) =>
          e.obstacle?.kind === kind &&
          m.mission.tasks[e.obstacle.taskId].type === want &&
          !!m.mission.tasks[e.obstacle.taskId].machine === machine,
      ).id;
    },
    [kind, type, machine],
  );
  for (let i = 0; i < 8; i++) {
    await walkTowards(page, bridge);
    await waitFor(
      page,
      () =>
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
        ].some((k) => globalThis.__slidesAndIce.game.scene.isActive(k)) ||
        globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
      'the walk ends',
      40000,
    );
    if (await page.evaluate((k) => globalThis.__slidesAndIce.game.scene.isActive(k), scene)) return bridge;
    // Another place on the way (a door, another bridge) is played first.
    await playOnTheWay(page);
  }
  throw new Error(`the ${kind} bridge was not reached`);
}
