/**
 * The frame of the game: Home, the animal corners, the sunset, the way back.
 */
import { check, finish, gameShows, openPage, pagesShow, shot, tapHome, waitFor } from '../lib/page.mjs';
import { tapPlace } from '../lib/map.mjs';
import { doorReady, doorRound } from './door.mjs';

/** One tap on Home only makes it pulse; a thumb resting on it does nothing at all. */
export async function homeNeedsTwoTaps(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const p = await page.evaluate(() => {
    const g = globalThis.__slidesAndIce.game;
    const r = g.canvas.getBoundingClientRect();
    const k = r.width / g.scale.width;
    const h = g.scene.getScene('Hud').homeAt();
    return { x: r.left + h.x * k, y: r.top + h.y * k };
  });
  // A thumb that rests on the button while the hand holds the phone.
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(1200);
  await page.mouse.up();
  check(
    await page.evaluate(() => !globalThis.__slidesAndIce.game.scene.getScene('Hud').armed),
    'a resting thumb does not touch Home',
  );
  await page.mouse.click(p.x, p.y);
  check(
    await page.evaluate(() => !!globalThis.__slidesAndIce.game.scene.getScene('Hud').armed),
    'one tap makes Home pulse',
  );
  await page.waitForTimeout(3400);
  check(
    await page.evaluate(
      () => !globalThis.__slidesAndIce.game.scene.getScene('Hud').armed && document.body.className === 'mode-game',
    ),
    'after a while Home is calm again, and the game goes on',
  );
  await tapHome(page, false);
  await waitFor(page, pagesShow, 'two taps lead back to the landing page');
  await finish(page, errors);
}

/**
 * The animal corners: the scenery is on the map, a tapped animal hops once and nobody walks, the
 * rainbow rises on the far horizon, the friend's own animal (here a dino) is not scenery, and the
 * first village's close-up shows the orchard far away.
 */
export async function animalCorners(browser, url) {
  const { page, errors } = await openPage(browser, url, { viewport: { width: 1280, height: 1100 } });
  await page.click('.player');
  await waitFor(page, gameShows, 'the game shows');
  await doorRound(page);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  const map = await page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Map');
    const cam = s.cameras.main;
    const box = s.game.canvas.getBoundingClientRect();
    const k = box.width / s.scale.width;
    return {
      kinds: s.corners.map((c) => c.kind).sort(),
      // The horizon is a strip at the top of the screen with a camera of its own, and the map's camera never sees it.
      rainbow:
        !!s.rainbow?.texture &&
        s.rainbow.texture.key !== '__MISSING' &&
        s.horizonCam.y === 0 &&
        s.horizonCam.height > 40 &&
        s.horizonCam.height < s.scale.height * 0.2 &&
        s.horizonCam.worldView.contains(s.rainbow.x, s.rainbow.getTopCenter().y + 20) &&
        !cam.worldView.contains(s.rainbow.x, s.rainbow.y),
      missing: s.children.list.filter((o) => o.texture?.key === '__MISSING').length,
      animals: s.animals.map((a, i) => ({
        i,
        picture: a.picture,
        x: box.left + (a.x - cam.worldView.x) * cam.zoom * k,
        y: box.top + (a.y - 20 - cam.worldView.y) * cam.zoom * k,
      })),
    };
  });
  check(
    map.kinds.join() === 'ice,mountain,orchard,outback',
    `four corners, and the dino friend is not scenery (${map.kinds})`,
  );
  check(map.rainbow, 'the rainbow rises on the far horizon, at the top of the screen');
  check(map.missing === 0, 'every scenery picture was drawn');
  await shot(page, 'corners-1-map');
  const seen = map.animals.find((a) => a.x > 40 && a.x < 1240 && a.y > 40 && a.y < 1060);
  check(seen, `an animal is on the screen at the start (${JSON.stringify(map.animals)})`);
  await page.mouse.click(seen.x, seen.y);
  // A busy machine handles the tap late: wait for the hop, not for a fixed time.
  await waitFor(
    page,
    `() => { const s = globalThis.__slidesAndIce.game.scene.getScene('Map'); const a = s.animals[${seen.i}]; return a.hops === 1 && a.restUntil > s.time.now; }`,
    `the tapped ${seen.picture} hops`,
  );
  const hop = await page.evaluate(() => ({ phase: globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase }));
  check(hop.phase === 'map', 'nobody walks when an animal is tapped');
  await waitFor(
    page,
    `() => { const a = globalThis.__slidesAndIce.game.scene.getScene('Map').animals[${seen.i}]; return Math.abs(a.image.y - a.y) < 1; }`,
    'the animal lands where it stood',
  );
  check((await page.evaluate(() => window.__said)).length === 0, 'no animal speaks a word');
  // The first village lies beside the orchard: its close-up shows the apple tree far away.
  await tapPlace(page, await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').nextPlace()));
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  const far = await page.evaluate(() => {
    const d = globalThis.__slidesAndIce.game.scene.getScene('Door');
    return {
      scenery: d.scenery,
      shapes: d.children.list.filter((o) => o.texture?.key?.endsWith('-far')).map((o) => o.texture.key),
      missing: d.children.list.filter((o) => o.texture?.key === '__MISSING').length,
    };
  });
  check(
    far.scenery === 'orchard' && far.shapes.includes('sc-appletree-far'),
    `the first village shows the orchard far away (${JSON.stringify(far)})`,
  );
  check(far.missing === 0, 'every picture of the backdrop was drawn');
  await shot(page, 'corners-2-orchard');
  await finish(page, errors);
}

/**
 * The sun shows the day's play time: late in the play time it stands on the right, orange, the
 * map has its evening light, and the sun stands in the sky of the horizon. (A guest sees no sun:
 * parentsTryTheGame.)
 */
export async function sunSets(browser, url) {
  const { page, errors } = await openPage(browser, url);
  // 54 of the child's 60 minutes are used today.
  await page.evaluate(() => {
    const d = new Date();
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem('slides-and-ice.playtime.x', JSON.stringify({ days: { [day]: 54 * 60 } }));
  });
  await page.click('.player');
  await waitFor(page, gameShows, 'the game shows');
  await waitFor(page, () => !!globalThis.__slidesAndIce.game.scene.getScene('Map').sunSpot, 'the sun is drawn');
  const sky = await page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Map');
    return {
      x: s.sunSpot.x,
      width: s.scale.width,
      color: s.sunColor,
      light: s.evening.fillColor,
      inSky: s.horizonCam.worldView.contains(s.sun.x, s.sun.y),
      onMap: s.cameras.main.worldView.contains(s.sun.x, s.sun.y),
      skyLight: s.eveningSky.fillColor,
    };
  });
  check(sky.x > sky.width / 2, `late in the play time the sun stands on the right (${sky.x} of ${sky.width})`);
  check(
    sky.color !== 0xffd54f && sky.light !== 0xffffff,
    `the evening has come: an orange sun and a warm light (${sky.color.toString(16)}, ${sky.light.toString(16)})`,
  );
  // The sun stands in the sky of the horizon, at the top of the screen, and nowhere on the map.
  check(sky.inSky && !sky.onMap, 'the sun stands in the sky of the horizon, so it hides no place');
  check(sky.skyLight === sky.light, 'the horizon has the same evening light as the map');
  await shot(page, 'sun-1-evening');
  await finish(page, errors);
}

/**
 * The way back answers a child's tap, even a slow one that rolls a little or ends beside it, and
 * sinks at once when touched; a thumb that rests on it while holding the phone does nothing.
 */
export async function backIsQuick(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce?.game?.scene.getScene('Map')?.round?.phase === 'map',
    'the map waits for a tap',
    30000,
  );
  // The question gate stays busy while its questions are open (they have their own way back), so
  // the round is one whose first village holds another obstacle.
  const kind = await page.evaluate(() => {
    const { app, game } = globalThis.__slidesAndIce;
    for (let seed = 1; seed < 500; seed++) {
      const v = app.newMission(seed).nodes.find((n) => n.type === 'village');
      if (v.obstacles[0].kind !== 'gate') {
        game.scene.getScene('Map').scene.restart({ seed });
        return v.obstacles[0].kind;
      }
    }
    return null;
  });
  check(kind, 'a round with another obstacle than the question gate');
  await page.waitForTimeout(300);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map')?.round?.phase === 'map',
    'the map of that round',
    30000,
  );
  await page.evaluate(() => {
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
    m.round.walkTo(m.mission.nodes.find((n) => n.type === 'village').id);
    m.round.arrive();
    m.atObstacle();
  });
  await waitFor(
    page,
    () => {
      const s = globalThis.__slidesAndIce.game.scene.getScenes(true).find((x) => !['Map', 'Hud'].includes(x.scene.key));
      return s && s.busy === false;
    },
    'the close-up is ready',
    40000,
  );
  const key = await page.evaluate(
    () =>
      globalThis.__slidesAndIce.game.scene.getScenes(true).find((s) => !['Map', 'Hud'].includes(s.scene.key)).scene.key,
  );
  const back = await page.evaluate(
    (k) =>
      globalThis.__slidesAndIce.game.scene.getScene(k).onScreen(globalThis.__slidesAndIce.game.scene.getScene(k).back),
    key,
  );
  const scale = () => page.evaluate((k) => globalThis.__slidesAndIce.game.scene.getScene(k).back.scale, key);
  const before = await scale();
  // A thumb that rests on it.
  await page.mouse.move(back.x, back.y);
  await page.mouse.down();
  check((await scale()) < before, 'the way back sinks the moment it is touched');
  await page.waitForTimeout(1800);
  await page.mouse.up();
  await page.waitForTimeout(300);
  check(
    await page.evaluate((k) => globalThis.__slidesAndIce.game.scene.isActive(k), key),
    'a resting thumb does not leave the close-up',
  );
  check(Math.abs((await scale()) - before) < 1e-6, 'and the way back comes up again');
  // A child's tap that rolls off the edge a little, while Piko has his try. (How long a tap may
  // last is checked in test/tap.test.js: a busy test machine cannot time a touch here.)
  await page.evaluate((k) => globalThis.__slidesAndIce.game.scene.getScene(k).giveHelp(2), key);
  await page.waitForTimeout(100);
  check(
    await page.evaluate((k) => globalThis.__slidesAndIce.game.scene.getScene(k).busy, key),
    'Piko is busy with his try',
  );
  await page.mouse.move(back.x - 4, back.y + 4);
  await page.mouse.down();
  await page.mouse.move(back.x + 22, back.y + 10);
  await page.mouse.up();
  await waitFor(
    page,
    `() => !globalThis.__slidesAndIce.game.scene.isActive('${key}') && globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map'`,
    'a slow tap leads back to the map',
    30000,
  );
  await finish(page, errors);
}

/** Home in the middle of a close-up: the close-up stops too, and the next start shows the map. */
export async function homeFromACloseUp(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce?.game?.scene.getScene('Map')?.round?.phase === 'map',
    'the map waits for a tap',
    30000,
  );
  const kind = await page.evaluate(() => {
    const { app, game } = globalThis.__slidesAndIce;
    for (let seed = 1; seed < 500; seed++) {
      const v = app.newMission(seed).nodes.find((n) => n.type === 'village');
      if (v.obstacles[0].kind !== 'door') {
        game.scene.getScene('Map').scene.restart({ seed });
        return v.obstacles[0].kind;
      }
    }
    return null;
  });
  check(kind, 'a round with another automat than the door');
  await page.waitForTimeout(300);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map')?.round?.phase === 'map',
    'the map of that round',
    30000,
  );
  await page.evaluate(() => {
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
    m.round.walkTo(m.mission.nodes.find((n) => n.type === 'village').id);
    m.round.arrive();
    m.atObstacle();
  });
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScenes(true).some((s) => !['Map', 'Hud'].includes(s.scene.key)),
    `the ${kind} close-up opens`,
    30000,
  );
  await tapHome(page, false);
  await waitFor(page, pagesShow, 'back on the landing page');
  check(
    !(await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScenes(true).length)),
    'no scene runs on behind the pages',
  );
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows again');
  const keys = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScenes(true).map((s) => s.scene.key));
  check(
    keys.length === 2 && keys.includes('Map') && keys.includes('Hud'),
    `only the map and Home run after the new start: ${keys}`,
  );
  await finish(page, errors);
}
