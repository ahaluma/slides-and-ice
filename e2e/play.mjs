/**
 * Play tests in a real (headless) browser: they use the built game the way a child does, by
 * tapping, and catch what unit tests can't see (an empty screen after coming back, speech that
 * goes on behind the turn picture).
 *
 *   npm run build && npm run test:e2e
 *   node e2e/play.mjs anotherWay            only the scenarios named
 *   SHOTS=/tmp/shots npm run test:e2e       also saves pictures of the scenes
 *   SHARD=2/8 PARALLEL=2 npm run test:e2e   one of eight shares, two at a time, as on GitHub
 *   SLOW=6 npm run test:e2e                 plays on a processor six times slower
 *   FPS=3 npm run test:e2e                  the game draws only three frames a second
 *
 * Each scenario has its own browser tab. Speech is replaced by a fast
 * fake that also notices lines spoken over each other. Chrome is taken from CHROME_PATH or the
 * usual places (GitHub's Ubuntu runners have Google Chrome installed).
 *
 * The rebuild adds a scenario with every step: so far the pages, the frame of the game, a
 * round on the map, the automatic door with Piko's help, the plank bridge, the seesaw bridge, the slope bridge, the
 * stone bridge, the building-plan bridge, the ball bridge, the stairs bridge and the board bridge.
 */
import { existsSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';

const SKILLS = JSON.parse(readFileSync(new URL('../src/data/skills.json', import.meta.url)));

const started = Date.now();
const CHROME = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/opt/pw-browsers/chromium',
].find((p) => p && existsSync(p));
if (!CHROME) throw new Error('No Chrome found: set CHROME_PATH');
if (!existsSync('dist/index.html')) throw new Error('Build first: npm run build');

// ---------- page helpers ----------

const PROFILE = {
  id: 'x',
  name: 'Mia',
  age: 4,
  avatar: { type: 'animal', id: 'fox' },
  friend: { animal: 'dino', name: 'Grunosaurus' },
  dailyMinutes: 60,
  lang: 'de',
  createdAt: 1,
};

async function openPage(
  browser,
  url,
  {
    viewport = { width: 1280, height: 720 },
    phone = false,
    iphone = false,
    rounds = 0,
    skills = {},
    age = PROFILE.age,
  } = {},
) {
  const page = await browser.newPage({ viewport, ...(phone || iphone ? { hasTouch: true, isMobile: true } : {}) });
  // An iPhone's Safari has no fullscreen: the page stays a tab with its bars.
  if (iphone)
    await page.addInitScript(() => {
      delete Element.prototype.requestFullscreen;
      delete Element.prototype.webkitRequestFullscreen;
    });
  // SLOW=6 makes the page's processor six times slower, like a weak phone or a busy test machine.
  if (process.env.SLOW)
    await (
      await page.context().newCDPSession(page)
    ).send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SLOW) });
  // FPS=3 lets the game draw only three frames a second, as on a GitHub machine at its busiest.
  if (process.env.FPS)
    await page.addInitScript((fps) => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => setTimeout(() => raf(cb), 1000 / fps);
    }, Number(process.env.FPS));
  const errors = [];
  page.on('pageerror', (e) =>
    errors.push(e.message + (process.env.STACK ? ' @ ' + e.stack.split('\n').slice(1, 4).join(' | ') : '')),
  );
  // The game reports what it caught itself (a step that hung, a broken step) as a warning.
  page.on('console', (m) => m.text().includes('[piko]') && errors.push(m.text().split('\n')[0]));
  await page.addInitScript(() => {
    window.__said = [];
    // A round works on every open skill, not only a few (core/skills.js, focusSkills): a seed can bring any obstacle.
    window.__focusAll = true;
    window.__overlap = [];
    window.__cancelled = 0;
    let busy = null;
    speechSynthesis.speak = (u) => {
      if (busy) window.__overlap.push(`${busy.text} || ${u.text}`);
      busy = u;
      window.__said.push(u.text);
      setTimeout(() => {
        if (busy === u) busy = null;
        u.onend?.();
      }, 25 * u.text.length);
    };
    speechSynthesis.cancel = () => {
      window.__cancelled += 1;
      busy = null;
    };
    // A device with voices, as most are. A scenario sets __noVoices to play a silent device.
    speechSynthesis.getVoices = () =>
      window.__noVoices ? [] : ['de-DE', 'en-US', 'ne-NP'].map((lang) => ({ lang, name: lang }));
    Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', {
      configurable: true,
      get: () => null,
      set: () => {},
    });
  });
  await page.goto(url);
  await page.evaluate(
    (profile) => {
      localStorage.clear();
      localStorage.setItem('piko.profiles', JSON.stringify([profile]));
    },
    { ...PROFILE, age },
  );
  // Every skill the scenario does not give counts as shown (three clean tasks), so the whole tree
  // is open except the harder skills behind a level-3 arrow, and a seed can bring any obstacle.
  {
    const all = Object.fromEntries(
      Object.keys(SKILLS).map((id) => [id, skills[id] ?? { level: 1, attempts: 0, cleanTasks: 3 }]),
    );
    // A child who has played a few rounds has grown its rounds: three tasks on the way, four after many
    // rounds (at most what its age allows). A new child starts with two.
    const stamina = { size: rounds >= 12 ? 4 : rounds >= 2 ? 3 : 2, round: null };
    await page.evaluate(
      ([n, s, st]) =>
        localStorage.setItem(
          'piko.learner.x',
          JSON.stringify({ version: 3, missionsCompleted: n, skills: s, history: [], stamina: st }),
        ),
      [rounds, all, stamina],
    );
  }
  await page.reload();
  const tap = (selector) => (phone || iphone ? page.tap(selector) : page.click(selector));
  return { page, errors, tap };
}

/** Waits until `fn` is true in the page; `fn` is a function, or its source as a string (to bake values into it). */
async function waitFor(page, fn, what, timeout = 20000) {
  const end = Date.now() + timeout;
  const test = typeof fn === 'string' ? `(${fn})()` : fn;
  while (Date.now() < end) {
    if (await page.evaluate(test)) return;
    await page.waitForTimeout(100);
  }
  const state = await page
    .evaluate(() => {
      const g = globalThis.__piko?.game;
      return JSON.stringify({
        scenes: g?.scene.getScenes(true).map((x) => x.scene.key),
        canvas: g ? [g.canvas.width, g.canvas.height, Math.round(g.scale.displaySize.width)] : null,
        paused: g?.isPaused,
        fps: g ? Math.round(g.loop.actualFps) : null, // far under 60: the machine cannot keep up
        body: document.body.className,
        said: window.__said,
      });
    })
    .catch((err) => `no state: ${err.message}`);
  throw new Error(`timed out: ${what} | ${state}`);
}

/** With SHOTS=<folder> every scenario leaves pictures of its scenes there. */
async function shot(page, name) {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
}

function check(cond, msg) {
  if (!cond) throw new Error(msg);
}

/** The game is on: both scenes run and the canvas fills the window. */
const gameShows = () => {
  const g = globalThis.__piko?.game;
  if (!g || document.body.className !== 'mode-game') return false;
  const keys = g.scene.getScenes(true).map((s) => s.scene.key);
  const box = g.canvas.getBoundingClientRect();
  // The canvas fills the screen, below the band (64 px) Safari keeps on a phone held sideways (style.css).
  return (
    keys.includes('Map') &&
    keys.includes('Hud') &&
    box.width >= innerWidth - 2 &&
    box.bottom >= innerHeight - 2 &&
    box.height >= innerHeight - 70
  );
};
const pagesShow = () =>
  document.body.className.includes('mode-page') &&
  document.getElementById('game').hidden &&
  !!document.querySelector('.player');

/**
 * Taps the Home button of the game (top middle) twice, as a parent does: the first tap only makes
 * it pulse, so a child's stray tap does not end the game.
 */
async function tapHome(page, phone) {
  const at = () =>
    page.evaluate(() => {
      const g = globalThis.__piko.game;
      const r = g.canvas.getBoundingClientRect();
      const k = r.width / g.scale.width;
      const h = g.scene.getScene('Hud').homeAt();
      return { x: r.left + h.x * k, y: r.top + h.y * k };
    });
  for (let i = 0; i < 2; i++) {
    const p = await at();
    if (phone) await page.touchscreen.tap(p.x, p.y);
    else await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(150);
  }
}

/** One tap on Home only makes it pulse; a thumb resting on it does nothing at all. */
async function homeNeedsTwoTaps(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const p = await page.evaluate(() => {
    const g = globalThis.__piko.game;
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
    await page.evaluate(() => !globalThis.__piko.game.scene.getScene('Hud').armed),
    'a resting thumb does not touch Home',
  );
  await page.mouse.click(p.x, p.y);
  check(await page.evaluate(() => !!globalThis.__piko.game.scene.getScene('Hud').armed), 'one tap makes Home pulse');
  await page.waitForTimeout(3400);
  check(
    await page.evaluate(
      () => !globalThis.__piko.game.scene.getScene('Hud').armed && document.body.className === 'mode-game',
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
async function animalCorners(browser, url) {
  const { page, errors } = await openPage(browser, url, { viewport: { width: 1280, height: 1100 } });
  await page.click('.player');
  await waitFor(page, gameShows, 'the game shows');
  await doorRound(page);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  const map = await page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Map');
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
    `() => { const s = globalThis.__piko.game.scene.getScene('Map'); const a = s.animals[${seen.i}]; return a.hops === 1 && a.restUntil > s.time.now; }`,
    `the tapped ${seen.picture} hops`,
  );
  const hop = await page.evaluate(() => ({ phase: globalThis.__piko.game.scene.getScene('Map').round.phase }));
  check(hop.phase === 'map', 'nobody walks when an animal is tapped');
  await waitFor(
    page,
    `() => { const a = globalThis.__piko.game.scene.getScene('Map').animals[${seen.i}]; return Math.abs(a.image.y - a.y) < 1; }`,
    'the animal lands where it stood',
  );
  check((await page.evaluate(() => window.__said)).length === 0, 'no animal speaks a word');
  // The first village lies beside the orchard: its close-up shows the apple tree far away.
  await tapPlace(page, await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').nextPlace()));
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  const far = await page.evaluate(() => {
    const d = globalThis.__piko.game.scene.getScene('Door');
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
async function sunSets(browser, url) {
  const { page, errors } = await openPage(browser, url);
  // 54 of the child's 60 minutes are used today.
  await page.evaluate(() => {
    const d = new Date();
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem('piko.playtime.x', JSON.stringify({ days: { [day]: 54 * 60 } }));
  });
  await page.click('.player');
  await waitFor(page, gameShows, 'the game shows');
  await waitFor(page, () => !!globalThis.__piko.game.scene.getScene('Map').sunSpot, 'the sun is drawn');
  const sky = await page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Map');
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
async function backIsQuick(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(
    page,
    () => globalThis.__piko?.game?.scene.getScene('Map')?.round?.phase === 'map',
    'the map waits for a tap',
    30000,
  );
  // The question gate stays busy while its questions are open (they have their own way back), so
  // the round is one whose first village holds another obstacle.
  const kind = await page.evaluate(() => {
    const { app, game } = globalThis.__piko;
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
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the map of that round',
    30000,
  );
  await page.evaluate(() => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    m.round.walkTo(m.mission.nodes.find((n) => n.type === 'village').id);
    m.round.arrive();
    m.atObstacle();
  });
  await waitFor(
    page,
    () => {
      const s = globalThis.__piko.game.scene.getScenes(true).find((x) => !['Map', 'Hud'].includes(x.scene.key));
      return s && s.busy === false;
    },
    'the close-up is ready',
    40000,
  );
  const key = await page.evaluate(
    () => globalThis.__piko.game.scene.getScenes(true).find((s) => !['Map', 'Hud'].includes(s.scene.key)).scene.key,
  );
  const back = await page.evaluate(
    (k) => globalThis.__piko.game.scene.getScene(k).onScreen(globalThis.__piko.game.scene.getScene(k).back),
    key,
  );
  const scale = () => page.evaluate((k) => globalThis.__piko.game.scene.getScene(k).back.scale, key);
  const before = await scale();
  // A thumb that rests on it.
  await page.mouse.move(back.x, back.y);
  await page.mouse.down();
  check((await scale()) < before, 'the way back sinks the moment it is touched');
  await page.waitForTimeout(1800);
  await page.mouse.up();
  await page.waitForTimeout(300);
  check(
    await page.evaluate((k) => globalThis.__piko.game.scene.isActive(k), key),
    'a resting thumb does not leave the close-up',
  );
  check(Math.abs((await scale()) - before) < 1e-6, 'and the way back comes up again');
  // A child's tap that rolls off the edge a little, while Piko has his try. (How long a tap may
  // last is checked in test/tap.test.js: a busy test machine cannot time a touch here.)
  await page.evaluate((k) => globalThis.__piko.game.scene.getScene(k).giveHelp(2), key);
  await page.waitForTimeout(100);
  check(await page.evaluate((k) => globalThis.__piko.game.scene.getScene(k).busy, key), 'Piko is busy with his try');
  await page.mouse.move(back.x - 4, back.y + 4);
  await page.mouse.down();
  await page.mouse.move(back.x + 22, back.y + 10);
  await page.mouse.up();
  await waitFor(
    page,
    `() => !globalThis.__piko.game.scene.isActive('${key}') && globalThis.__piko.game.scene.getScene('Map').round.phase === 'map'`,
    'a slow tap leads back to the map',
    30000,
  );
  await finish(page, errors);
}

/** Home in the middle of a close-up: the close-up stops too, and the next start shows the map. */
async function homeFromACloseUp(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(
    page,
    () => globalThis.__piko?.game?.scene.getScene('Map')?.round?.phase === 'map',
    'the map waits for a tap',
    30000,
  );
  const kind = await page.evaluate(() => {
    const { app, game } = globalThis.__piko;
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
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the map of that round',
    30000,
  );
  await page.evaluate(() => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    m.round.walkTo(m.mission.nodes.find((n) => n.type === 'village').id);
    m.round.arrive();
    m.atObstacle();
  });
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScenes(true).some((s) => !['Map', 'Hud'].includes(s.scene.key)),
    `the ${kind} close-up opens`,
    30000,
  );
  await tapHome(page, false);
  await waitFor(page, pagesShow, 'back on the landing page');
  check(
    !(await page.evaluate(() => globalThis.__piko.game.scene.getScenes(true).length)),
    'no scene runs on behind the pages',
  );
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows again');
  const keys = await page.evaluate(() => globalThis.__piko.game.scene.getScenes(true).map((s) => s.scene.key));
  check(
    keys.length === 2 && keys.includes('Map') && keys.includes('Hud'),
    `only the map and Home run after the new start: ${keys}`,
  );
  await finish(page, errors);
}

async function finish(page, errors) {
  const overlap = await page.evaluate(() => window.__overlap);
  check(!overlap.length, `speech overlapped: ${overlap.join(' / ')}`);
  check(!errors.length, `page errors: ${errors.join(' / ')}`);
  await page.close();
}

// ---------- scenarios ----------

/** Start from the child's picture, go home, start again: the game shows every time. */
async function startAndComeBack(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  for (let turn = 1; turn <= 3; turn++) {
    const before = (await page.evaluate(() => window.__said)).length;
    await tap('.player');
    await waitFor(page, gameShows, `the game shows (start ${turn})`);
    await page.waitForTimeout(300);
    // Nothing is said at a start: no hello.
    const said = (await page.evaluate(() => window.__said)).slice(before);
    check(!said.some((line) => line.includes('Mia')), `no hello at start ${turn}, said: ${said.join(' | ')}`);
    await tapHome(page, false);
    await waitFor(page, pagesShow, `back on the landing page (start ${turn})`);
  }
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('piko.playtime.x') ?? 'null'));
  check(stored && Object.values(stored.days)[0] > 0, 'play time is counted');
  check(
    !(await page.evaluate(() => Object.keys(localStorage).some((k) => k.includes('mission')))),
    'no round is stored',
  );
  await finish(page, errors);
}

/** A phone held upright: the turn picture covers the game and the game waits; turned, it goes on. */
async function turnThePhone(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, { viewport: { width: 390, height: 844 }, phone: true });
  await tap('.player');
  await waitFor(page, () => globalThis.__piko?.game?.isPaused === true, 'the game waits behind the turn picture');
  check(
    await page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display === 'flex'),
    'the turn picture shows',
  );
  check((await page.evaluate(() => window.__cancelled)) > 0, 'the voice stops behind the turn picture');
  await page.setViewportSize({ width: 844, height: 390 });
  await waitFor(page, () => globalThis.__piko.game.isPaused === false, 'the game goes on in landscape');
  await waitFor(page, gameShows, 'the game fills the turned screen');
  check(
    await page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display === 'none'),
    'the turn picture is gone',
  );
  await tapHome(page, true);
  await waitFor(page, pagesShow, 'back on the landing page');
  await finish(page, errors);
}

/**
 * After the first visit the game works without a network: the worker has put every file of the
 * build into its cache. And the files of an older build do not stay in the cache for ever.
 */
async function offlineAfterFirstVisit(browser, url) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.evaluate((profile) => localStorage.setItem('piko.profiles', JSON.stringify([profile])), PROFILE);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  // A file of an older build, as an update leaves it behind.
  await page.evaluate(async () =>
    (await caches.open('piko-v4')).put(new URL('assets/main-old.js', location.href).href, new Response('old')),
  );
  await context.setOffline(true);
  await page.reload();
  await waitFor(page, pagesShow, 'the landing page without a network, after one visit');
  await waitFor(
    page,
    async () => !(await (await caches.open('piko-v4')).match(new URL('assets/main-old.js', location.href).href)),
    'the file of the older build leaves the cache',
  );
  check(
    await page.evaluate(async () =>
      (await (await caches.open('piko-v4')).keys()).some((r) => /assets\/main-.*\.js$/.test(r.url)),
    ),
    'the game itself stays in the cache',
  );
  await page.click('.player');
  await waitFor(page, gameShows, 'the game starts without a network');
  check(!errors.length, `page errors: ${errors.join(' / ')}`);
  await context.close();
}

/** In the parent area a parent picks one obstacle (here the stone bridge with two magic machines) and plays only that. */
async function parentsPractiseOne(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await page.goto(`${url}#eltern`);
  const [a, b] = (await page.textContent('#parents')).match(/\d+/g).map(Number);
  for (const d of String(a * b)) await page.click(`#parents .pad-key >> text="${d}"`);
  await page.click('#parents .pad-ok');
  await page.waitForSelector('[data-practice=kind]');
  const kinds = await page.$$eval('[data-practice=kind] option', (o) => o.map((x) => x.value.split(':')[0]));
  check(
    ['door', 'planks', 'stones', 'board'].every((k) => kinds.includes(k)),
    'every automat and bridge can be picked',
  );
  check(!(await page.$('[data-practice=machine]')), 'the magic machine is offered only where an obstacle takes it');
  await page.selectOption('[data-practice=kind]', 'stones:shapes');
  await page.selectOption('[data-practice=level]', '2');
  await page.selectOption('[data-practice=machine]', '3');
  await page.click('[data-practice=play]');
  await waitFor(
    page,
    () => globalThis.__piko?.game?.scene.getScene('Map')?.round?.phase === 'map',
    'the map of the practice round',
    30000,
  );
  const tasks = await page.evaluate(() =>
    Object.values(globalThis.__piko.game.scene.getScene('Map').mission.tasks).map((t) => ({
      obstacle: t.obstacle,
      difficulty: t.difficulty,
      machine: t.machine?.level ?? 0,
    })),
  );
  check(
    tasks.length === 1 && tasks[0].obstacle === 'stones' && tasks[0].difficulty === 2 && tasks[0].machine === 3,
    'the round has just the stone bridge, level 2, with two machines',
  );
  const at = await page.evaluate(() => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    return m.screenOf(m.mission.edges.find((e) => e.type === 'bridge').id);
  });
  await page.mouse.click(at.x, at.y);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Stones'), 'the stone bridge opens', 40000);
  check(await page.evaluate(() => !!globalThis.__piko.game.scene.getScene('Stones').magic), 'with the magic machine');
  await finish(page, errors);
}

/** The parent area opens behind its question and lets a parent try the game without a profile. */
async function parentsTryTheGame(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await page.goto(`${url}#eltern`);
  const question = await page.textContent('#parents');
  const [a, b] = question.match(/\d+/g).map(Number);
  check(!(await page.$('#parents input')), 'no text field: the phone keyboard would cover the page');
  for (const d of String(a * b)) await page.click(`#parents .pad-key >> text="${d}"`);
  await page.click('#parents .pad-ok');
  await page.waitForSelector('#parents .card');
  check((await page.textContent('#parents')).includes('Mia'), 'the parent area lists the child');
  await page.click('text=▶');
  await waitFor(page, gameShows, 'the game shows for a guest');
  check(
    await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').sun === null),
    'a guest has no play time and sees no sun',
  );
  await tapHome(page, false);
  await waitFor(
    page,
    () => document.body.className.includes('mode-page') && !document.getElementById('parents').hidden,
    'back in the parent area',
  );
  check(
    !(await page.evaluate(() => Object.keys(localStorage).some((k) => k.includes('guest')))),
    'a guest leaves nothing on the device',
  );
  await finish(page, errors);
}

const phaseIs = (page, phase) =>
  page.evaluate((p) => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === p, phase);

/** Taps a place of the map, or the middle of a bridge. */
async function tapPlace(page, id) {
  const p = await page.evaluate((x) => globalThis.__piko.game.scene.getScene('Map').screenOf(x), id);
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
    globalThis.__piko.game.scene.getScene('Map').round.phase === 'map' &&
    !keys.some((k) => globalThis.__piko.game.scene.isActive(k));
  const walks = (keys) =>
    globalThis.__piko.game.scene.getScene('Map').round.phase !== 'map' ||
    keys.some((k) => globalThis.__piko.game.scene.isActive(k));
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

const doorReady = () => {
  const g = globalThis.__piko.game;
  return g.scene.isActive('Door') && g.scene.getScene('Door').busy === false;
};
const doorState = (page) =>
  page.evaluate(() => {
    const d = globalThis.__piko.game.scene.getScene('Door');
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
async function throwBall(page) {
  const inside = () => page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').inside.length);
  const before = await inside();
  for (let attempt = 0; attempt < 3; attempt++) {
    const [from, to] = await page.evaluate(() => {
      const d = globalThis.__piko.game.scene.getScene('Door');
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

async function pressButton(page) {
  const at = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').screenOf('button'));
  await page.mouse.click(at.x, at.y);
}

/**
 * Plays the automatic door that is on. With `wrongFirst` the child first throws in one ball too
 * many and sees the balls come back; then it throws in the right amount and the door opens.
 */
async function playDoor(page, { wrongFirst = false } = {}) {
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
      await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').busy),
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
    () => !globalThis.__piko.game.scene.isActive('Door'),
    'through the door and onto the slide',
    60000,
  );
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Map'), 'down the slide and back on the map', 60000);
  return start;
}

/** After a close-up the map goes on (the ice-cream shop waits only at the end of the round). */
async function passIceCream(page) {
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map').round.phase !== 'reward',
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
async function playShop(page, { pick = 'biggest' } = {}) {
  await waitFor(
    page,
    () => {
      const g = globalThis.__piko.game;
      return g.scene.isActive('IceCream') && g.scene.getScene('IceCream').isBusy === false;
    },
    'the bear holds out the cards',
    40000,
  );
  const said = (await page.evaluate(() => window.__said)).length;
  const { choices, at, n } = await page.evaluate((pick) => {
    const s = globalThis.__piko.game.scene.getScene('IceCream');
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
      const s = globalThis.__piko.game.scene.getScene('IceCream');
      return s.child.body.cones?.length && s.piko.body.cones?.length;
    },
    'the child and the friend each have an ice cream',
    40000,
  );
  const scoops = await page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('IceCream');
    return [s.child.body.cones[0].scoops, s.piko.body.cones[0].scoops];
  });
  check(scoops[0] === n && scoops[1] === n, `as many scoops as the card shows, for both (${scoops} for ${n})`);
  await waitFor(
    page,
    () => !!globalThis.__piko.game.scene.getScene('Hud').next || globalThis.__piko.game.scene.isActive('GoodNight'),
    'both eat on the bench, then "next"',
    30000,
  );
  await shot(page, `shop-2-bench-${pick}`);
  check((await page.evaluate(() => window.__said)).length === said, 'nobody says a word at the shop');
  return { choices, n };
}

/** Plays the round that is on: taps the next place on the way, again and again, until home. */
async function playHome(page, what, { shop = true } = {}) {
  // Where nothing is left on the way, both walk home by themselves.
  await waitFor(
    page,
    () => ['map', 'home', 'end'].includes(globalThis.__piko.game.scene.getScene('Map')?.round?.phase),
    `${what}: the child may walk`,
    30000,
  );
  for (let taps = 0; taps < 30; taps++) {
    if (await phaseIs(page, 'home'))
      await waitFor(
        page,
        () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'end',
        `${what}: home`,
        30000,
      );
    if (await phaseIs(page, 'end')) {
      if (shop && (await page.evaluate(() => globalThis.__piko.game.scene.isActive('IceCream')))) await playShop(page);
      return taps;
    }
    if (await phaseIs(page, 'map')) {
      const next = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').nextPlace());
      await walkTowards(page, next);
    }
    await waitFor(
      page,
      () =>
        ['map', 'end'].includes(globalThis.__piko.game.scene.getScene('Map').round.phase) ||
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
        ].some((k) => globalThis.__piko.game.scene.isActive(k)),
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
        ].find((k) => globalThis.__piko.game.scene.isActive(k)) ?? null,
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
        () => ['map', 'walking', 'home', 'end'].includes(globalThis.__piko.game.scene.getScene('Map').round.phase),
        `${what}: the map goes on after the ${closeUp}`,
        40000,
      );
    }
  }
  throw new Error(`${what}: not home after 30 taps`);
}

/** Taps the big "next" button (bottom right, in game coordinates). */
async function tapNext(page) {
  if (
    await page.evaluate(
      () =>
        globalThis.__piko.game.scene.isActive('IceCream') && !globalThis.__piko.game.scene.getScene('IceCream').chosen,
    )
  )
    await playShop(page);
  // The button grows in first; on a slow machine a tap while it is still small misses it, so the
  // finger waits until it is full size, and taps again while it is still there.
  for (let tries = 0; tries < 4; tries++) {
    await waitFor(
      page,
      () => globalThis.__piko.game.scene.getScene('Hud').next?.scale >= 1,
      'the next button shows',
      20000,
    );
    const p = await page.evaluate(() => {
      const g = globalThis.__piko.game;
      const r = g.canvas.getBoundingClientRect();
      const k = r.width / g.scale.width;
      return { x: r.left + (g.scale.width - 120) * k, y: r.top + (g.scale.height - 110) * k };
    });
    await page.mouse.click(p.x, p.y);
    const end = Date.now() + 5000;
    while (Date.now() < end) {
      if (await page.evaluate(() => !globalThis.__piko.game.scene.getScene('Hud').next)) return;
      await page.waitForTimeout(100);
    }
  }
  throw new Error('a tap on the next button is not taken');
}

/**
 * Starts the round over with one whose first village (the first stop on every way) is a ball
 * automat: for the scenarios about the ball automat. Call right after the game shows.
 */
async function doorRound(page) {
  const ok = await page.evaluate(() => {
    const { app, game } = globalThis.__piko;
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
  await page.evaluate(() => (globalThis.__piko.app.newMission = globalThis.__newMission));
}

/**
 * A child's first round: nothing is said and nothing points, the shop invites by blinking.
 * The child taps the shop and comes to the automatic door. One wrong answer, then the right one,
 * down the slide and on to the shop: the smallest card gives ice cream too. Then the next round.
 */
async function firstRoundOnTheMap(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await doorRound(page);
  check(await phaseIs(page, 'intro'), 'the round starts with the greeting');
  const first = await page.evaluate(() => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    return { nodes: m.mission.nodes.length, goal: m.mission.goal, seed: m.mission.seed };
  });
  // A tap during the greeting does nothing: the child cannot walk off while Piko talks.
  await tapPlace(page, first.goal);
  check(await phaseIs(page, 'intro'), 'a tap during the greeting is ignored');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  check(
    !(await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').signs.length)),
    'no hand and no instruction: the shop invites by itself',
  );
  check(
    (await page.evaluate(() => window.__said)).length === 0,
    `nothing is said at the start, not even a hello (${(await page.evaluate(() => window.__said)).join(' | ')})`,
  );
  // The child taps home right away: the way is closed at the village, so the walk stops there.
  await tapPlace(page, first.goal);
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase !== 'map', 'the child walks');
  // The walk ends at the village: the close-up of the automatic door opens.
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  const door = await doorState(page);
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the door');
  check(
    door.digit ? door.digit === String(door.target) : door.shown === door.target,
    `the display shows the question without sound (${door.type})`,
  );
  check(
    await page.evaluate(() => !!globalThis.__piko.game.scene.getScene('Door').arrow),
    'an arrow points at the slot',
  );
  await shot(page, 'door-1-question');
  // The way back is there from the start. Looking and leaving is no try: nothing is recorded.
  const back = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').screenOf('back'));
  check(back && back.x > 0 && back.y > 0, 'every close-up has a way back to the map');
  await page.mouse.click(back.x, back.y);
  await waitFor(
    page,
    () =>
      !globalThis.__piko.game.scene.isActive('Door') &&
      globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
    'back on the map',
    30000,
  );
  check(
    (await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').round.results.length)) === 0,
    'looking at the door and going back is not counted as a try',
  );
  await tapPlace(page, first.goal);
  await waitFor(page, doorReady, 'the door is ready again', 40000);
  // A ball let go beside the slot rolls back: nothing is thrown in by accident.
  const miss = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').screenOf('ball'));
  await page.mouse.move(miss.x, miss.y);
  await page.mouse.down();
  await page.mouse.move(miss.x - 120, miss.y - 160, { steps: 3 });
  await page.mouse.up();
  check((await doorState(page)).inside === door.inside, 'a ball let go beside the slot is not thrown in');
  await page.waitForTimeout(400);
  await playDoor(page, { wrongFirst: true });
  await passIceCream(page);
  // Every village is closed: the second and last village comes on the way.
  await playHome(page, 'first round', { shop: false });
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'end',
    'the child comes to the ice-cream shop',
    60000,
  );
  const home = await page.evaluate(() => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    const goal = m.byId[m.mission.goal];
    const learner = JSON.parse(localStorage.getItem('piko.learner.x'));
    return {
      far: Math.hypot(m.child.x - goal.x * 170, m.child.y - goal.y * 170),
      open: m.round.solved.size,
      stored: learner.missionsCompleted,
      history: learner.history,
    };
  });
  check(home.far < 140, `the child stands at the shop (${Math.round(home.far)} px away)`);
  check(home.open >= 1, 'the door on the way is open');
  check(home.stored === 1, `the round is counted, stored: ${home.stored}`);
  check(
    home.history.length === 2 && home.history[0].solved && home.history[0].mistakes === 1,
    `the learner model knows: two tasks, the first solved after one wrong answer (${JSON.stringify(home.history)})`,
  );
  // The smaller card gives ice cream too: nobody goes away empty.
  await playShop(page, { pick: 'smallest' });
  await tapNext(page);
  await waitFor(
    page,
    () => {
      const m = globalThis.__piko.game.scene.getScene('Map');
      return m.round.phase === 'intro' || m.round.phase === 'map';
    },
    'a new round starts',
  );
  const second = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').mission.seed);
  check(second !== first.seed, 'the next round is a new one');
  check(!(await page.evaluate(() => globalThis.__piko.game.scene.getScene('Hud').next)), 'the next button is gone');
  await playHome(page, 'second round');
  check(
    (await page.evaluate(() => JSON.parse(localStorage.getItem('piko.learner.x')).missionsCompleted)) === 2,
    'the second round is counted',
  );
  await tapHome(page, false);
  await waitFor(page, pagesShow, 'back on the landing page');
  await finish(page, errors);
}

// ---------- the plank bridge ----------

const planksReady = () => {
  const g = globalThis.__piko.game;
  return g.scene.isActive('Planks') && g.scene.getScene('Planks').busy === false;
};
const planksState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Planks');
    return {
      open: [...s.deck.open],
      mistakes: s.deck.mistakes,
      help: s.help.level,
      canFail: s.help.canFail,
      board: s.choices.length,
      wanted: s.task.params.choices.length,
      type: s.task.type,
      arrow: !!s.arrow,
      back: !!s.back,
      won: s.won,
    };
  });

/** Drags a plank of the board ('right' or 'wrong' for the next gap) to the gap, or `beside` it, the way a finger does. */
async function dragPlank(page, which, { beside = false } = {}) {
  const [from, gap] = await page.evaluate((w) => {
    const s = globalThis.__piko.game.scene.getScene('Planks');
    return [s.screenOf(w), s.screenOf('gap')];
  }, which);
  check(from && gap, `there is a ${which} plank on the board and a gap`);
  const to = beside ? { x: gap.x, y: gap.y - 230 } : { x: gap.x, y: gap.y - 6 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
}

/** Lays the right plank into every gap and waits until the slide is over and the map is back. */
async function playPlanks(page) {
  for (let i = 0; i < 6; i++) {
    await waitFor(
      page,
      () =>
        !globalThis.__piko.game.scene.isActive('Planks') ||
        globalThis.__piko.game.scene.getScene('Planks').won ||
        globalThis.__piko.game.scene.getScene('Planks').busy === false,
      'the bridge is ready for the child',
      60000,
    );
    if (!(await page.evaluate(() => globalThis.__piko.game.scene.isActive('Planks'))) || (await planksState(page)).won)
      break;
    // With the plus-1 machine a gap whose plank is not on the board gets one made by the machine.
    if (!(await screenOf(page, 'Planks', 'right'))) {
      await dragTo(page, 'Planks', 'raw', 'machine');
      await waitFor(page, readyAt('Planks'), 'the machine made a plank', 30000);
      await dragTo(page, 'Planks', 'out', 'gap');
    } else await dragPlank(page, 'right');
    await page.waitForTimeout(350);
  }
  await waitFor(
    page,
    () => !globalThis.__piko.game.scene.isActive('Planks'),
    'both are over the bridge and down the slide',
    60000,
  );
}

const CLOSE_UPS = [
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

/** If a close-up is open, the child plays it to the end and the map goes on. Returns its name, or null. */
async function playOnTheWay(page) {
  const open = await page.evaluate(
    (keys) => keys.find((k) => globalThis.__piko.game.scene.isActive(k)) ?? null,
    CLOSE_UPS,
  );
  if (!open) return null;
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
  }[open](page);
  await passIceCream(page);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
    `the map goes on after the ${open}`,
    40000,
  );
  return open;
}

/** Starts a round that has a bridge of `kind` with a task of `type`, and walks to the bridge (doors on the way are played). */
async function walkToBridge(page, kind, type, machine = false) {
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
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the first greeting ends',
    30000,
  );
  const seed = await page.evaluate(
    ([kind, want, machine]) => {
      const { app } = globalThis.__piko;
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
    globalThis.__piko.director.clear();
    globalThis.__piko.game.scene.start('Map', { seed });
  }, seed);
  await page.waitForTimeout(300);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the greeting ends',
    40000,
  );
  const bridge = await page.evaluate(
    ([kind, want, machine]) => {
      const m = globalThis.__piko.game.scene.getScene('Map');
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
        ].some((k) => globalThis.__piko.game.scene.isActive(k)) ||
        globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
      'the walk ends',
      40000,
    );
    if (await page.evaluate((k) => globalThis.__piko.game.scene.isActive(k), scene)) return bridge;
    // Another place on the way (a door, another bridge) is played first.
    await playOnTheWay(page);
  }
  throw new Error(`the ${kind} bridge was not reached`);
}

/**
 * The plank bridge with a pattern: the question shows without a word, a plank let go beside the
 * gap goes back, a wrong plank falls back and is noticed. Piko helps one level at a time: his
 * hand shows the way, then he lays a plank himself (the wrong one here), then comes the rescue
 * or the offer of another way. Over the bridge, down the slide, on to the far bank and home.
 */
async function plankBridge(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const bridge = await walkToBridge(page, 'planks', 'pattern-row');
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, planksReady, 'the bridge is ready for the child', 40000);
  const start = await planksState(page);
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the bridge');
  check(
    start.open.length >= 1 && start.board === start.wanted && start.arrow,
    `gaps, the planks of the board and an arrow show the question (${JSON.stringify(start)})`,
  );
  await shot(page, 'planks-1-question');

  await dragPlank(page, 'right', { beside: true });
  await page.waitForTimeout(500);
  const beside = await planksState(page);
  check(
    beside.open.length === start.open.length && beside.mistakes === 0 && beside.board === start.board,
    'a plank let go beside the gap goes back to the board and is no mistake',
  );

  await dragPlank(page, 'wrong');
  await page.waitForTimeout(150);
  check(
    await page.evaluate(() => globalThis.__piko.game.scene.getScene('Planks').busy),
    'a wrong plank gets a reaction at once',
  );
  await waitFor(page, planksReady, 'first mistake: the child may go on', 40000);
  const first = await planksState(page);
  check(
    first.mistakes === 1 && first.open.length === start.open.length && first.board === start.board,
    'the wrong plank is back on the board and the gap is open',
  );
  check(first.help === 1 && first.arrow, 'after the first mistake the hand shows the way, and the arrow is back');

  // Piko's try: here he takes the wrong plank (he is right only about every second time).
  await page.evaluate(() => {
    window.__random = Math.random;
    Math.random = () => 0.9;
  });
  const before = (await page.evaluate(() => window.__said)).length;
  await dragPlank(page, 'wrong');
  await page.waitForTimeout(150);
  await waitFor(page, planksReady, 'second mistake: the child may go on', 60000);
  await page.evaluate(() => (Math.random = window.__random));
  const second = await planksState(page);
  check(
    second.help === 2 && (await page.evaluate(() => window.__said)).length === before + 1,
    'after the second mistake Piko says that he tries',
  );
  check(
    second.mistakes === 2 && second.open.length === start.open.length,
    `Piko's wrong plank fell back and is not the child's mistake (${JSON.stringify(second)})`,
  );
  await shot(page, 'planks-2-piko-tried');

  await dragPlank(page, 'wrong');
  await page.waitForTimeout(150);
  await waitFor(
    page,
    () =>
      !globalThis.__piko.game.scene.isActive('Planks') ||
      globalThis.__piko.game.scene.getScene('Planks').won ||
      globalThis.__piko.game.scene.getScene('Planks').busy === false,
    'third mistake: the game goes on',
    60000,
  );
  const third = await planksState(page);
  if (start.canFail) {
    check(
      third.help === 4 && third.back && third.open.length === start.open.length,
      'where there is another way, Piko offers it and lays nothing himself',
    );
  } else {
    check(
      third.help === 3 && third.open.length === start.open.length - 1,
      'with no other way, the right plank goes into the gap by itself',
    );
  }
  await shot(page, 'planks-3-last-help');
  await playPlanks(page);
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase !== 'reward', 'the map is back');
  const after = await page.evaluate((bridge) => {
    const m = globalThis.__piko.game.scene.getScene('Map');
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
    `the bridge is whole and the child is on its far side (${JSON.stringify(after)})`,
  );
  const stands = await page.evaluate(() => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    const node = m.byId[m.round.at];
    return {
      phase: m.round.phase,
      away: Math.hypot(m.child.x - node.x * 170, m.child.y - node.y * 170),
      seen: m.cameras.main.worldView.contains(m.child.x, m.child.y),
    };
  });
  if (stands.phase === 'map')
    check(
      stands.away > 40 && stands.seen,
      `after the slide the child stands past the bridge on the way, not on a place (${Math.round(stands.away)} px from the next place)`,
    );
  check(
    after.result.solved && after.result.mistakes === 3 && after.result.taskType === 'pattern-row',
    `the round knows: solved after three mistakes (${JSON.stringify(after.result)})`,
  );
  await page.waitForTimeout(1200);
  await shot(page, 'planks-4-far-bank');
  await playHome(page, 'after the bridge');
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('piko.learner.x')).history);
  check(
    history.some((h) => h.taskType === 'pattern-row' || h.type === 'pattern-row' || h.skill === 'pattern'),
    `the learner model keeps the bridge (${JSON.stringify(history).slice(0, 300)})`,
  );
  await finish(page, errors);
}

/** The plank bridge with numbers in order: the planks show amounts, and the child lays the missing number. */
async function numberBridge(browser, url) {
  // A child that counts well: number rows open when counting is at level 2.
  const skill = (level) => ({ level, attempts: 6, successes: 6, recent: [], fails: 0, eased: false, review: null });
  const { page, errors, tap } = await openPage(browser, url, {
    rounds: 12,
    skills: { count: skill(2), 'number-sequence': skill(2) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToBridge(page, 'planks', 'number-row');
  await waitFor(page, planksReady, 'the bridge is ready for the child', 40000);
  const start = await planksState(page);
  check(start.type === 'number-row' && start.open.length >= 1, 'numbers are missing on the bridge');
  await shot(page, 'planks-5-numbers');
  await playPlanks(page);
  const result = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').round.results.at(-1));
  check(
    result.solved && result.mistakes === 0 && result.maxHelp === 0,
    `laid right at once, without help (${JSON.stringify(result)})`,
  );
  await finish(page, errors);
}

// ---------- the bridges with empty places: stones, building plan, stairs ----------

const gapState = (page, scene) =>
  page.evaluate((k) => {
    const s = globalThis.__piko.game.scene.getScene(k);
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
async function dragPiece(page, scene, which, { beside = false } = {}) {
  const [from, place] = await page.evaluate(
    ([k, w]) => {
      const s = globalThis.__piko.game.scene.getScene(k);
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
async function playGap(page, scene) {
  for (let i = 0; i < 10; i++) {
    await waitFor(
      page,
      `() => !globalThis.__piko.game.scene.isActive('${scene}') || globalThis.__piko.game.scene.getScene('${scene}').won || globalThis.__piko.game.scene.getScene('${scene}').busy === false`,
      `the ${scene} bridge is ready for the child`,
      60000,
    );
    if (
      await page.evaluate(
        (k) => !globalThis.__piko.game.scene.isActive(k) || globalThis.__piko.game.scene.getScene(k).won,
        scene,
      )
    )
      break;
    await dragPiece(page, scene, 'right');
    await page.waitForTimeout(350);
  }
  await waitFor(
    page,
    `() => !globalThis.__piko.game.scene.isActive('${scene}')`,
    `both are over the ${scene} bridge and down the slide`,
    60000,
  );
}
/** A bridge that may have a magic machine (stones, stairs): a place that no piece fits gets one made by the machine first. */
async function playMachineGap(page, scene) {
  const magic = await page.evaluate((k) => !!globalThis.__piko.game.scene.getScene(k).magic, scene);
  if (!magic) return playGap(page, scene);
  const ready = readyAt(scene);
  for (let i = 0; i < 12; i++) {
    await waitFor(page, ready, `the ${scene} bridge is ready for the child`, 60000);
    if (
      await page.evaluate(
        (k) => !globalThis.__piko.game.scene.isActive(k) || globalThis.__piko.game.scene.getScene(k).won,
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
    `() => !globalThis.__piko.game.scene.isActive('${scene}')`,
    `both are over the ${scene} bridge and down the slide`,
    60000,
  );
}
const playStones = (page) => playMachineGap(page, 'Stones');
const readyAt = (scene) =>
  `() => !globalThis.__piko.game.scene.isActive('${scene}') || globalThis.__piko.game.scene.getScene('${scene}').won || (globalThis.__piko.game.scene.getScene('${scene}').busy === false && !globalThis.__piko.game.scene.getScene('${scene}').resting)`;
const magicReady = () =>
  !globalThis.__piko.game.scene.isActive('Stones') ||
  globalThis.__piko.game.scene.getScene('Stones').won ||
  globalThis.__piko.game.scene.getScene('Stones').busy === false;
const screenOf = (page, scene, what) =>
  page.evaluate(([k, w]) => globalThis.__piko.game.scene.getScene(k).screenOf(w), [scene, what]);

/** Drags one thing of a close-up onto another, the way a finger does. */
async function dragTo(page, scene, what, where) {
  const [from, to] = [await screenOf(page, scene, what), await screenOf(page, scene, where)];
  check(from && to, `there is a ${what} and a ${where}`);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
}

const magicState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Stones');
    return {
      open: [...s.slots.open],
      mistakes: s.slots.mistakes,
      help: s.help.level,
      runs: s.magic?.runs ?? null,
      testerRuns: s.testerRuns ?? 0,
      out: s.magic?.out ?? null,
      tester: s.testerImg ? { x: Math.round(s.testerImg.x), y: Math.round(s.testerImg.y) } : null,
      won: s.won,
    };
  });

/**
 * The stone bridge with the magic machine, for a child who has learned the stone bridge. The holes
 * show colours and a stone is missing; the machine shows what it does. The test stone may go
 * through as often as the child likes: no mistake. A raw stone dropped into a hole is a mistake;
 * through the machine it comes out right and fits. The machine counts for its own skill.
 */
async function magicMachine(browser, url, { level = 1, age = 5, shots = 'magic' } = {}) {
  const skills = {
    count: { level: 2, attempts: 6 },
    shapes: { level: 2, attempts: 8, review: { level: 1, step: 0, due: 99999 } },
    transform: { level, attempts: 6 },
  };
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, skills, age });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToBridge(page, 'stones', 'shapes', true);
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, magicReady, 'the stone bridge with the machine is ready', 40000);
  const start = await magicState(page);
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the machine');
  const rules = await page.evaluate(() =>
    globalThis.__piko.game.scene
      .getScene('Stones')
      .params.machine.rules.map((r) => r.feature)
      .join('+'),
  );
  check(
    rules === { 1: 'color', 2: 'shape', 3: 'color+shape' }[level],
    `level ${level} of the machine changes ${rules}`,
  );
  check(
    start.testerRuns === 1 && start.runs === 0 && start.tester,
    `a child who does not know the machine sees the test stone go through once (${JSON.stringify(start)})`,
  );
  const home = start.tester;
  await shot(page, `${shots}-1-question`);

  // The test stone: through the machine and back home, no mistake, no stone changed.
  await dragTo(page, 'Stones', 'tester', 'machine');
  await page.waitForTimeout(1300);
  await shot(page, `${shots}-2-tester-out`);
  await waitFor(page, magicReady, 'the test stone is back', 20000);
  const tried = await magicState(page);
  check(
    tried.testerRuns === 2 &&
      tried.runs === 0 &&
      tried.mistakes === 0 &&
      tried.out === null &&
      tried.tester.x === home.x &&
      tried.tester.y === home.y,
    `the test stone is home again and nothing counts (${JSON.stringify(tried)})`,
  );

  // A raw stone straight into the hole that needs the machine does not fit: a mistake.
  for (let i = 0; i < 6 && !(await screenOf(page, 'Stones', 'raw')); i++) {
    await dragPiece(page, 'Stones', 'right');
    await page.waitForTimeout(400);
    await waitFor(page, magicReady, 'the next hole', 20000);
  }
  await dragTo(page, 'Stones', 'raw', 'gap');
  await page.waitForTimeout(150);
  await waitFor(page, magicReady, 'after the mistake', 20000);
  const wrong = await magicState(page);
  check(wrong.mistakes === 1, `a raw stone does not fit before the machine (${JSON.stringify(wrong)})`);

  // Through the machine it comes out changed and waits at the mouth; then it fits.
  await dragTo(page, 'Stones', 'raw', 'machine');
  await waitFor(page, magicReady, 'the machine made a stone', 20000);
  const made = await magicState(page);
  check(
    made.out !== null && made.mistakes === 1,
    `the stone waits at the machine's mouth, and that is no mistake (${JSON.stringify(made)})`,
  );
  await shot(page, `${shots}-3-made`);
  await dragTo(page, 'Stones', 'out', 'gap');
  await page.waitForTimeout(600);
  await waitFor(page, magicReady, 'the made stone went in', 20000);
  const fitted = await magicState(page);
  check(fitted.open.length === made.open.length - 1 || fitted.won, `the made stone fits (${JSON.stringify(fitted)})`);
  await shot(page, `${shots}-4-fits`);

  await playStones(page);
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase !== 'reward', 'the map is back');
  const learned = await page.evaluate(() => {
    const { app } = globalThis.__piko;
    return app.learner.history
      .slice(-2)
      .map((r) => ({ skill: r.skill, taskType: r.taskType, solved: r.solved, difficulty: r.difficulty }));
  });
  check(
    learned[0].skill === 'shapes' &&
      learned[0].difficulty === 1 &&
      learned[1].skill === 'transform' &&
      learned[1].taskType === 'magic' &&
      learned[1].solved,
    `the bridge counts for shapes and the machine for transforming (${JSON.stringify(learned)})`,
  );
  await finish(page, errors);
}
/**
 * The minus-1 machine at the lift or the stairs: the test piece goes through and comes back, nothing
 * counts. A raw piece (one higher than the missing one) does not fit as it is: a mistake. Through
 * the machine it comes out one less and fits. A piece put in again comes out as it went in.
 */
async function minusChecks(page, scene, shots) {
  const state = () =>
    page.evaluate((k) => {
      const s = globalThis.__piko.game.scene.getScene(k);
      return {
        open: [...s.slots.open],
        mistakes: s.slots.mistakes,
        runs: s.magic?.runs ?? null,
        testerRuns: s.testerRuns ?? 0,
        out: s.magic?.out ?? null,
        won: !!s.won,
        rules: s.params.machine?.rules,
      };
    }, scene);
  const ready = readyAt(scene);
  await waitFor(page, ready, `the ${scene} with the machine is ready`, 40000);
  const start = await state();
  check(
    start.rules?.length === 1 && start.rules[0].add === -1,
    `the machine takes one away (${JSON.stringify(start.rules)})`,
  );
  check(
    start.testerRuns === 1 && start.runs === 0,
    `a child who does not know the machine sees the test piece go through once (${JSON.stringify(start)})`,
  );
  await shot(page, `${shots}-1-question`);

  await dragTo(page, scene, 'tester', 'machine');
  await page.waitForTimeout(1300);
  await shot(page, `${shots}-2-tester-out`);
  await waitFor(page, ready, 'the test piece is back', 20000);
  const tried = await state();
  check(
    tried.testerRuns === 2 && tried.runs === 0 && tried.mistakes === 0 && tried.out === null,
    `the test piece is home again and nothing counts (${JSON.stringify(tried)})`,
  );

  for (let i = 0; i < 6 && !(await screenOf(page, scene, 'raw')); i++) {
    await dragTo(page, scene, 'right', 'gap');
    await page.waitForTimeout(400);
    await waitFor(page, ready, 'the next gap', 20000);
  }
  await dragTo(page, scene, 'raw', 'gap');
  await page.waitForTimeout(150);
  await waitFor(page, ready, 'after the mistake', 30000);
  check((await state()).mistakes === 1, 'the raw piece does not fit before the machine');

  await dragTo(page, scene, 'raw', 'machine');
  await waitFor(page, ready, 'the machine made a piece', 20000);
  const made = await state();
  check(
    made.out !== null && made.runs === 1 && made.mistakes === 1,
    `the piece waits at the mouth, and that is no mistake (${JSON.stringify(made)})`,
  );
  await shot(page, `${shots}-3-made`);
  // Put in again, it comes out as it went in: the machine changes a piece once.
  const value = () =>
    page.evaluate(
      ([k, id]) => {
        const s = globalThis.__piko.game.scene.getScene(k);
        return (s.params.pieces ?? s.params.blocks).find((x) => x.id === id);
      },
      [scene, made.out],
    );
  const once = await value();
  await dragTo(page, scene, 'out', 'machine');
  await waitFor(page, ready, 'the machine had the piece again', 20000);
  check(
    JSON.stringify(await value()) === JSON.stringify(once),
    'a piece goes through once: put in again it stays as it is',
  );
  await dragTo(page, scene, 'out', 'gap');
  await page.waitForTimeout(600);
  await waitFor(page, ready, 'the made piece went in', 20000);
  const fitted = await state();
  check(fitted.open.length === made.open.length - 1 || fitted.won, `the made piece fits (${JSON.stringify(fitted)})`);
  await shot(page, `${shots}-4-fits`);
}

/**
 * The plank bridge with numbers and the plus-1 machine: the test plank goes through and comes back,
 * nothing counts. The plank one less does not fit the gap as it is: a mistake. Through the
 * machine it comes out one more and fits; a new plank of its old kind appears on the board.
 */
async function plusPlanks(browser, url) {
  const skills = {
    count: { level: 2, attempts: 6 },
    'number-sequence': { level: 2, attempts: 8, review: { level: 1, step: 0, due: 99999 } },
    transform: { level: 1, attempts: 6 },
  };
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, skills, age: 5 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToBridge(page, 'planks', 'number-row', true);
  const ready = readyAt('Planks');
  const state = () =>
    page.evaluate(() => {
      const s = globalThis.__piko.game.scene.getScene('Planks');
      return {
        open: [...s.deck.open],
        mistakes: s.deck.mistakes,
        runs: s.runs,
        testerRuns: s.testerRuns,
        out: s.out ? s.out.token : null,
        board: s.choices
          .map((c) => c.orig)
          .sort()
          .join(','),
        won: s.won,
        rules: s.task.params.machine?.rules,
      };
    });
  await waitFor(page, ready, 'the plank bridge with the machine is ready', 40000);
  const start = await state();
  check(start.rules?.length === 1 && start.rules[0].add === 1, `the machine adds one (${JSON.stringify(start.rules)})`);
  check(
    start.testerRuns === 1 && start.runs === 0,
    `a child who does not know the machine sees the test plank go through once (${JSON.stringify(start)})`,
  );
  await shot(page, 'plus-planks-1-question');

  await dragTo(page, 'Planks', 'tester', 'machine');
  await page.waitForTimeout(1300);
  await shot(page, 'plus-planks-2-tester-out');
  await waitFor(page, ready, 'the test plank is back', 20000);
  const tried = await state();
  check(
    tried.testerRuns === 2 && tried.runs === 0 && tried.mistakes === 0 && tried.out === null,
    `the test plank is home again and nothing counts (${JSON.stringify(tried)})`,
  );

  for (let i = 0; i < 4 && !(await screenOf(page, 'Planks', 'raw')); i++) {
    await dragPlank(page, 'right');
    await page.waitForTimeout(400);
    await waitFor(page, ready, 'the next gap', 20000);
  }
  await dragTo(page, 'Planks', 'raw', 'gap');
  await page.waitForTimeout(150);
  await waitFor(page, ready, 'after the mistake', 30000);
  check((await state()).mistakes === 1, 'the plank one less does not fit before the machine');

  await dragTo(page, 'Planks', 'raw', 'machine');
  await waitFor(page, ready, 'the machine made a plank', 20000);
  const made = await state();
  check(
    made.out !== null && made.runs === 1 && made.mistakes === 1,
    `the plank waits at the mouth, and that is no mistake (${JSON.stringify(made)})`,
  );
  await shot(page, 'plus-planks-3-made');
  await dragTo(page, 'Planks', 'out', 'machine');
  await waitFor(page, ready, 'the machine had the plank again', 20000);
  check((await state()).out === made.out, 'a plank goes through once: put in again it stays as it is');
  await dragTo(page, 'Planks', 'out', 'gap');
  await page.waitForTimeout(600);
  await waitFor(page, ready, 'the made plank went in', 20000);
  const fitted = await state();
  check(fitted.open.length === made.open.length - 1 || fitted.won, `the made plank fits (${JSON.stringify(fitted)})`);
  check(
    fitted.won || fitted.board === start.board,
    `the board has its planks again (${fitted.board} / ${start.board})`,
  );
  await shot(page, 'plus-planks-4-fits');
  await playPlanks(page);
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase !== 'reward', 'the map is back');
  const learned = await page.evaluate(() =>
    globalThis.__piko.app.learner.history
      .slice(-2)
      .map((r) => ({ skill: r.skill, taskType: r.taskType, solved: r.solved, difficulty: r.difficulty })),
  );
  check(
    learned[0].skill === 'number-sequence' && learned[1].skill === 'transform' && learned[1].taskType === 'plus',
    `the bridge counts for its skill and the machine for transforming (${JSON.stringify(learned)})`,
  );
  await finish(page, errors);
}

async function minusLift(browser, url) {
  const { page, errors } = await practise(browser, url, {
    kind: 'lift',
    type: 'count-down',
    level: 1,
    scene: 'Lift',
    machine: 1,
  });
  await minusChecks(page, 'Lift', 'minus-lift');
  await fillLift(page);
  await throughTheDoor(page, 'Lift');
  await finish(page, errors);
}

async function minusStairs(browser, url) {
  const skills = {
    count: { level: 2, attempts: 6 },
    'order-size': { level: 2, attempts: 8, review: { level: 1, step: 0, due: 99999 } },
    transform: { level: 1, attempts: 6 },
  };
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, skills, age: 5 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToBridge(page, 'stairs', 'order-size', true);
  await minusChecks(page, 'Stairs', 'minus-stairs');
  await playStairs(page);
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase !== 'reward', 'the map is back');
  const learned = await page.evaluate(() =>
    globalThis.__piko.app.learner.history
      .slice(-2)
      .map((r) => ({ skill: r.skill, taskType: r.taskType, solved: r.solved, difficulty: r.difficulty })),
  );
  check(
    learned[0].skill === 'order-size' &&
      learned[1].skill === 'transform' &&
      learned[1].taskType === 'minus' &&
      learned[1].difficulty === 1,
    `the stairs count for their skill and the machine for transforming (${JSON.stringify(learned)})`,
  );
  await finish(page, errors);
}

const magicForm = (browser, url) => magicMachine(browser, url, { level: 2, shots: 'magic-form' });
const magicTwoMachines = (browser, url) => magicMachine(browser, url, { level: 3, age: 6, shots: 'magic-two' });
const playPlan = (page) => playGap(page, 'Plan');
const playWings = (page) => playGap(page, 'Wings');
const playStairs = (page) => playMachineGap(page, 'Stairs');
const playBoard = (page) => playGap(page, 'Board');
const playPier = (page) => playGap(page, 'Pier');

/**
 * A bridge with empty places: the places and the pieces show the question without a word.
 * Looking and going back is no try. A piece let go beside the place goes back and is no mistake;
 * a piece that does not fit is a mistake, and the hand shows the way. Then Piko tries, and the
 * bridge is finished: over it, down the slide, and the child stands on the way past the bridge.
 */
async function gapBridge(browser, url, { scene, kind, type, shots, open = {} }) {
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, ...open });
  const ready = `() => { const g = globalThis.__piko.game; return g.scene.isActive('${scene}') && g.scene.getScene('${scene}').busy === false; }`;
  const goesOn = `() => !globalThis.__piko.game.scene.isActive('${scene}') || globalThis.__piko.game.scene.getScene('${scene}').won || globalThis.__piko.game.scene.getScene('${scene}').busy === false`;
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
  const tries = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').round.results.length);
  const back = await page.evaluate((k) => globalThis.__piko.game.scene.getScene(k).screenOf('back'), scene);
  await page.mouse.click(back.x, back.y);
  await waitFor(
    page,
    `() => !globalThis.__piko.game.scene.isActive('${scene}') && globalThis.__piko.game.scene.getScene('Map').round.phase === 'map'`,
    'back on the map',
    30000,
  );
  check(
    (await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').round.results.length)) === tries,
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
    await page.evaluate((k) => globalThis.__piko.game.scene.getScene(k).busy, scene),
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
  const wrong = await page.evaluate((k) => !!globalThis.__piko.game.scene.getScene(k).screenOf('wrong'), scene);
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
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase !== 'reward', 'the map is back');
  const after = await page.evaluate((bridge) => {
    const m = globalThis.__piko.game.scene.getScene('Map');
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

const stoneBridge = (browser, url) =>
  gapBridge(browser, url, { scene: 'Stones', kind: 'stones', type: 'shapes', shots: 'stones' });
const planBridge = (browser, url) =>
  gapBridge(browser, url, { scene: 'Plan', kind: 'plan', type: 'position', shots: 'plan' });
const wingsBridge = (browser, url) =>
  gapBridge(browser, url, {
    scene: 'Wings',
    kind: 'wings',
    type: 'symmetry',
    shots: 'wings',
    open: { skills: { position: level(2), symmetry: level(1) } },
  });

/** The butterfly bridge, levels 2 and 3 from the parent area: a wedge that leans, two rows. */
async function wingsHarder(browser, url) {
  for (const level of [2, 3]) {
    const { page, errors } = await practise(browser, url, { kind: 'wings', type: 'symmetry', level, scene: 'Wings' });
    await shot(page, `wings-level-${level}`);
    await playWings(page);
    await finish(page, errors);
  }
}
const stairBridge = (browser, url) =>
  gapBridge(browser, url, { scene: 'Stairs', kind: 'stairs', type: 'order-size', shots: 'stairs' });
const boardBridge = (browser, url) =>
  gapBridge(browser, url, { scene: 'Board', kind: 'board', type: 'compare-length', shots: 'board' });
const pierBridge = (browser, url) =>
  gapBridge(browser, url, {
    scene: 'Pier',
    kind: 'pier',
    type: 'plank-pair',
    shots: 'pier',
    open: { age: 5, skills: { count: level(2), split: level(1) } },
  });

// ---------- the ball bridge ----------

const ballsState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Balls');
    return {
      next: s.balls.next,
      places: s.balls.params.gaps.length,
      tray: s.balls.tray.length,
      mistakes: s.balls.mistakes,
      help: s.help.level,
      arrow: !!s.arrow,
      back: !!s.back,
      won: s.won,
      machines: s.balls.machines.length,
    };
  });
const ballsReady = () => {
  const g = globalThis.__piko.game;
  return g.scene.isActive('Balls') && g.scene.getScene('Balls').busy === false;
};
const ballsGoOn = () =>
  !globalThis.__piko.game.scene.isActive('Balls') ||
  globalThis.__piko.game.scene.getScene('Balls').won ||
  globalThis.__piko.game.scene.getScene('Balls').busy === false;

async function tapMachine(page, which) {
  const at = await page.evaluate((w) => globalThis.__piko.game.scene.getScene('Balls').screenOf(w), which);
  check(at, `there is a ${which} machine`);
  await page.mouse.click(at.x, at.y);
}

/** Always taps the better machine until the bridge is whole (bad luck only takes longer), then waits for the map. */
async function playBalls(page) {
  for (let i = 0; i < 40; i++) {
    await waitFor(page, ballsGoOn, 'the ball bridge is ready for the child', 60000);
    if (
      await page.evaluate(
        () => !globalThis.__piko.game.scene.isActive('Balls') || globalThis.__piko.game.scene.getScene('Balls').won,
      )
    )
      break;
    await tapMachine(page, 'better');
    await page.waitForTimeout(300);
  }
  await waitFor(
    page,
    () => !globalThis.__piko.game.scene.isActive('Balls'),
    'both are over the ball bridge and down the slide',
    60000,
  );
}

/**
 * The ball bridge: the rings in the places and the balls in the globes show the question without
 * a word. Looking and going back is no try. Tapping the worse machine is a mistake whatever comes
 * out, and the hand shows the way; Piko turns a machine himself; then the child always takes the
 * better machine, a wrong colour from it is only bad luck, and the bridge is whole.
 */
async function ballBridge(browser, url) {
  const skill = (level) => ({ level, attempts: 6, successes: 6, recent: [], fails: 0, eased: false, review: null });
  const { page, errors, tap } = await openPage(browser, url, {
    rounds: 12,
    age: 5,
    skills: { count: skill(2), 'compare-sets': skill(3) },
  }); // chance needs comparing at level 3
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const bridge = await walkToBridge(page, 'balls', 'chance');
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, ballsReady, 'the ball bridge is ready for the child', 40000);
  const start = await ballsState(page);
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the ball bridge');
  check(
    start.next === 0 && start.places >= 1 && start.machines >= 2 && start.arrow && start.back,
    `places, machines, an arrow and the way back show (${JSON.stringify(start)})`,
  );
  await shot(page, 'balls-1-question');

  const tries = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').round.results.length);
  const back = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Balls').screenOf('back'));
  await page.mouse.click(back.x, back.y);
  await waitFor(
    page,
    () =>
      !globalThis.__piko.game.scene.isActive('Balls') &&
      globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
    'back on the map',
    30000,
  );
  check(
    (await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').round.results.length)) === tries,
    'looking at the ball bridge and going back is not counted',
  );
  await tapPlace(page, bridge);
  await waitFor(page, ballsReady, 'the ball bridge is ready again', 40000);

  // A tap beside the machines does nothing.
  const gap = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Balls').screenOf('gap'));
  await page.mouse.click(gap.x, gap.y - 140);
  await page.waitForTimeout(300);
  const beside = await ballsState(page);
  check(
    beside.mistakes === 0 && beside.tray === 0 && beside.next === 0,
    'a tap beside the machines does nothing and is no mistake',
  );

  await tapMachine(page, 'worse');
  await page.waitForTimeout(150);
  check(await page.evaluate(() => globalThis.__piko.game.scene.getScene('Balls').busy), 'the machine turns at once');
  await waitFor(page, ballsReady, 'first mistake: the child may go on', 40000);
  const first = await ballsState(page);
  check(
    first.mistakes === 1 && first.help === 1 && first.arrow,
    `the worse machine is a mistake whatever came out, and the hand shows the way (${JSON.stringify(first)})`,
  );
  await shot(page, 'balls-2-after-mistake');

  // Piko's try: here he takes the better machine; his choice is never the child's mistake.
  const worseLeft = await page.evaluate(() => !!globalThis.__piko.game.scene.getScene('Balls').screenOf('worse'));
  if (worseLeft && !first.won) {
    await page.evaluate(() => {
      window.__random = Math.random;
      Math.random = () => 0.1;
    });
    await tapMachine(page, 'worse');
    await page.waitForTimeout(150);
    await waitFor(page, ballsGoOn, 'second mistake: Piko has his try', 60000);
    await page.evaluate(() => (Math.random = window.__random));
    const second = await ballsState(page);
    check(
      second.help === 2 && second.mistakes === 2,
      `Piko turned a machine, and only the child's choices are mistakes (${JSON.stringify(second)})`,
    );
    await shot(page, 'balls-3-piko-tried');
  }
  const mistakes = (await ballsState(page)).mistakes;

  await playBalls(page);
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase !== 'reward', 'the map is back');
  const after = await page.evaluate((bridge) => {
    const m = globalThis.__piko.game.scene.getScene('Map');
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
    `the ball bridge is whole and the child is on its far side (${JSON.stringify(after)})`,
  );
  if (after.phase === 'map')
    check(
      after.away > 40,
      `after the slide the child stands past the bridge on the way, not on a place (${Math.round(after.away)} px)`,
    );
  check(
    after.result.solved && after.result.taskType === 'chance' && after.result.mistakes === mistakes,
    `bad luck from the better machine is no mistake (${JSON.stringify(after.result)})`,
  );
  await page.waitForTimeout(1200);
  await shot(page, 'balls-4-far-bank');
  await finish(page, errors);
}

// ---------- the seesaw bridge ----------

const seesawReady = () => {
  const g = globalThis.__piko.game;
  return g.scene.isActive('Seesaw') && g.scene.getScene('Seesaw').busy === false;
};
const seesawOver = () =>
  !globalThis.__piko.game.scene.isActive('Seesaw') || globalThis.__piko.game.scene.getScene('Seesaw').won;
const seesawState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Seesaw');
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
        const s = globalThis.__piko.game.scene.getScene('Seesaw');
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
  const now = await page.evaluate((t) => globalThis.__piko.game.scene.getScene('Seesaw').screenOf(t), to);
  if (now) await page.mouse.move(now.x, now.y);
  await page.mouse.up();
  await page.waitForTimeout(260);
}

/** Makes the near basket hold what the far one holds, thing by thing, and waits until the slide is over. */
async function playSeesaw(page) {
  for (let i = 0; i < 30; i++) {
    await waitFor(
      page,
      () =>
        !globalThis.__piko.game.scene.isActive('Seesaw') ||
        globalThis.__piko.game.scene.getScene('Seesaw').won ||
        globalThis.__piko.game.scene.getScene('Seesaw').busy === false,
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
    () => !globalThis.__piko.game.scene.isActive('Seesaw'),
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
async function seesawBridge(browser, url) {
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
  await page.evaluate(() => (globalThis.__piko.game.scene.getScene('Seesaw').stillMs = 20000));
  for (let i = 0; i < start.count; i++) await dragThing(page, `put:${kind}`, 'basket');
  await page.evaluate(() => (globalThis.__piko.game.scene.getScene('Seesaw').stillMs = 1300));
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
    const m = globalThis.__piko.game.scene.getScene('Map');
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

// ---------- the slope bridge ----------

const slopeReady = () => {
  const g = globalThis.__piko.game;
  return g.scene.isActive('Slope') && g.scene.getScene('Slope').busy === false;
};
const slopeOver = () =>
  !globalThis.__piko.game.scene.isActive('Slope') || globalThis.__piko.game.scene.getScene('Slope').won;
const slopeState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Slope');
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
        const s = globalThis.__piko.game.scene.getScene('Slope');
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
  const now = await page.evaluate((t) => globalThis.__piko.game.scene.getScene('Slope').screenOf(t), to);
  if (now) await page.mouse.move(now.x, now.y);
  await page.mouse.up();
  await page.waitForTimeout(260);
}

async function pullSlopePin(page) {
  const at = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Slope').screenOf('pin'));
  check(at, 'the pin is in');
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(400);
}

/** Puts as many apples in as the flag asks, pulls the pin where there is one, and waits until the slide is over. */
async function playSlope(page) {
  for (let i = 0; i < 30; i++) {
    await waitFor(
      page,
      () =>
        !globalThis.__piko.game.scene.isActive('Slope') ||
        globalThis.__piko.game.scene.getScene('Slope').won ||
        globalThis.__piko.game.scene.getScene('Slope').busy === false,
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
    () => !globalThis.__piko.game.scene.isActive('Slope'),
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
async function slopeBridge(browser, url) {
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
    () => !globalThis.__piko.game.scene.isActive('Slope'),
    'both are over the slope and down the slide',
    60000,
  );
  const after = await page.evaluate((bridge) => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    const e = m.mission.edges.find((x) => x.id === bridge);
    return { open: m.round.solved.has(e.obstacle.taskId), result: m.round.results.at(-1) };
  }, bridge);
  check(
    after.open && after.result.solved && after.result.mistakes === 1 && after.result.taskType === 'slope-one',
    `the slope is a bridge, solved after one mistake (${JSON.stringify(after)})`,
  );
  await finish(page, errors);
}

/** A big round with detours and a bridge: every tap leads on, the camera keeps the child in view. */
async function bigRoundOnTheMap(browser, url) {
  // After twelve rounds the way holds four tasks: with the fork, the playground, the signpost and
  // the shop at least seven places, nine with a detour.
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, age: 5 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const { size, places } = await page.evaluate(() => {
    const m = globalThis.__piko.game.scene.getScene('Map').mission;
    return { size: m.size, places: m.nodes.length };
  });
  // Every village is closed: four tasks on the way.
  check(size === 4 && places >= 7, `a child of 5 with 12 rounds gets a big round (${size} tasks, ${places} places)`);
  const taps = await playHome(page, 'big round');
  check(taps >= 2, `a big round needs several taps (${taps})`);
  const seen = await page.evaluate(() => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    const v = m.cameras.main.worldView;
    return { child: v.contains(m.child.x, m.child.y), all: m.round.solved.size, zoom: m.cameras.main.zoom };
  });
  check(seen.child, 'the child is on the screen at the end');
  check(seen.zoom >= 0.5, `the map is never shrunk below finger size (zoom ${seen.zoom})`);
  await finish(page, errors);
}

const helpLevel = (page) => page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').help.level);

/** One wrong answer: one ball too many, the button, and wait until the child may go on (after Piko's help). */
async function answerWrong(page, what) {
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
async function pikoHelpsAtTheDoor(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await doorRound(page);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  await tapPlace(page, await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').mission.goal));
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  check((await helpLevel(page)) === 0, 'no help at the start');
  check(
    !(await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').help.canFail)),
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
    await page.evaluate(() => !!globalThis.__piko.game.scene.getScene('Door').pointer),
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
  check(await page.evaluate(() => !!globalThis.__piko.game.scene.getScene('Door').blink), 'the button blinks');
  await shot(page, 'help-3-rescue');
  await pressButton(page);
  await passIceCream(page);
  await playHome(page, 'through the door and home', { shop: false });
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'end',
    'through the door and home',
    90000,
  );
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('piko.learner.x')).history);
  check(
    history.length === 2 && history[0].solved && history[0].mistakes === (reminded ? 4 : 3) && history[0].maxHelp === 3,
    `the learner model knows it was the rescue (${JSON.stringify(history)})`,
  );
  await finish(page, errors);
}

/** After a pause without a move, Piko's hand shows the steps by itself. */
async function pikoHelpsAfterAPause(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await doorRound(page);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  await tapPlace(page, await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').mission.goal));
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  await page.waitForTimeout(3000);
  check((await helpLevel(page)) === 0, 'no help in the first seconds');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Door').help.level === 1,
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
    (await page.evaluate(() => JSON.parse(localStorage.getItem('piko.learner.x')).history.length)) === 0,
    'a round that was left is not recorded',
  );
  await finish(page, errors);
}

/**
 * A door that has a way around it: Piko never solves it. After his try he offers the other way;
 * the child goes back to the map, where the hand shows that way, and comes home on it.
 */
async function anotherWay(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  // A round whose first choice has a village with a door on its short way.
  const found = await page.evaluate(() => {
    const { app, game } = globalThis.__piko;
    const make = app.newMission.bind(app);
    for (let seed = 1; seed < 400; seed++) {
      const m = make(seed);
      const first = m.choices[0];
      if (!first || m.tasks[first.short.taskId]?.obstacle !== 'door') continue;
      app.newMission = () => make(seed);
      game.scene.getScene('Map').scene.restart();
      return { seed, task: first.short.taskId };
    }
    return null;
  });
  check(found, 'a round with a door at a choice exists');
  await waitFor(
    page,
    () =>
      globalThis.__piko.game.scene.getScene('Map').mission.seed !== undefined &&
      globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
    'the chosen round starts',
    40000,
  );
  await page.evaluate(() => delete globalThis.__piko.app.newMission);
  // Walk towards the door of the short way, solving what lies before it.
  let atDoor = false;
  for (let taps = 0; taps < 12 && !atDoor; taps++) {
    await waitFor(
      page,
      () =>
        globalThis.__piko.game.scene.getScene('Map').round.phase === 'map' ||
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
        ].some((k) => globalThis.__piko.game.scene.isActive(k)),
      'on the way to the choice',
      40000,
    );
    if (!(await page.evaluate(() => globalThis.__piko.game.scene.isActive('Door'))) && (await playOnTheWay(page)))
      continue;
    if (await page.evaluate(() => globalThis.__piko.game.scene.isActive('Door'))) {
      await waitFor(page, doorReady, 'the door is ready', 40000);
      atDoor = await page.evaluate((id) => globalThis.__piko.game.scene.getScene('Door').task.id === id, found.task);
      if (!atDoor) await playDoor(page);
      continue;
    }
    const target = await page.evaluate((id) => {
      const m = globalThis.__piko.game.scene.getScene('Map');
      return m.mission.nodes.find((n) => n.obstacles?.some((o) => o.taskId === id)).id;
    }, found.task);
    await tapPlace(page, target);
    await page.waitForTimeout(300);
  }
  check(atDoor, 'the child stands at the door of the short way');
  check(
    await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').help.canFail),
    'this door has a way around it',
  );
  await answerWrong(page, 'first mistake');
  // With balls inside from the start, the second mistake brings Piko's question first.
  if ((await doorState(page)).start > 0) await answerWrong(page, 'Piko asks about the balls inside');
  await answerWrong(page, 'second mistake');
  check((await helpLevel(page)) === 2, 'Piko tried');
  // Whatever Piko threw, the child makes it wrong and presses.
  const d = await doorState(page);
  if (d.inside === d.target) await throwBall(page);
  await pressButton(page);
  await page.waitForTimeout(150);
  await waitFor(page, doorReady, 'third mistake: the child may go on', 60000);
  check((await helpLevel(page)) === 4, 'Piko does not solve it: he offers the other way');
  const after = await doorState(page);
  check(!after.open && after.inside !== after.target, 'nothing was solved for the child');
  const back = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').screenOf('back'));
  await page.waitForTimeout(500);
  await shot(page, 'help-4-other-way');
  await page.mouse.click(back.x, back.y);
  await waitFor(
    page,
    () =>
      !globalThis.__piko.game.scene.isActive('Door') &&
      globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
    'back on the map',
    30000,
  );
  const map = await page.evaluate((id) => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    return { closed: !m.round.solved.has(id), hand: m.signs.some((s) => s.isHand), result: m.round.results.at(-1) };
  }, found.task);
  check(map.closed, 'the door stays closed');
  check(map.hand, 'the hand shows the other way');
  await shot(page, 'help-4-map');
  check(
    map.result.solved === false && map.result.maxHelp === 4,
    `the try is kept as not solved (${JSON.stringify(map.result)})`,
  );
  await finish(page, errors);
}

/**
 * Some balls are in the machine from the start. After the second wrong answer Piko asks whether
 * they were counted too, and only after the third he has a try himself.
 */
async function ballsAlreadyInside(browser, url) {
  const skill = (level) => ({ level, attempts: 6, successes: 6, recent: [], fails: 0, eased: false, review: null });
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, skills: { count: skill(2) } });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the first greeting ends',
    30000,
  );
  // A round whose first door on the way holds balls already.
  const found = await page.evaluate(() => {
    const { app } = globalThis.__piko;
    for (let s = 1; s < 4000; s++) {
      const m = app.newMission(s);
      const node = m.nodes.find(
        (n) =>
          n.obstacles?.some((o) => m.tasks[o.taskId].type === 'complete-amount') &&
          m.edges.some((e) => !e.obstacle && [e.from, e.to].includes(m.start) && [e.from, e.to].includes(n.id)),
      );
      if (node) return { seed: s, place: node.id };
    }
    return null;
  });
  check(found, 'some round has a door with balls already inside next to the start');
  await page.evaluate((seed) => {
    globalThis.__piko.director.clear();
    globalThis.__piko.game.scene.start('Map', { seed });
  }, found.seed);
  await page.waitForTimeout(300);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the greeting ends',
    40000,
  );
  await tapPlace(page, found.place);
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  const start = await doorState(page);
  check(
    start.type === 'complete-amount' && start.start > 0,
    `balls are inside from the start (${JSON.stringify(start)})`,
  );
  const said = () => page.evaluate(() => window.__said.slice());
  const asked = (lines) => lines.filter((l) => l.includes('schon drin'));

  await answerWrong(page, 'first mistake');
  check((await helpLevel(page)) === 1, 'after the first mistake the hand shows the steps');
  check(asked(await said()).length === 0, 'Piko does not ask after the first mistake');

  await answerWrong(page, 'second mistake');
  const lines = asked(await said());
  check(
    lines.length === 1,
    `after the second mistake Piko asks about the balls inside (${JSON.stringify((await said()).slice(-3))})`,
  );
  check(
    start.start === 1 ? lines[0].toLowerCase().includes('eine kugel') : lines[0].includes('Kugeln'),
    `the line names how many are inside (${lines[0]})`,
  );
  check((await helpLevel(page)) === 1, 'Piko asks instead of having a try');
  check((await doorState(page)).inside === start.start, 'the balls from the start are still inside');
  await shot(page, 'already-1-piko-asks');

  await answerWrong(page, 'third mistake');
  check((await helpLevel(page)) >= 2, 'after the third mistake the help goes on');
  check(asked(await said()).length === 1, 'Piko asks only once');
  await finish(page, errors);
}

// ---------- the flash window ----------

const flashReady = () => {
  const g = globalThis.__piko.game;
  return g.scene.isActive('Flash') && g.scene.getScene('Flash').busy === false && !g.scene.getScene('Flash').resting;
};
const flashState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Flash');
    return {
      ...s.flash,
      flap: s.flapOpen,
      help: s.help.level,
      arrow: !!s.arrow,
      params: s.task.params,
      type: s.task.type,
    };
  });
const tapFlash = async (page, what) => {
  const at = await page.evaluate((w) => globalThis.__piko.game.scene.getScene('Flash').screenOf(w), what);
  await page.mouse.click(at.x, at.y);
};

/** Plays the flash window that is on. With `wrongFirst` the child first taps a wrong cup. */
async function playFlash(page, { wrongFirst = false } = {}) {
  await waitFor(page, flashReady, 'the flash window is ready for the child', 40000);
  if (wrongFirst) {
    await tapFlash(page, 'wrong');
    await waitFor(page, flashReady, 'the wrong cup is back', 40000);
  }
  await tapFlash(page, 'right');
  await waitFor(
    page,
    () => !globalThis.__piko.game.scene.isActive('Flash'),
    'through the door and onto the slide',
    60000,
  );
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Map'), 'down the slide and back on the map', 60000);
}

/**
 * The flash window on a phone: the window shows the balls and closes, nobody speaks, the cups
 * stand apart. A wrong cup pairs up with the balls and goes back, and the cups rest for a
 * moment; a tap during the rest does nothing. The eye opens the window again. After the mistake
 * Piko's hand shows the steps; then the right cup opens the door.
 */
async function flashWindow(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 4,
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const found = await page.evaluate(() => {
    const { app, game } = globalThis.__piko;
    const make = app.newMission.bind(app);
    for (let seed = 1; seed < 400; seed++) {
      const m = make(seed);
      // The flash window in the first village, the first stop on every way.
      const way = m.edges.find((e) => e.from === m.start && m.nodes.find((n) => n.id === e.to).type === 'village');
      if (!m.nodes.find((n) => n.id === way.to).obstacles.some((o) => o.kind === 'flash')) continue;
      globalThis.__newMission = app.newMission;
      app.newMission = () => make(seed);
      game.scene.getScene('Map').scene.restart();
      return true;
    }
    return false;
  });
  check(found, 'a first round with the flash window exists');
  await page.waitForTimeout(300);
  await page.evaluate(() => (globalThis.__piko.app.newMission = globalThis.__newMission));
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await tapPlace(page, await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').mission.goal));
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.isActive('Flash') && globalThis.__piko.game.scene.getScene('Flash').flapOpen,
    'the window shows its balls',
    40000,
  );
  await page.waitForTimeout(350);
  await shot(page, 'flash-1-window-open');
  await waitFor(page, flashReady, 'the flash window is ready for the child', 40000);
  const start = await flashState(page);
  check(!start.flap, 'the flap is closed when the child may choose');
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the flash window');
  check(start.arrow, 'an arrow points at the cups');
  check(start.params.cups.amounts.length === 3, 'three cups');
  await shot(page, 'flash-2-cups');
  // The eye opens the window again; looking is no mistake.
  await tapFlash(page, 'eye');
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Flash').flapOpen, 'the eye opens the window', 5000);
  await waitFor(page, flashReady, 'the window is closed again', 20000);
  const looked = await flashState(page);
  check(looked.looks === 1 && looked.mistakes === 0, 'looking again is counted as a look, not a mistake');
  // A wrong cup: pairs up, wobbles, goes back.
  await tapFlash(page, 'wrong');
  await page.waitForTimeout(1500);
  await shot(page, 'flash-3-wrong-cup');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Flash').resting,
    'the cups rest after a mistake',
    20000,
  );
  await shot(page, 'flash-4-cups-rest');
  await tapFlash(page, 'right');
  await page.waitForTimeout(200);
  check(!(await flashState(page)).open, 'a tap during the rest does nothing');
  await waitFor(page, flashReady, 'the child may go on after the hand', 40000);
  const after = await flashState(page);
  check(after.mistakes === 1 && !after.open, 'one mistake, the door is still closed');
  check(after.help === 1, 'after the mistake the hand shows the steps');
  await tapFlash(page, 'right');
  await page.waitForTimeout(1300);
  await shot(page, 'flash-5-right-cup');
  await passIceCream(page);
  // Every village is closed: the island and the last village come on the short way.
  await playHome(page, 'through the door and home', { shop: false });
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'end',
    'through the door and home',
    90000,
  );
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('piko.learner.x')).history);
  check(
    history.length >= 2 && history[0].skill === 'subitize' && history[0].solved && history[0].mistakes === 1,
    `the learner model knows (${JSON.stringify(history)})`,
  );
  await finish(page, errors);
}

/**
 * The flash window on its hardest level: the cups show fingers. Two wrong cups bring Piko, who
 * opens the window and counts the balls aloud; the window stays open and the child picks.
 */
async function flashHarder(browser, url) {
  const skill = (level) => ({ level, attempts: 8, successes: 8, recent: [], fails: 0, eased: false, review: null });
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 5,
    rounds: 3,
    skills: { subitize: skill(3), count: skill(3) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the first greeting ends',
    30000,
  );
  const found = await page.evaluate(() => {
    const { app } = globalThis.__piko;
    for (let s = 1; s < 4000; s++) {
      const m = app.newMission(s);
      const node = m.nodes.find(
        (n) =>
          n.obstacles?.some((o) => m.tasks[o.taskId].obstacle === 'flash' && m.tasks[o.taskId].difficulty === 3) &&
          m.edges.some((e) => !e.obstacle && [e.from, e.to].includes(m.start) && [e.from, e.to].includes(n.id)),
      );
      if (node) return { seed: s, place: node.id };
    }
    return null;
  });
  check(found, 'some round has a hard flash window next to the start');
  await page.evaluate((seed) => {
    globalThis.__piko.director.clear();
    globalThis.__piko.game.scene.start('Map', { seed });
  }, found.seed);
  await page.waitForTimeout(300);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the greeting ends',
    40000,
  );
  await tapPlace(page, found.place);
  await waitFor(page, flashReady, 'the flash window is ready', 40000);
  const start = await flashState(page);
  check(start.params.cups.look === 'fingers', `the cups show fingers (${start.params.cups.look})`);
  check(
    start.params.cups.amounts.some((n) => Math.abs(n - start.target) === 1),
    'one cup is a neighbour of the right amount',
  );
  await shot(page, 'flash-6-fingers');
  for (const what of ['first', 'second']) {
    await tapFlash(page, 'wrong');
    await page.waitForTimeout(300);
    await waitFor(page, flashReady, `${what} mistake: the child may go on`, 60000);
  }
  const helped = await flashState(page);
  check(helped.help === 2, `after the second mistake Piko counts (help ${helped.help})`);
  check(helped.flap, 'the window stays open after Piko counted');
  const counted = (await page.evaluate(() => window.__said)).slice(-start.target);
  check(counted.length === start.target, `Piko counted the balls aloud (${counted.join(' / ')})`);
  await shot(page, 'flash-7-piko-counted');
  await tapFlash(page, 'right');
  await waitFor(page, () => !globalThis.__piko.game.scene.isActive('Flash'), 'through the door', 60000);
  await finish(page, errors);
}

// ---------- the two-funnel automat ----------

const funnelsReady = () => {
  const g = globalThis.__piko.game;
  return g.scene.isActive('Funnels') && g.scene.getScene('Funnels').busy === false;
};
const funnelsState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Funnels');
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
  const inFunnel = () => page.evaluate((side) => globalThis.__piko.game.scene.getScene('Funnels').funnels[side], side);
  const before = await inFunnel();
  for (let attempt = 0; attempt < 3; attempt++) {
    const [from, to] = await page.evaluate((side) => {
      const s = globalThis.__piko.game.scene.getScene('Funnels');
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
  const at = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Funnels').screenOf('button'));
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
async function playFunnels(page) {
  await waitFor(page, funnelsReady, 'the two-funnel automat is ready for the child', 40000);
  await fillFunnels(page, rightSplitOf((await funnelsState(page)).params));
  await page.waitForTimeout(600);
  await pressFunnels(page);
  await waitFor(
    page,
    () => !globalThis.__piko.game.scene.isActive('Funnels'),
    'through the door and onto the slide',
    60000,
  );
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Map'), 'down the slide and back on the map', 60000);
}

/** Starts a round whose place next to the start has the two-funnel automat at `level`, and walks there. */
/** Starts a round with a two-funnel automat (task type `two-funnels`, not friends of five) on `level` next to the start, and walks there. */
async function walkToFunnels(page, level) {
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the first greeting ends',
    30000,
  );
  const found = await page.evaluate((level) => {
    const { app } = globalThis.__piko;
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
    globalThis.__piko.director.clear();
    globalThis.__piko.game.scene.start('Map', { seed });
  }, found.seed);
  await page.waitForTimeout(300);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the greeting ends',
    40000,
  );
  await tapPlace(page, found.place);
  await waitFor(page, funnelsReady, 'the two-funnel automat is ready', 40000);
}

const level = (n) => ({ level: n, attempts: 8, successes: 8, recent: [], fails: 0, eased: false, review: null });

/**
 * Put together on a phone: each funnel's sign shows its part. The child swaps the parts (the
 * whole is right, the parts are not): both signs wobble and the balls come back. Then the right
 * parts, the door opens.
 */
async function funnelsTogether(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 5,
    rounds: 3,
    skills: { count: level(2), split: level(1) },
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
async function funnelsBoard(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 6,
    rounds: 3,
    skills: { count: level(3), split: level(3) },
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
async function funnelsOnIphone(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    iphone: true,
    age: 5,
    rounds: 3,
    skills: { count: level(2), split: level(1) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const top = await page.evaluate(() => globalThis.__piko.game.canvas.getBoundingClientRect().top);
  check(top >= 40, `the game starts a band below the top of the page (${top})`);
  await walkToFunnels(page, 1);
  await shot(page, 'funnels-iphone');
  await playFunnels(page);
  await finish(page, errors);
}

// ---------- the sorting automat ----------

const sorterReady = () => {
  const g = globalThis.__piko.game;
  const s = g.scene.getScene('Sorter');
  return g.scene.isActive('Sorter') && s.busy === false && !s.resting;
};
const sorterState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Sorter');
    return { ...s.sorter, help: s.help.level, arrow: !!s.arrow, resting: s.resting };
  });

/** Drags piece `id` onto slot `index`. */
async function sortPiece(page, id, index) {
  const [from, to] = await page.evaluate(
    ([id, index]) => {
      const s = globalThis.__piko.game.scene.getScene('Sorter');
      return [s.screenOf(`piece:${id}`), s.screenOf(`slot:${index}`)];
    },
    [id, index],
  );
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, Math.min(from.y, to.y) - 30, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
}

/** Sorts every wanted piece into its slot, one after another. */
async function playSorter(page) {
  await waitFor(page, sorterReady, 'the sorting automat is ready for the child', 40000);
  for (let i = 0; i < 12; i++) {
    const s = await sorterState(page);
    if (s.open) break;
    const home = (x) => s.values.indexOf(x[s.feature]);
    const next = s.pieces.find((x) => !s.inside.flat().includes(x.id) && s.inside[home(x)].length < s.per);
    if (!next) break;
    await sortPiece(page, next.id, home(next));
    await page.waitForTimeout(150);
    await waitFor(
      page,
      () => {
        const g = globalThis.__piko.game;
        return (
          !g.scene.isActive('Sorter') ||
          g.scene.getScene('Sorter').busy === false ||
          g.scene.getScene('Sorter').sorter.open
        );
      },
      'the piece is in',
      20000,
    );
  }
  await waitFor(
    page,
    () => !globalThis.__piko.game.scene.isActive('Sorter'),
    'through the door and onto the slide',
    60000,
  );
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Map'), 'down the slide and back on the map', 60000);
}

/** Starts a round whose place next to the start has the sorting automat at `level`, and walks there. */
async function walkToSorter(page, level) {
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the first greeting ends',
    30000,
  );
  const found = await page.evaluate((level) => {
    const { app } = globalThis.__piko;
    for (let s = 1; s < 4000; s++) {
      const m = app.newMission(s);
      const node = m.nodes.find(
        (n) =>
          n.obstacles?.some((o) => m.tasks[o.taskId].obstacle === 'sorter' && m.tasks[o.taskId].difficulty === level) &&
          m.edges.some((e) => !e.obstacle && [e.from, e.to].includes(m.start) && [e.from, e.to].includes(n.id)),
      );
      if (node) return { seed: s, place: node.id };
    }
    return null;
  }, level);
  check(found, `some round has a sorting automat on level ${level} next to the start`);
  await page.evaluate((seed) => {
    globalThis.__piko.director.clear();
    globalThis.__piko.game.scene.start('Map', { seed });
  }, found.seed);
  await page.waitForTimeout(300);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the greeting ends',
    40000,
  );
  await tapPlace(page, found.place);
  await waitFor(page, sorterReady, 'the sorting automat is ready', 40000);
}

/**
 * Sorting by colour on a phone, age 4: a piece in the wrong slot jumps out, goes back, and the
 * pieces rest (a drag during the rest does nothing). Then every piece into its slot: the door opens.
 * And sorting by size on level 3, for the pictures.
 */
async function sorterMachine(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 4,
    rounds: 1,
    skills: { sort: level(1) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToSorter(page, 1);
  const start = await sorterState(page);
  check(start.feature === 'color' && start.arrow, 'sorting by colour, an arrow over the slots');
  check(
    (await page.evaluate(() => window.__said)).every((l) => !l.includes('Sortier')),
    'nobody explains in words',
  );
  await shot(page, 'sorter-1-colour');
  const piece = start.pieces[0];
  const home = start.values.indexOf(piece[start.feature]);
  await sortPiece(page, piece.id, (home + 1) % 3);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Sorter').resting,
    'the pieces rest after a wrong slot',
    20000,
  );
  await shot(page, 'sorter-2-wrong-rest');
  await sortPiece(page, piece.id, home);
  await page.waitForTimeout(200);
  check((await sorterState(page)).inside.flat().length === 0, 'a drag during the rest does nothing');
  await waitFor(page, sorterReady, 'the child may go on', 40000);
  const after = await sorterState(page);
  check(after.mistakes === 1 && after.help === 1, 'one mistake, and the hand showed where one piece goes');
  await sortPiece(page, piece.id, home);
  await waitFor(page, sorterReady, 'the piece is in', 20000);
  await shot(page, 'sorter-3-one-in');
  await playSorter(page);
  // Every village is closed: the rest of the way home is played too.
  await playHome(page, 'home', { shop: false });
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'end', 'home', 60000);
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('piko.learner.x')).history);
  check(
    history[0].skill === 'sort' && history[0].solved && history[0].mistakes === 1,
    `the learner model knows (${JSON.stringify(history[0])})`,
  );
  await finish(page, errors);
}

async function sorterBySize(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 4,
    rounds: 1,
    skills: { sort: level(3) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToSorter(page, 3);
  check((await sorterState(page)).feature === 'size', 'sorting by size');
  await shot(page, 'sorter-4-size');
  await playSorter(page);
  await finish(page, errors);
}

async function sorterByShape(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 4,
    rounds: 1,
    skills: { sort: level(2) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToSorter(page, 2);
  check((await sorterState(page)).feature === 'shape', 'sorting by shape');
  await shot(page, 'sorter-5-shape');
  await playSorter(page);
  await finish(page, errors);
}

// ---------- the balance automat ----------

const scaleReady = () => {
  const g = globalThis.__piko.game;
  const s = g.scene.getScene('Scale');
  return g.scene.isActive('Scale') && s.busy === false && !s.resting;
};
const scaleState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Scale');
    return { ...s.bal, help: s.help.level, arrow: !!s.arrow, resting: s.resting, dots: s.dots, angle: s.angle };
  });

/** Drags weight `id` onto the right pan. */
async function weighOne(page, id) {
  const [from, to] = await page.evaluate((id) => {
    const s = globalThis.__piko.game.scene.getScene('Scale');
    return [s.screenOf(`weight:${id}`), s.screenOf('pan')];
  }, id);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, Math.min(from.y, to.y) - 30, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
}

/** Puts the right weights into the pan, one after another. */
async function playScale(page) {
  await waitFor(page, scaleReady, 'the balance automat is ready for the child', 40000);
  for (let i = 0; i < 6; i++) {
    const s = await scaleState(page);
    if (s.open) break;
    const step = await page.evaluate(() => {
      const sc = globalThis.__piko.game.scene.getScene('Scale');
      const shelf = sc.bal.weights.filter((w) => !sc.bal.pan.includes(w.id));
      const need = sc.bal.target - sc.bal.weights.filter((w) => sc.bal.pan.includes(w.id)).reduce((a, w) => a + w.n, 0);
      // The fewest weights from the shelf that make it level, the heaviest first.
      const room = sc.bal.slots - sc.bal.pan.length;
      const sorted = [...shelf].sort((a, b) => b.n - a.n);
      const pick = (from, left, k) => {
        if (k === 0) return left === 0 ? [] : null;
        for (let i = from; i < sorted.length; i++) {
          if (sorted[i].n > left) continue;
          const rest = pick(i + 1, left - sorted[i].n, k - 1);
          if (rest) return [sorted[i], ...rest];
        }
        return null;
      };
      for (let k = 1; k <= room; k++) {
        const way = pick(0, need, k);
        if (way) return way[0].id;
      }
      return null;
    });
    if (step === null) break;
    await weighOne(page, step);
    await page.waitForTimeout(150);
    await waitFor(
      page,
      () => {
        const g = globalThis.__piko.game;
        return (
          !g.scene.isActive('Scale') || g.scene.getScene('Scale').busy === false || g.scene.getScene('Scale').bal.open
        );
      },
      'the weight is in',
      20000,
    );
  }
  await waitFor(
    page,
    () => !globalThis.__piko.game.scene.isActive('Scale'),
    'through the door and onto the slide',
    60000,
  );
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Map'), 'down the slide and back on the map', 60000);
}

/** Starts a round whose place next to the start has the balance automat at `level`, and walks there. */
async function walkToScale(page, level) {
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the first greeting ends',
    30000,
  );
  const found = await page.evaluate((level) => {
    const { app } = globalThis.__piko;
    for (let s = 1; s < 4000; s++) {
      const m = app.newMission(s);
      const node = m.nodes.find(
        (n) =>
          n.obstacles?.some((o) => m.tasks[o.taskId].obstacle === 'scale' && m.tasks[o.taskId].difficulty === level) &&
          m.edges.some((e) => !e.obstacle && [e.from, e.to].includes(m.start) && [e.from, e.to].includes(n.id)),
      );
      if (node) return { seed: s, place: node.id };
    }
    return null;
  }, level);
  check(found, `some round has a balance automat on level ${level} next to the start`);
  await page.evaluate((seed) => {
    globalThis.__piko.director.clear();
    globalThis.__piko.game.scene.start('Map', { seed });
  }, found.seed);
  await page.waitForTimeout(300);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the greeting ends',
    40000,
  );
  await tapPlace(page, found.place);
  await waitFor(page, scaleReady, 'the balance automat is ready', 40000);
}

/**
 * The balance automat on a phone, age 4, level 1: the balls' side hangs down; a weight too heavy
 * tips the balance, slides back, and the weights rest (a drag during the rest does nothing). The
 * hand shows the right one; with it the balance lies level and the door opens.
 */
async function scaleMachine(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 4,
    rounds: 1,
    skills: { count: level(2), 'numeral-set': level(1) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToScale(page, 1);
  const start = await scaleState(page);
  check(
    start.dots && start.slots === 1 && start.angle > 0 && start.arrow,
    'weights with dots, one place, the balls hang down, an arrow over the pan',
  );
  await shot(page, 'scale-1-start');
  const heavy = start.weights.find((w) => w.n === start.target + 1) ?? start.weights.find((w) => w.n !== start.target);
  await weighOne(page, heavy.id);
  await page.waitForTimeout(500);
  await shot(page, 'scale-2-tips');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Scale').resting,
    'the weights rest after a wrong weight',
    20000,
  );
  await shot(page, 'scale-3-rest');
  const right = start.weights.find((w) => w.n === start.target);
  await weighOne(page, right.id);
  await page.waitForTimeout(200);
  check((await scaleState(page)).pan.length === 0, 'a drag during the rest does nothing');
  await waitFor(page, scaleReady, 'the child may go on', 40000);
  const after = await scaleState(page);
  check(after.mistakes === 1 && after.help === 1, 'one mistake, and the hand showed the right weight');
  await weighOne(page, right.id);
  await waitFor(
    page,
    () => {
      const s = globalThis.__piko.game.scene.getScene('Scale');
      return s.bal.open && s.angle === 0;
    },
    'level with the right weight, and the door opens',
    20000,
  );
  await shot(page, 'scale-4-level');
  await waitFor(
    page,
    () => !globalThis.__piko.game.scene.isActive('Scale'),
    'through the door and onto the slide',
    60000,
  );
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Map'), 'down the slide and back on the map', 60000);
  // Every village is closed: the rest of the way home is played too.
  await playHome(page, 'home', { shop: false });
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'end', 'home', 60000);
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('piko.learner.x')).history);
  check(
    history[0].skill === 'numeral-set' && history[0].solved && history[0].mistakes === 1,
    `the learner model knows (${JSON.stringify(history[0])})`,
  );
  await finish(page, errors);
}

/** Level 2: bare digits, mixed, no weight alone fits; a pause brings the hand and the dots back. */
async function scaleDigits(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 5,
    rounds: 1,
    skills: { count: level(3), 'numeral-set': level(2) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToScale(page, 2);
  const s = await scaleState(page);
  check(
    !s.dots && s.slots === 2 && !s.weights.some((w) => w.n === s.target),
    'bare digits on level 2, and no weight alone fits',
  );
  await shot(page, 'scale-5-digits');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Scale').help.level >= 1,
    'after a pause Piko helps',
    60000,
  );
  await waitFor(page, scaleReady, 'the help is over', 40000);
  check((await scaleState(page)).dots, 'help brings the dots back');
  await shot(page, 'scale-6-help-dots');
  await playScale(page);
  await finish(page, errors);
}

/** Level 3: two or three weights together; a light first one stays, the rest opens. */
async function scaleTwoWeights(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 5,
    rounds: 1,
    skills: { count: level(3), 'numeral-set': level(3) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToScale(page, 3);
  const s = await scaleState(page);
  check(s.slots === 3 && !s.weights.some((w) => w.n === s.target), 'up to three weights, none alone is enough');
  const first = [...s.weights]
    .sort((a, b) => b.n - a.n)
    .find((w) => w.n < s.target && s.weights.some((o) => o !== w && o.n === s.target - w.n));
  await weighOne(page, first.id);
  await waitFor(page, scaleReady, 'the first weight lies in the pan', 20000);
  check((await scaleState(page)).pan.length === 1, 'a light first weight stays, no mistake');
  await shot(page, 'scale-7-one-of-two');
  await playScale(page);
  await finish(page, errors);
}

// ---------- the locker wall ----------

const lockersReady = () => {
  const g = globalThis.__piko.game;
  return (
    g.scene.isActive('Lockers') && g.scene.getScene('Lockers').busy === false && !g.scene.getScene('Lockers').resting
  );
};
const lockersState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Lockers');
    return { ...s.lockers, help: s.help.level, arrow: !!s.arrow, params: s.task.params, type: s.task.type };
  });
const tapLockers = async (page, what) => {
  const at = await page.evaluate((w) => globalThis.__piko.game.scene.getScene('Lockers').screenOf(w), what);
  await page.mouse.click(at.x, at.y);
};

/** Plays the locker wall that is on. With `wrongFirst` the child first taps a wrong door. */
async function playLockers(page, { wrongFirst = false } = {}) {
  await waitFor(page, lockersReady, 'the locker wall is ready for the child', 40000);
  if (wrongFirst) {
    await tapLockers(page, 'wrong');
    await waitFor(page, lockersReady, 'the wrong locker is closed again', 40000);
  }
  await tapLockers(page, 'right');
  await waitFor(
    page,
    () => !globalThis.__piko.game.scene.isActive('Lockers'),
    'through the door and onto the slide',
    60000,
  );
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Map'), 'down the slide and back on the map', 60000);
}

/** Starts a round whose first village is the locker wall and walks there. */
async function walkToLockers(page) {
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the first greeting ends',
    30000,
  );
  const found = await page.evaluate(() => {
    const { app } = globalThis.__piko;
    for (let s = 1; s < 4000; s++) {
      const m = app.newMission(s);
      const node = m.nodes.find(
        (n) =>
          n.obstacles?.some((o) => m.tasks[o.taskId].obstacle === 'lockers') &&
          m.edges.some((e) => !e.obstacle && [e.from, e.to].includes(m.start) && [e.from, e.to].includes(n.id)),
      );
      if (node) return { seed: s, place: node.id };
    }
    return null;
  });
  check(found, 'some round has the locker wall next to the start');
  await page.evaluate((seed) => {
    globalThis.__piko.director.clear();
    globalThis.__piko.game.scene.start('Map', { seed });
  }, found.seed);
  await page.waitForTimeout(300);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the greeting ends',
    40000,
  );
  await tapPlace(page, found.place);
}

const skillAt = (level) => ({ level, attempts: 8, successes: 8, recent: [], fails: 0, eased: false, review: null });

/**
 * The locker wall on a phone: Piko says in which locker his backpack is, the doors carry digits
 * without dots. The speaker says the number again, which is no mistake. A wrong door opens empty,
 * closes, the number comes again and the doors rest; a tap during the rest does nothing. After the
 * mistake Piko's hand shows the steps; then the right door opens and the backpack goes to Piko.
 */
async function lockersWall(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 4,
    rounds: 1,
    skills: { count: skillAt(2) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToLockers(page);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Lockers'), 'the locker wall shows', 40000);
  await waitFor(page, lockersReady, 'the locker wall is ready for the child', 40000);
  const start = await lockersState(page);
  const said = await page.evaluate(() => window.__said);
  check(
    said.some((x) => /Rucksack/.test(x)),
    `Piko says where his backpack is (${JSON.stringify(said)})`,
  );
  check(start.arrow, 'an arrow points at the doors');
  check(start.params.numbers.length >= 3, 'at least three doors');
  await shot(page, 'lockers-1-question');
  // The speaker says the number again; listening is no mistake.
  const before = (await page.evaluate(() => window.__said)).length;
  await tapLockers(page, 'speaker');
  await waitFor(page, `() => window.__said.length > ${before}`, 'the speaker says the number', 5000);
  await waitFor(page, lockersReady, 'ready again after listening', 20000);
  const listened = await lockersState(page);
  check(listened.listens === 1 && listened.mistakes === 0, 'listening again is counted as listening, not a mistake');
  // A wrong door: opens empty, closes, the doors rest.
  await tapLockers(page, 'wrong');
  await page.waitForTimeout(450);
  await shot(page, 'lockers-2-wrong-door-empty');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Lockers').resting,
    'the doors rest after a mistake',
    20000,
  );
  await shot(page, 'lockers-3-doors-rest');
  await tapLockers(page, 'right');
  await page.waitForTimeout(200);
  check(!(await lockersState(page)).open, 'a tap during the rest does nothing');
  await waitFor(page, lockersReady, 'the child may go on after the hand', 40000);
  const after = await lockersState(page);
  check(after.mistakes === 1 && !after.open, 'one mistake, the door is still closed');
  check(after.help === 1, 'after the mistake the hand shows the steps');
  await tapLockers(page, 'right');
  await page.waitForTimeout(500);
  await shot(page, 'lockers-4-backpack');
  await waitFor(
    page,
    () => !globalThis.__piko.game.scene.isActive('Lockers'),
    'through the door and onto the slide',
    60000,
  );
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Map'), 'down the slide and back on the map', 60000);
  const history = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').round.results);
  check(
    history.some((r) => r.skill === 'numerals' && r.solved && r.mistakes === 1),
    `the round knows (${JSON.stringify(history)})`,
  );
  await finish(page, errors);
}

/** Level 3: six doors with 6 and 9. */
async function lockersSixDoors(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 6,
    rounds: 3,
    skills: { count: skillAt(3), numerals: skillAt(3) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToLockers(page);
  await waitFor(page, lockersReady, 'the locker wall is ready', 40000);
  const start = await lockersState(page);
  check(
    start.params.numbers.length === 6 && [6, 9].every((n) => start.params.numbers.includes(n)),
    `six doors with 6 and 9 (${start.params.numbers})`,
  );
  await shot(page, 'lockers-5-six-doors');
  await playLockers(page);
  await finish(page, errors);
}

/** A device without a voice for the language: no round brings the locker wall or asks for digits. */
async function lockersSilent(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 5,
    rounds: 3,
    skills: { count: skillAt(3) },
  });
  await page.addInitScript(() => (window.__noVoices = true));
  await page.reload();
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await page.waitForTimeout(2000); // the browser has had time to list its voices
  const seen = await page.evaluate(() => {
    const { app } = globalThis.__piko;
    let lockers = 0;
    for (let s = 1; s < 300; s++)
      for (const t of Object.values(app.newMission(s).tasks))
        if (t.obstacle === 'lockers' || t.skill === 'numerals') lockers += 1;
    return lockers;
  });
  check(seen === 0, `no locker wall without a voice (${seen})`);
  await finish(page, errors);
}

// ---------- the question gate ----------

/** The gate's questions are open over the close-up. */
const gateAsks = `() => globalThis.__piko.game.scene.isActive('Gate') && !!globalThis.__piko.game.scene.getScene('Gate').questions && !!document.querySelector('.u-overlay')`;

/**
 * On the way: the gate is not what a round scenario checks, so its questions are closed unanswered
 * (each pass then counts as missed); after the second pass the door opens anyway.
 */
async function playGate(page) {
  for (let pass = 0; pass < 2; pass++) {
    await waitFor(
      page,
      `() => !globalThis.__piko.game.scene.isActive('Gate') || globalThis.__piko.game.scene.getScene('Gate').result || (${gateAsks})()`,
      'the gate asks',
      30000,
    );
    const asking = await page.evaluate(`(${gateAsks})()`);
    if (!asking) break;
    await page.evaluate(() => globalThis.__piko.game.scene.getScene('Gate').questions.close(true));
  }
  await waitFor(
    page,
    () => !globalThis.__piko.game.scene.isActive('Gate') || globalThis.__piko.game.scene.getScene('Gate').result,
    'the gate opens',
    30000,
  );
}

/** The stations' own skills come at the question gate too: the clock and the weight, on their stages. */
async function gateOwnSkills(browser, url) {
  for (const [skill, stage] of [
    ['clock', 'bus'],
    ['weight', 'workbench'],
  ]) {
    const { page, errors } = await practise(browser, url, {
      kind: 'gate',
      type: `gate.${skill}`,
      level: 1,
      scene: 'Gate',
      ready: gateAsks,
    });
    await page.waitForSelector(`.u-overlay[data-stage="${stage}"]`, { timeout: 20000 });
    check(await page.evaluate(() => globalThis.__stage.tasks.length === 1), `the gate asks one ${skill} question`);
    await page.waitForTimeout(2500);
    await shot(page, `gate-${skill}`);
    await playGate(page);
    await finish(page, errors);
  }
}

/** Answers the button box's question "both rows still the same?" right or wrong. */
async function answerKeep(page, right) {
  const before = await page.evaluate(() => globalThis.__stage.answers.length);
  await page.waitForSelector('.u-stage .ui.yesno.on', { timeout: 30000 });
  const asksSame = await page.evaluate(() => /same|gleich viele/i.test(window.__said.at(-1)));
  await page.click(`.u-stage .ui.yesno.on button[data-a="${asksSame === right ? 'yes' : 'no'}"]`);
  await waitFor(page, `() => globalThis.__stage.answers.length === ${before + 1}`, 'the answer is taken', 20000);
}

/** A first answer that does not fit at the gate: no answer is taken yet; a hint plays and the question waits again. */
async function missKeepFirst(page) {
  await page.waitForSelector('.u-stage .ui.yesno.on', { timeout: 30000 });
  const before = await page.evaluate(() => ({
    answers: globalThis.__stage.answers.length,
    said: window.__said.length,
  }));
  const asksSame = await page.evaluate(() => /same|gleich viele/i.test(window.__said.at(-1)));
  await page.click(`.u-stage .ui.yesno.on button[data-a="${asksSame ? 'no' : 'yes'}"]`);
  await waitFor(
    page,
    () => !!document.querySelector('.bt-stage .btn.glow'),
    'the hint: the buttons light up pair by pair',
    10000,
  );
  await page.waitForSelector('.u-stage .ui.yesno.on', { timeout: 30000 });
  const after = await page.evaluate(() => ({ answers: globalThis.__stage.answers.length, said: window.__said.length }));
  check(after.answers === before.answers, 'the first miss is not yet an answer');
  const extra = await page.evaluate((n) => window.__said.slice(n), before.said);
  check(after.said === before.said, `the hint is a picture: nothing is said (${JSON.stringify(extra)})`);
}

/**
 * The question gate (scenes/GateScene.js) with "amounts stay the same": one main question of the
 * button box on level 1. A first miss gets a hint (the buttons light up pair by pair, nothing said) and
 * one more try. Wrong after the hint too: the stage shows the answer, and the question comes once
 * more. There a miss gets its hint again, and right after it the door opens: solved with help. Each
 * is one mistake; a right answer is not said.
 */
async function gateQuestions(browser, url) {
  const { page, errors } = await practise(browser, url, {
    kind: 'gate',
    type: 'gate.conserve',
    level: 1,
    scene: 'Gate',
    ready: gateAsks,
  });
  await page.waitForSelector('.u-overlay[data-stage="buttons"]', { timeout: 20000 });
  check(
    await page.evaluate(() => globalThis.__stage.tasks.length === 1 && globalThis.__stage.tasks[0].step === 'keep'),
    'the gate asks one main question of the button box',
  );
  await page.waitForSelector('.u-stage .ui.yesno.on', { timeout: 30000 });
  await shot(page, 'gate-1-question');
  await missKeepFirst(page);
  await answerKeep(page, false);
  check(await page.evaluate(() => globalThis.__stage.answers[0] === false), 'wrong after the hint does not fit');
  // The missed question comes again.
  await waitFor(
    page,
    () =>
      globalThis.__stage.tasks.length === 1 &&
      globalThis.__stage.answers.length === 0 &&
      !!document.querySelector('.u-overlay'),
    'the missed question is asked once more',
    30000,
  );
  check(
    await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').round.active.mistakes === 1),
    'the miss is one mistake',
  );
  await page.waitForSelector('.u-stage .ui.yesno.on', { timeout: 30000 });
  await missKeepFirst(page);
  const said = await page.evaluate(() => window.__said.length);
  await answerKeep(page, true);
  check(await page.evaluate(() => globalThis.__stage.answers[0] === true), 'right after the hint, the answer fits');
  await waitFor(page, () => !document.querySelector('.u-overlay'), 'the questions close', 20000);
  check(
    await page.evaluate((n) => window.__said.slice(n).every((t) => !t || /\?$/.test(t)), said),
    'a right answer at the gate is not said',
  );
  check(
    await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').round.active.mistakes === 2),
    'right after the hint is one more mistake',
  );
  await shot(page, 'gate-2-open');
  check(
    await page.evaluate(() => globalThis.__piko.game.scene.getScene('Gate').result?.solved === true),
    'the gate is solved',
  );
  check(
    await page.evaluate(() => Number.isFinite(globalThis.__piko.game.scene.getScene('Gate').result?.ms)),
    'the gate keeps the answer time of its question',
  );
  check(
    await page.evaluate(() => !globalThis.__piko.game.scene.getScene('Gate').helpButton),
    'the gate has no help button',
  );
  await throughTheDoor(page, 'Gate');
  await finish(page, errors);
}

// ---------- the change automat ----------

const changeReady = () => {
  const g = globalThis.__piko.game;
  return g.scene.isActive('Change') && g.scene.getScene('Change').busy === false && !g.scene.getScene('Change').resting;
};
const changeState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Change');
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
    const s = globalThis.__piko.game.scene.getScene('Change');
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
  const at = await page.evaluate((w) => globalThis.__piko.game.scene.getScene('Change').screenOf(w), what);
  await page.mouse.click(at.x, at.y);
};

/** Puts in rods and singles for `n` and presses the button. */
async function fillChange(page, n) {
  for (let i = 0; i < Math.floor(n / 5); i++) await changeOne(page, 'rod');
  for (let i = 0; i < n % 5; i++) await changeOne(page, 'one');
}

/** Plays the change automat that is on. */
async function playChange(page) {
  await waitFor(page, changeReady, 'the change automat is ready for the child', 40000);
  const s = await changeState(page);
  await fillChange(page, s.target);
  await tapChange(page, 'button');
  await waitFor(
    page,
    () => !globalThis.__piko.game.scene.isActive('Change'),
    'through the door and onto the slide',
    60000,
  );
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Map'), 'down the slide and back on the map', 60000);
}

/** Starts a round whose place next to the start has the change automat at `level`, and walks there. */
async function walkToChange(page, level) {
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
    'the first greeting ends',
    30000,
  );
  const found = await page.evaluate((level) => {
    const { app } = globalThis.__piko;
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
    globalThis.__piko.director.clear();
    globalThis.__piko.game.scene.start('Map', { seed });
  }, found.seed);
  await page.waitForTimeout(300);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map',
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
async function changeMachine(browser, url) {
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
    () => globalThis.__piko.game.scene.getScene('Change').resting,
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
    () => !globalThis.__piko.game.scene.isActive('Change'),
    'through the door and onto the slide',
    60000,
  );
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Map'), 'down the slide and back on the map', 60000);
  const results = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').round.results);
  check(
    results.some((r) => r.skill === 'five-frame' && r.solved && r.mistakes === 1),
    `the round knows (${JSON.stringify(results)})`,
  );
  await finish(page, errors);
}

/** Level 2: the digit alone; ten needs both rods, and an eleventh ball does not fit. */
async function changeDigits(browser, url) {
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

// ---------- the feeding, knocking and plug automats, the parcel train and the lift ----------

/** Is the close-up `scene` on and ready for the child (nothing plays, nothing rests)? As source, for waitFor. */
const readyFor = (scene) =>
  `() => { const g = globalThis.__piko.game; const s = g.scene.getScene('${scene}'); return g.scene.isActive('${scene}') && s.busy === false && !s.resting; }`;
const sceneState = (page, scene, pick) =>
  page.evaluate(
    ([k, src]) => {
      const s = globalThis.__piko.game.scene.getScene(k);
      return {
        ...new Function('s', `return (${src})(s)`)(s),
        help: s.help.level,
        arrow: !!s.arrow,
        params: s.task.params,
      };
    },
    [scene, pick.toString()],
  );
async function tapOn(page, scene, what) {
  const at = await screenOf(page, scene, what);
  check(at, `there is a ${what}`);
  await page.mouse.click(at.x, at.y);
}

/** After the right answer: through the door, down the slide, past the ice-cream cart, back on the map. */
async function throughTheDoor(page, scene) {
  await waitFor(
    page,
    `() => !globalThis.__piko.game.scene.isActive('${scene}')`,
    'through the door and onto the slide',
    60000,
  );
  await passIceCream(page);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Map'), 'down the slide and back on the map', 60000);
}

/**
 * Opens the parent area, picks one obstacle at a level and plays it as a guest: walks to its
 * village (or over its bridge) and waits until the close-up is ready. Returns the page.
 */
async function practise(
  browser,
  url,
  { kind, type, level, scene, viewport, phone = false, machine = 0, ready = readyFor(scene) },
) {
  const { page, errors } = await openPage(browser, url, { viewport, phone });
  await page.goto(`${url}#eltern`);
  const [a, b] = (await page.textContent('#parents')).match(/\d+/g).map(Number);
  for (const d of String(a * b)) await page.click(`#parents .pad-key >> text="${d}"`);
  await page.click('#parents .pad-ok');
  await page.waitForSelector('[data-practice=kind]');
  await page.selectOption('[data-practice=kind]', `${kind}:${type}`);
  await page.selectOption('[data-practice=level]', String(level));
  if (machine) await page.selectOption('[data-practice=machine]', String(machine));
  await page.click('[data-practice=play]');
  await waitFor(
    page,
    () => globalThis.__piko?.game?.scene.getScene('Map')?.round?.phase === 'map',
    'the map of the practice round',
    30000,
  );
  const at = await page.evaluate(() => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    return m.screenOf(
      (m.mission.nodes.find((n) => n.obstacles?.length) ?? m.mission.nodes.find((n) => n.type === 'junction')).id,
    );
  });
  await page.mouse.click(at.x, at.y);
  await waitFor(page, ready, `the ${scene} close-up is ready`, 40000);
  return { page, errors };
}

const knockState = (page) =>
  sceneState(page, 'Knock', (s) => ({
    knocks: s.knock.knocks,
    mistakes: s.knock.mistakes,
    listens: s.knock.listens,
    open: s.knock.open,
  }));

async function strikeOwn(page, n) {
  for (let i = 0; i < n; i++) {
    await tapOn(page, 'Knock', 'own');
    await page.waitForTimeout(120);
  }
}

async function playKnock(page) {
  await waitFor(page, readyFor('Knock'), 'the knocking automat is ready for the child', 40000);
  await strikeOwn(page, (await knockState(page)).params.target);
  await tapOn(page, 'Knock', 'button');
  await throughTheDoor(page, 'Knock');
}

/** The knocking automat, level 2: the drum beats once, and tapping it does nothing. The child strikes once too often, takes one back, strikes once too often again and presses: a mistake. Then the drum beats once more by itself, and the right number opens the door. */
async function knockMachine(browser, url) {
  const { page, errors } = await practise(browser, url, {
    kind: 'knock',
    type: 'count-knocks',
    level: 2,
    scene: 'Knock',
  });
  const start = await knockState(page);
  check(
    start.knocks === 0 && start.listens === 0 && start.arrow && start.params.beats.length === start.params.target,
    'the drum has beaten, the child has not yet',
  );
  await tapOn(page, 'Knock', 'drum');
  await page.waitForTimeout(400);
  check(
    await page.evaluate(() => globalThis.__piko.game.scene.getScene('Knock').busy === false),
    'a tap on the drum behind the glass does nothing, it does not play again',
  );
  await strikeOwn(page, start.params.target + 1);
  check((await knockState(page)).knocks === start.params.target + 1, 'every strike lights a lamp');
  await tapOn(page, 'Knock', 'lamps');
  await page.waitForTimeout(150);
  check((await knockState(page)).knocks === start.params.target, 'a tap on the lamps takes one back');
  await strikeOwn(page, 1);
  await shot(page, 'knock-1-one-too-many');
  await tapOn(page, 'Knock', 'button');
  await page.waitForTimeout(start.params.target * 160 + 600);
  await shot(page, 'knock-2-compare');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Knock').resting,
    'the bell rests after a mistake',
    20000,
  );
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Knock').knock.listens === 1,
    'the drum beats once more after the mistake',
    20000,
  );
  await page.waitForTimeout(300);
  await shot(page, 'knock-3-drum-again');
  await waitFor(page, readyFor('Knock'), 'the child may go on after the hand', 60000);
  const after = await knockState(page);
  check(
    after.mistakes === 1 && after.knocks === 0 && after.help === 1 && after.listens === 1,
    `one mistake, the lamps are out, the drum beat once more by itself (${JSON.stringify(after)})`,
  );
  await strikeOwn(page, start.params.target);
  await tapOn(page, 'Knock', 'button');
  await throughTheDoor(page, 'Knock');
  await finish(page, errors);
}

const plugsState = (page) =>
  sceneState(page, 'Plugs', (s) => ({ links: s.plugs.links, mistakes: s.plugs.mistakes, open: s.plugs.open }));

async function plugAll(page) {
  const p = (await plugsState(page)).params;
  for (let i = 0; i < p.left.length; i++) {
    // On a busy machine a drag can come while the plug before it still moves, and is lost; then
    // the door never opens and the friend takes over. So each plug is put in until it holds.
    for (let tries = 0; tries < 4; tries++) {
      const now = await plugsState(page);
      if (now.open || now.links[i] === p.answer[i]) break;
      await dragTo(page, 'Plugs', `plug${i}`, `card${p.answer[i]}`);
      await page.waitForTimeout(250 + tries * 400);
    }
  }
}

async function playPlugs(page) {
  await waitFor(page, readyFor('Plugs'), 'the plug automat is ready for the child', 40000);
  await plugAll(page);
  await throughTheDoor(page, 'Plugs');
}

/** The plug automat: a plug in the wrong digit sparks and jumps back; each card of things plugged into its digit opens the door. */
async function plugsMachine(browser, url, { level = 1, shots = 'plugs' } = {}) {
  const { page, errors } = await practise(browser, url, { kind: 'plugs', type: 'plug-numeral', level, scene: 'Plugs' });
  const start = await plugsState(page);
  check(
    start.params.left.every((c, i) => start.params.right[start.params.answer[i]].n === c.n),
    'every card of things has its digit on the right',
  );
  await shot(page, `${shots}-1-start`);
  const bad = start.params.answer[0] === 0 ? 1 : 0;
  await dragTo(page, 'Plugs', 'plug0', `card${bad}`);
  await page.waitForTimeout(200);
  await shot(page, `${shots}-2-spark`);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Plugs').resting,
    'the plugs rest after a mistake',
    20000,
  );
  await waitFor(page, readyFor('Plugs'), 'the child may go on after the hand', 40000);
  const after = await plugsState(page);
  check(after.mistakes === 1 && after.links.every((l) => l === null), 'one mistake, the plug is back');
  await dragTo(page, 'Plugs', 'plug0', `card${start.params.answer[0]}`);
  await page.waitForTimeout(400);
  check((await plugsState(page)).links[0] === start.params.answer[0], 'the right card keeps the plug');
  await shot(page, `${shots}-3-one-plugged`);
  await plugAll(page);
  await throughTheDoor(page, 'Plugs');
  await finish(page, errors);
}
const plugsTen = (browser, url) => plugsMachine(browser, url, { level: 3, shots: 'plugs-ten' });

const trainState = (page) =>
  sceneState(page, 'Train', (s) => ({ mistakes: s.train.mistakes, open: s.train.open, tried: s.train.tried }));

async function playTrain(page) {
  await waitFor(page, readyFor('Train'), 'the parcel train is ready for the child', 40000);
  await dragTo(page, 'Train', 'parcel', 'right');
  await throughTheDoor(page, 'Train');
}

/** The parcel train: the board shows which wagon from the engine; the wrong wagon shakes the parcel off, the right one keeps it and the train drives off. */
async function trainMachine(browser, url, { level = 1, shots = 'train' } = {}) {
  const { page, errors } = await practise(browser, url, {
    kind: 'train',
    type: 'ordinal-wagon',
    level,
    scene: 'Train',
  });
  const start = await trainState(page);
  await shot(page, `${shots}-1-start`);
  await dragTo(page, 'Train', 'parcel', 'wrong');
  await page.waitForTimeout(300);
  await shot(page, `${shots}-2-wagon-shakes`);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Train').resting,
    'the parcel rests after a mistake',
    20000,
  );
  await waitFor(page, readyFor('Train'), 'the child may go on after the hand', 40000);
  check((await trainState(page)).mistakes === 1, 'one mistake');
  await dragTo(page, 'Train', 'parcel', 'right');
  await page.waitForTimeout(1200);
  await shot(page, `${shots}-3-drives-off`);
  check(
    (await trainState(page)).open &&
      start.params.answer ===
        (start.params.from === 'left' ? start.params.place - 1 : start.params.wagons - start.params.place),
    'the right wagon, counted from the engine',
  );
  await throughTheDoor(page, 'Train');
  await finish(page, errors);
}
const trainFromTheRight = (browser, url) => trainMachine(browser, url, { level: 3, shots: 'train-right' });

const liftState = (page) => sceneState(page, 'Lift', (s) => ({ open: s.slots.open, mistakes: s.slots.mistakes }));

async function fillLift(page) {
  const magic = await page.evaluate(() => !!globalThis.__piko.game.scene.getScene('Lift').magic);
  for (let k = 0; k < 4; k++) {
    const s = await liftState(page);
    if (!s.open.length) return;
    if (magic) await waitFor(page, readyFor('Lift'), 'the lift is ready for the child', 30000);
    if (magic && !(await screenOf(page, 'Lift', 'right'))) {
      await dragTo(page, 'Lift', 'raw', 'machine');
      await waitFor(page, readyFor('Lift'), 'the machine made a button', 30000);
      await dragTo(page, 'Lift', 'out', 'gap');
    } else await dragTo(page, 'Lift', 'right', `gap${s.open[0]}`);
    await page.waitForTimeout(400);
  }
}

async function playLift(page) {
  await waitFor(page, readyFor('Lift'), 'the lift is ready for the child', 40000);
  await fillLift(page);
  await throughTheDoor(page, 'Lift');
}

/** The lift: a wrong button jerks the cabin and goes back; the right buttons let the cabin ride down, counting, and the door opens. */
async function liftMachine(browser, url, { level = 1, shots = 'lift' } = {}) {
  const { page, errors } = await practise(browser, url, { kind: 'lift', type: 'count-down', level, scene: 'Lift' });
  await shot(page, `${shots}-1-start`);
  await dragTo(page, 'Lift', 'wrong', 'gap0');
  await page.waitForTimeout(300);
  await shot(page, `${shots}-2-wrong-button`);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Lift').resting,
    'the buttons rest after a mistake',
    20000,
  );
  await waitFor(page, readyFor('Lift'), 'the child may go on after the hand', 40000);
  check((await liftState(page)).mistakes === 1, 'one mistake');
  await page.evaluate(() => (window.__said = []));
  await fillLift(page);
  await page.waitForTimeout(1500);
  await shot(page, `${shots}-3-riding-down`);
  await throughTheDoor(page, 'Lift');
  const said = await page.evaluate(() => window.__said);
  // The guest hears the language of the pages: German or English.
  const [two, one] = said.includes('eins') ? ['zwei', 'eins'] : ['two', 'one'];
  check(said.includes(one) && said.indexOf(two) < said.indexOf(one), `the lift counts down (${said.join(', ')})`);
  await finish(page, errors);
}
const liftFromTen = (browser, url) => liftMachine(browser, url, { level: 3, shots: 'lift-ten' });

// ---------- the egg automat ----------

const eggsState = (page) =>
  sceneState(page, 'Eggs', (s) => ({
    mistakes: s.eggs.mistakes,
    full: s.eggs.full,
    looks: s.eggs.looks,
    lidOpen: s.lidOpen,
    eye: !!s.eye,
    label: !!s.label?.visible,
  }));

async function playEggs(page) {
  await waitFor(page, readyFor('Eggs'), 'the egg automat is ready for the child', 40000);
  await tapOn(page, 'Eggs', 'right');
  await throughTheDoor(page, 'Eggs');
}

/**
 * The egg automat, friends of ten, level 3: the lid is shut and shows the eggs inside as a digit.
 * A basket with too many: the carton fills and the eggs left over roll down, all go back and the
 * baskets rest. Then the partner basket fills the carton, the lid closes and the door opens.
 */
async function eggsTen(browser, url) {
  const { page, errors } = await practise(browser, url, { kind: 'eggs', type: 'egg-ten', level: 3, scene: 'Eggs' });
  const start = await eggsState(page);
  check(
    start.params.whole === 10 && !start.lidOpen && start.label && !start.eye,
    'the lid is shut and shows the digit, there is no eye',
  );
  await shot(page, 'eggs-ten-1-digit');
  const wrong = start.params.baskets.some((n) => n > start.params.missing) ? 'more' : 'fewer';
  await tapOn(page, 'Eggs', wrong);
  await page.waitForTimeout(wrong === 'more' ? 2600 : 2200);
  await shot(page, `eggs-ten-2-${wrong === 'more' ? 'too-many-roll-down' : 'too-few-gaps-blink'}`);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Eggs').resting,
    'the baskets rest after a mistake',
    20000,
  );
  await shot(page, 'eggs-ten-3-baskets-rest');
  await waitFor(page, readyFor('Eggs'), 'the child may go on after the hand', 40000);
  const after = await eggsState(page);
  check(
    after.mistakes === 1 && !after.full && after.help === 1,
    'one mistake, the carton is not full, the hand helped',
  );
  await tapOn(page, 'Eggs', 'right');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Eggs').closedFull,
    'the carton is full and its lid closes',
    20000,
  );
  await shot(page, 'eggs-ten-4-full-lid-closed');
  await throughTheDoor(page, 'Eggs');
  await finish(page, errors);
}

/** Friends of five, level 1: half a carton, open. Too few eggs leave places that blink. */
async function eggsFive(browser, url) {
  const { page, errors } = await practise(browser, url, { kind: 'eggs', type: 'egg-five', level: 1, scene: 'Eggs' });
  const start = await eggsState(page);
  check(
    start.params.whole === 5 && start.lidOpen && !start.label && start.arrow,
    'half a carton, open, an arrow at the baskets',
  );
  await shot(page, 'eggs-five-1-open');
  const wrong = start.params.baskets.some((n) => n < start.params.missing) ? 'fewer' : 'more';
  await tapOn(page, 'Eggs', wrong);
  await page.waitForTimeout(1700);
  await shot(page, `eggs-five-2-${wrong}`);
  await waitFor(page, readyFor('Eggs'), 'the child may go on', 40000);
  check((await eggsState(page)).mistakes === 1, 'one mistake');
  await playEggs(page);
  await finish(page, errors);
}

/** Friends of ten, level 2: the carton is open only for a moment; the eye opens it again, which is no mistake. */
async function eggsLook(browser, url) {
  const { page, errors } = await practise(browser, url, { kind: 'eggs', type: 'egg-ten', level: 2, scene: 'Eggs' });
  const start = await eggsState(page);
  check(start.eye && !start.lidOpen, 'the eye is there and the carton is shut again');
  await shot(page, 'eggs-look-1-shut');
  await tapOn(page, 'Eggs', 'eye');
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Eggs').lidOpen, 'the eye opens the carton', 5000);
  await page.waitForTimeout(400);
  await shot(page, 'eggs-look-2-open');
  await waitFor(page, readyFor('Eggs'), 'the carton is shut again', 20000);
  const looked = await eggsState(page);
  check(looked.looks === 1 && looked.mistakes === 0 && !looked.lidOpen, 'looking is counted as a look, not a mistake');
  await playEggs(page);
  await finish(page, errors);
}

/** The fourth levels with a whole of ten (friends of ten): the two funnels, the pier bridge and completing at the automatic door. */
async function splitTen(browser, url) {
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
    await page.evaluate(() => globalThis.__piko.game.scene.getScene('Pier').task.params.total === 10),
    'the river is ten wide',
  );
  await shot(page, 'split-ten-2-pier');
  await playGap(page, 'Pier');
  await finish(page, errors);
  ({ page, errors } = await practise(browser, url, { kind: 'door', type: 'complete-amount', level: 4, scene: 'Door' }));
  const door = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').task.params);
  check(
    door.target === 10 && door.already >= 1 && door.already <= 9,
    `the door wants ten, some balls are inside (${door.already})`,
  );
  await shot(page, 'split-ten-3-door');
  await playDoor(page);
  await finish(page, errors);
}

/** Friends of five on the two funnels, level 3: the whole is always 5, the display shows only the digit, the board the split to make. */
async function funnelsFive(browser, url) {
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
    await page.evaluate(() => globalThis.__piko.game.scene.getScene('Funnels').shown.every((b) => b.alpha === 0)),
    'the balls of the display are hidden',
  );
  await shot(page, 'funnels-five-1');
  await playFunnels(page);
  await finish(page, errors);
}

const jarsState = (page) =>
  sceneState(page, 'Jars', (s) => ({
    mistakes: s.state.mistakes,
    open: s.state.open,
    filled: s.state.filled.slice(),
    lamps: s.jars.map((j) => j.lamp.texture.key),
    resting: s.resting,
  }));

/** Pours the bowl for each jar into it, from the smallest jar up. */
async function pourRight(page) {
  const { params } = await jarsState(page);
  for (let k = 0; k < params.jars.length; k++) {
    await waitFor(page, readyFor('Jars'), 'the jar automat is ready for the next bowl', 40000);
    await dragTo(page, 'Jars', 'right', 'rightJar');
    await page.waitForTimeout(300);
  }
}

async function playJars(page) {
  await waitFor(page, readyFor('Jars'), 'the jar automat is ready for the child', 40000);
  await pourRight(page);
  await throughTheDoor(page, 'Jars');
}

/**
 * The jar automat, level 2: two bowls one ball apart, the fewer often spread wider. The bowl with
 * more into the small jar: the balls go in, the jar shakes, they jump back and the bowls rest.
 * Then each bowl into its jar: the lamps go on and the door opens.
 */
async function jarsMoreFewer(browser, url) {
  const { page, errors } = await practise(browser, url, {
    kind: 'jars',
    type: 'compare-jars',
    level: 2,
    scene: 'Jars',
  });
  const start = await jarsState(page);
  check(
    start.params.bowls.length === 2 &&
      start.params.jars.length === 2 &&
      start.arrow &&
      start.lamps.every((k) => k === 'jars-lamp-off'),
    'two bowls, two jars with their lamps off, an arrow at the bowls',
  );
  await shot(page, 'jars-1-start');
  const most = start.params.bowls.findIndex((b) => b.n === Math.max(...start.params.jars));
  await dragTo(page, 'Jars', `bowl${most}`, 'jar0');
  await page.waitForTimeout(1500);
  await shot(page, 'jars-2-too-many-shakes');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Jars').resting,
    'the bowls rest after a mistake',
    20000,
  );
  await shot(page, 'jars-3-bowls-rest');
  await waitFor(page, readyFor('Jars'), 'the child may go on after the hand', 40000);
  const after = await jarsState(page);
  check(
    after.mistakes === 1 && after.filled.every((f) => f === null) && after.help === 1,
    'one mistake, both jars still empty, the hand helped',
  );
  await dragTo(page, 'Jars', 'right', 'rightJar');
  await waitFor(
    page,
    `() => globalThis.__piko.game.scene.getScene('Jars').state.filled[0] !== null && !globalThis.__piko.game.scene.getScene('Jars').busy`,
    'the small jar takes the bowl with fewer',
    20000,
  );
  const one = await jarsState(page);
  check(one.lamps[0] === 'jars-lamp-on' && one.lamps[1] === 'jars-lamp-off', 'the lamp of the small jar is on');
  await shot(page, 'jars-4-small-jar-full');
  // Let go high over the machine, beside the jar: its part of the machine catches the bowl.
  await dragTo(page, 'Jars', 'right', 'overRightJar');
  await throughTheDoor(page, 'Jars');
  await finish(page, errors);
}

/** The jar automat, level 3: three bowls, small, middle and large jar; each bowl into its jar opens the door. */
async function jarsThree(browser, url) {
  const { page, errors } = await practise(browser, url, {
    kind: 'jars',
    type: 'compare-jars',
    level: 3,
    scene: 'Jars',
  });
  const start = await jarsState(page);
  check(start.params.bowls.length === 3 && start.params.jars.length === 3, 'three bowls, three jars');
  await shot(page, 'jars-three-1-start');
  await pourRight(page);
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Jars').state.open, 'every jar is full', 20000);
  await shot(page, 'jars-three-2-all-full');
  await throughTheDoor(page, 'Jars');
  await finish(page, errors);
}

/**
 * The first level of help: Piko's hand moves from part to part. (It used to stay where it was made
 * on the automats whose hint builds its glides before the hand exists.)
 */
async function handMoves(browser, url, { kind, type, scene, level = 1 }) {
  const { page, errors } = await practise(browser, url, { kind, type, level, scene });
  await page.evaluate((k) => globalThis.__piko.game.scene.getScene(k).giveHelp(1), scene);
  // Look for up to 9 s, and stop once it went far enough: on a slow machine the first look can come
  // late in the hand's first short glide (the Flash hint then shows the balls a while before the cups).
  const seen = [];
  let far = 0;
  for (let i = 0; i < 30 && far <= 60; i++) {
    await page.waitForTimeout(300);
    const at = await page.evaluate((k) => {
      const hand = globalThis.__piko.game.scene
        .getScene(k)
        .children.list.find((o) => o.type === 'Container' && o.depth > 60);
      return hand ? { x: hand.x, y: hand.y } : null;
    }, scene);
    if (at) seen.push(at);
    far = Math.max(0, ...seen.map((p) => Math.max(...seen.map((q) => Math.hypot(p.x - q.x, p.y - q.y)))));
  }
  check(far > 60, `the hand moves in the hint of the ${scene} automat (it went ${Math.round(far)} px)`);
  await waitFor(page, readyFor(scene), `the hint at the ${scene} automat has played`, 60000);
  await finish(page, errors);
}

const HINTS = [
  { kind: 'eggs', type: 'egg-five', scene: 'Eggs' },
  { kind: 'jars', type: 'compare-jars', scene: 'Jars' },
  { kind: 'flash', type: 'flash-amount', scene: 'Flash' },
  { kind: 'knock', type: 'count-knocks', scene: 'Knock' },
  { kind: 'lockers', type: 'locker-numeral', scene: 'Lockers' },
  { kind: 'lift', type: 'count-down', scene: 'Lift' },
  { kind: 'plugs', type: 'plug-numeral', scene: 'Plugs' },
  { kind: 'train', type: 'ordinal-wagon', scene: 'Train' },
];
async function handMovesA(browser, url) {
  for (const h of HINTS.slice(0, 5)) await handMoves(browser, url, h);
}
async function handMovesB(browser, url) {
  for (const h of HINTS.slice(5)) await handMoves(browser, url, h);
}

// ---------- run ----------

/** Every station sheet at every level opens from the parent page's address, and takes its right answer. */
async function stationProbes(browser, url) {
  const { page, errors } = await openPage(browser, url);
  // The page may still be starting (or reloading once for a new service worker): wait for the hook.
  await page.waitForFunction(() => globalThis.__station?.types, null, { timeout: 20000 });
  const types = await page.evaluate(() => globalThis.__station.types);
  for (const type of types) {
    for (const level of [1, type.maxLevel]) {
      // With a scene the probe shows sheets also for a skill that has a stage (cookieStation plays those).
      await page.evaluate(
        ([s, l, scene]) => (location.hash = `#probe/${s}/${l}/${scene}`),
        [type.skill, level, type.scenes[0]],
      );
      await page
        .waitForSelector('.u-overlay .u-card:not([disabled])', { timeout: 10000 })
        .catch(async () =>
          check(
            false,
            `${type.skill} ${level}: the station's sheet wakes up ${await page.evaluate(() => JSON.stringify({ hash: location.hash, cards: [...document.querySelectorAll('.u-card')].map((c) => c.disabled), said: window.__said.slice(-3), body: document.body.className }))}`,
          ),
        );
      const sheet = await page.evaluate(() => ({
        answer: globalThis.__station.sheet.answer,
        lay: !!globalThis.__station.sheet.lay,
        more: globalThis.__station.moreSteps,
      }));
      if (!sheet.lay && !sheet.more) {
        await page.click(`.u-card[data-i="${sheet.answer}"]`);
        check(
          await page.$eval(`.u-card[data-i="${sheet.answer}"]`, (c) => c.classList.contains('is-right')),
          `${type.skill} ${level}: the right card is taken`,
        );
      }
      await page.click('.u-overlay .u-home');
      await waitFor(
        page,
        () => !document.querySelector('.u-overlay') && location.hash === '',
        `${type.skill} ${level}: the way back leads to the landing page`,
      );
    }
  }
  await finish(page, errors);
}

/**
 * Five friends at the cookie tray ask in two steps too: first how many lie on the red plate, then how
 * many more fit; the answer then reads "x and y make 5".
 */
async function friendsTwoSteps(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await page.evaluate(() => (location.hash = '#probe/five-friends/1'));
  await page.waitForSelector('.u-overlay[data-stage="cookies"] .ck-stage', { timeout: 10000 });
  await waitFor(
    page,
    () => globalThis.__stage.tasks[0]?.step === 'fill5',
    'the first question is how many more fit',
    10000,
  );
  await page.waitForSelector('.ck-stage .ui.nums.on', { timeout: 20000 });
  const red = await page.evaluate(() => document.querySelectorAll('.ck-stage .ck[data-loc="red"]').length);
  const said = await page.evaluate(() => window.__said.slice(-2).join(' / '));
  check(
    /roten Teller|red plate/.test(said) && !/fit|passen|free|frei/.test(said),
    `first it asks how many lie on the red plate (${said})`,
  );
  await shot(page, 'friends-1-how-many');
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${red}"]`);
  // The stage may count the plate at the child's pace: every tap counts the next cookie.
  const asksFit = () =>
    /fit|passen|free|frei/.test(window.__said.at(-1)) && !!document.querySelector('.ck-stage .ui.nums.on');
  for (let i = 0; i < 40 && !(await page.evaluate(asksFit)); i++) {
    await page.mouse.click(640, 600);
    await new Promise((r) => setTimeout(r, 500));
  }
  await waitFor(page, asksFit, 'then it asks how many more fit', 20000);
  check(
    await page.evaluate(() => globalThis.__stage.answers.length === 0),
    'the count before does not count as the answer',
  );
  await shot(page, 'friends-2-how-many-fit');
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${5 - red}"]`);
  await waitFor(page, () => globalThis.__stage.answers.length === 1, 'the answer is taken', 20000);
  check(await page.evaluate(() => globalThis.__stage.answers[0] === true), 'the places still free fit');
  check(
    await page.evaluate(() => window.__said.some((l) => /make five|sind fünf/.test(l))),
    'and it says the bond to five',
  );
  await finish(page, errors);
}

/**
 * One more at the cookie tray asks in two steps: first how many lie on the red plate, then one comes
 * in under the cover, then how many now. Only the second answer counts.
 */
async function oneMoreTwoSteps(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await page.evaluate(() => (location.hash = '#probe/one-more/1'));
  await page.waitForSelector('.u-overlay[data-stage="cookies"] .ck-stage', { timeout: 10000 });
  await waitFor(page, () => globalThis.__stage.tasks[0]?.step === 'add', 'the first question is one more', 10000);
  await page.waitForSelector('.ck-stage .ui.nums.on', { timeout: 20000 });
  await shot(page, 'one-more-1-how-many');
  const before = await page.evaluate(() => document.querySelectorAll('.ck-stage .ck[data-loc="red"]').length);
  const said = await page.evaluate(() => window.__said.slice(-3).join(' / '));
  check(/roten Teller|red plate/.test(said), `first it asks how many lie on the red plate (${said})`);
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${before}"]`);
  const oneIn = () => window.__said.some((l) => /Einer kommt dazu|One more comes in/.test(l));
  for (let i = 0; i < 40 && !(await page.evaluate(oneIn)); i++) {
    await page.mouse.click(640, 600);
    await new Promise((r) => setTimeout(r, 500));
  }
  await waitFor(page, oneIn, 'then one comes in', 20000);
  check(
    await page.evaluate(() => globalThis.__stage.answers.length === 0),
    'the count before does not count as the answer',
  );
  await waitFor(
    page,
    () => /Glocke|cover/.test(window.__said.at(-1)) && !!document.querySelector('.ck-stage .ui.nums.on'),
    'then it asks how many now',
    20000,
  );
  await shot(page, 'one-more-2-how-many-now');
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${before + 1}"]`);
  for (let i = 0; i < 40 && !(await page.evaluate(() => globalThis.__stage.answers.length)); i++) {
    await page.mouse.click(640, 600);
    await new Promise((r) => setTimeout(r, 500));
  }
  await waitFor(page, () => globalThis.__stage.answers.length === 1, 'the answer is taken', 20000);
  check(await page.evaluate(() => globalThis.__stage.answers[0] === true), 'one more than before fits');
  await finish(page, errors);
}

/**
 * The cookie tray in a station (core/stages.js): the probe for counting opens the stage, not a
 * sheet. The child counts the red plate and taps that number; the answer counts. The way back
 * stops the stage at once and leads to the landing page.
 */
async function cookieStation(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await page.evaluate(() => (location.hash = '#probe/count/2'));
  await page.waitForSelector('.u-overlay[data-stage="cookies"] .ck-stage', { timeout: 10000 });
  check(
    await page.evaluate(
      () =>
        globalThis.__stage.tasks.length === 4 &&
        globalThis.__stage.tasks.every((t) => t.step === 'count' && t.level === 2),
    ),
    'the visit asks four times how many, at the level asked for',
  );
  await page.waitForSelector('.ck-stage .ui.nums.on', { timeout: 20000 });
  await shot(page, 'stage-1-count');
  const red = await page.evaluate(() => document.querySelectorAll('.ck-stage .ck[data-loc="red"]').length);
  check(
    red === (await page.evaluate(() => globalThis.__stage.tasks[0].cookies)),
    'all the cookies of the question lie on the red plate',
  );
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${red}"]`);
  // The stage counts the plate at the child's pace: every tap anywhere counts the next cookie.
  for (let i = 0; i < 40 && !(await page.evaluate(() => globalThis.__stage.answers.length)); i++) {
    await page.mouse.click(640, 600);
    await new Promise((r) => setTimeout(r, 500));
  }
  await waitFor(page, () => globalThis.__stage.answers.length === 1, 'the answer is taken', 20000);
  check(await page.evaluate(() => globalThis.__stage.answers[0] === true), 'the right number fits');
  await page.click('.u-overlay .u-home');
  await waitFor(
    page,
    () => !document.querySelector('.u-overlay') && !document.querySelector('.ck-stage') && location.hash === '',
    'the way back closes the stage and leads to the landing page',
  );
  await finish(page, errors);
}

/**
 * Friends of five on the cookie tray: a wrong number first is not yet an answer. The free places of the
 * plate of five light up one after another, nothing is said, and the child answers again; right after
 * the hint the answer fits (solved with help).
 */
async function fiveFriendsHint(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await page.evaluate(() => (location.hash = '#probe/five-friends/1'));
  await page.waitForSelector('.u-overlay[data-stage="cookies"] .ck-stage', { timeout: 10000 });
  await waitFor(
    page,
    () => globalThis.__stage.tasks[0]?.step === 'fill5',
    'the first question asks how many more fit on the plate of five',
    10000,
  );
  // First the plate is counted (how many lie on it); then comes the question how many more fit.
  await page.waitForSelector('.ck-stage .ui.nums.on', { timeout: 20000 });
  const lying = await page.evaluate(() => document.querySelectorAll('.ck-stage .ck[data-loc="red"]').length);
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${lying}"]`);
  await waitFor(
    page,
    () => /fit|passen/i.test(window.__said.at(-1) ?? '') && !!document.querySelector('.ck-stage .ui.nums.on'),
    'the stage asks how many more fit',
    45000,
  );
  const free = 5 - lying;
  const said = await page.evaluate(() => window.__said.length);
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${free === 1 ? 2 : free - 1}"]`);
  const lit = new Set();
  await waitFor(page, () => !document.querySelector('.ck-stage .ui.nums.on'), 'the first answer is taken in', 5000);
  for (let i = 0; i < 60 && !(await page.evaluate(() => !!document.querySelector('.ck-stage .ui.nums.on'))); i++) {
    for (const k of await page.evaluate(() =>
      [...document.querySelectorAll('.ck-stage .pl.hint')].map((e) => e.dataset.i),
    ))
      lit.add(k);
    await new Promise((r) => setTimeout(r, 100));
  }
  await shot(page, 'stage-3-five-friends-hint');
  check(lit.size === free, `the free places light up one after another (${lit.size} of ${free})`);
  check(await page.evaluate(() => globalThis.__stage.answers.length === 0), 'the first miss is not yet an answer');
  check(await page.evaluate((n) => window.__said.length === n, said), 'the hint is a picture: nothing is said');
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${free}"]`);
  await waitFor(page, () => globalThis.__stage.answers.length === 1, 'the second answer is taken', 20000);
  check(await page.evaluate(() => globalThis.__stage.answers[0] === true), 'right after the hint, the answer fits');
  await page.click('.u-overlay .u-home');
  await finish(page, errors);
}

/**
 * The other seven stages in a station (core/stages.js): every skill they play opens its stage at
 * levels 1 and 3, asks at the stage level the game chose, and the way back stops it. One answer at
 * the button box (both rows still have the same) is taken and fits.
 */
async function otherStages(browser, url) {
  const { page, errors } = await openPage(browser, url);
  const STAGE_MAP = JSON.parse(readFileSync(new URL('../src/data/stages.json', import.meta.url)));
  const skills = Object.entries(STAGE_MAP).filter(([k, e]) => k !== '_' && e.stage !== 'cookies');
  for (const [skill, entry] of skills) {
    for (const level of [1, 3]) {
      const said = await page.evaluate(() => window.__said.length);
      await page.evaluate((h) => (location.hash = h), `#probe/${skill}/${level}`);
      await page.waitForSelector(`.u-overlay[data-stage="${entry.stage}"]`, { timeout: 10000 });
      const at = entry.levels[level - 1].at;
      check(
        await page.evaluate(
          (a) => globalThis.__stage.tasks.length > 0 && globalThis.__stage.tasks.every((t) => t.at === a),
          at,
        ),
        `${skill} ${level}: every question at stage level ${at}`,
      );
      await waitFor(
        page,
        `() => window.__said.slice(${said}).some((t) => t.length > 0)`,
        `${skill} ${level}: the stage asks`,
        20000,
      );
      if (skill === 'conserve' && level === 1) {
        await shot(page, 'stage-2-buttons');
        await page.waitForSelector('.u-stage .ui.yesno.on', { timeout: 20000 });
        const yes = await page.evaluate(() => globalThis.__stage.answers.length === 0);
        check(yes, 'no answer before the child answers');
        // "Do both rows have the same?" is yes, "more in the long row?" is no.
        const asksSame = await page.evaluate(() => /same|gleich viele/i.test(window.__said.at(-1)));
        await page.click(`.u-stage .ui.yesno.on button[data-a="${asksSame ? 'yes' : 'no'}"]`);
        await waitFor(page, () => globalThis.__stage.answers.length === 1, 'the answer is taken', 20000);
        check(await page.evaluate(() => globalThis.__stage.answers[0] === true), 'the right answer fits');
      }
      await page.click('.u-overlay .u-home');
      await waitFor(
        page,
        () => !document.querySelector('.u-overlay') && !document.querySelector('.u-stage') && location.hash === '',
        `${skill} ${level}: the way back closes the stage`,
      );
    }
  }
  await finish(page, errors);
}

// ---------- the playground ----------

const inPlayground = (page, fn, arg) =>
  page.evaluate(
    ([f, a]) => new Function('p', 'a', `return (${f})(p, a)`)(globalThis.__piko.game.scene.getScene('Playground'), a),
    [fn.toString(), arg],
  );

/**
 * Waits until the game has drawn two more frames. A thing put on the screen this frame is not
 * tappable before the game has drawn it once; on a slow machine a tap came in between and was lost.
 */
async function frames(page) {
  const frame = await page.evaluate(() => globalThis.__piko.game.loop.frame);
  await waitFor(page, `() => globalThis.__piko.game.loop.frame >= ${frame + 2}`, 'the game draws two frames', 10000);
}

async function tapIn(page, name) {
  await frames(page);
  const p = await inPlayground(page, (pg, n) => pg.screenOf(n), name);
  check(p && p.x > 0 && p.y > 0, `${name} is on the screen`);
  await page.mouse.click(p.x, p.y);
}

/**
 * The playground off the fork before the last village: the child walks there, plays memory with the friend (the friend
 * takes its turns by itself) and "find the pair" alone, and goes back to the map, where the round
 * goes on as before.
 */
async function playground(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, { rounds: 3 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
    'the greeting ends',
    30000,
  );
  const id = await page.evaluate(
    () => globalThis.__piko.game.scene.getScene('Map').mission.nodes.find((n) => n.type === 'playground').id,
  );
  await shot(page, 'playground-0-map');
  // The playground hangs off the fork after the second last task: each walk there stops at an automat first.
  let stops = 0;
  for (; stops < 8; stops++) {
    // The close-up of the last automat may still be closing while the map already goes on.
    await waitFor(
      page,
      `() => !${JSON.stringify(CLOSE_UPS)}.some((k) => globalThis.__piko.game.scene.isActive(k))`,
      'the automat is closed',
      20000,
    );
    await frames(page);
    await tapPlace(page, id);
    await waitFor(
      page,
      `() => globalThis.__piko.game.scene.isActive('Playground') || ${JSON.stringify(CLOSE_UPS)}.some((k) => globalThis.__piko.game.scene.isActive(k))`,
      'the walk ends at an automat or at the playground',
      40000,
    );
    if (await page.evaluate(() => globalThis.__piko.game.scene.isActive('Playground'))) break;
    await playOnTheWay(page);
  }
  check(stops >= 1, `the tasks before the fork come before the playground (${stops} automats)`);
  const solved = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').round.results.length);
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'games',
    'the round knows the child is at the games',
    10000,
  );
  await page.waitForTimeout(400);
  await shot(page, 'playground-1-games');
  // Memory with the friend, level 1: the child turns pairs it knows; the friend plays its turns.
  await tapIn(page, 'game-memory');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Playground').screen === 'who',
    'who plays and how hard',
  );
  await shot(page, 'playground-2-who');
  await tapIn(page, 'level-friend-2');
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Playground').screen === 'memory', 'memory starts');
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
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Playground').screen === 'end', 'memory ends', 90000);
  const scores = await inPlayground(page, (pg) => pg.scores);
  check(scores.child + scores.friend === 6, `every pair went to a player (${JSON.stringify(scores)})`);
  await page.waitForTimeout(1800);
  await shot(page, 'playground-4-memory-end');
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('piko.playground.x')));
  check(kept && Number.isFinite(kept['memory-2']), "the friend's strength is kept for the child");
  await tapIn(page, 'next');
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Playground').screen === 'who', 'back to the choice');
  // Find the pair alone, level 3: a wrong picture shakes, the right one takes the card.
  await page.evaluate(() => globalThis.__piko.game.scene.getScene('Playground').showWho('pairs'));
  await tapIn(page, 'level-alone-3');
  await waitFor(
    page,
    () => globalThis.__piko.game.scene.getScene('Playground').screen === 'pairs',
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
          const pg = globalThis.__piko.game.scene.getScene('Playground');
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
    () => globalThis.__piko.game.scene.getScene('Playground').screen === 'end',
    'find the pair ends',
    60000,
  );
  check((await inPlayground(page, (pg) => pg.scores.child)) === 9, "alone, every card is the child's");
  // The way back: to the choice, to the games, to the map.
  for (let k = 0; k < 3; k++) {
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
    await page.waitForTimeout(400);
  }
  await waitFor(
    page,
    () =>
      !globalThis.__piko.game.scene.isActive('Playground') &&
      globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
    'back on the map',
    20000,
  );
  check(
    (await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').round.results.length)) === solved,
    'the games are not counted for the learner model',
  );
  // A second visit: the way back leads out again (it once stayed shut after the first visit).
  await page.waitForTimeout(400);
  await tapPlace(page, id);
  await waitFor(page, () => globalThis.__piko.game.scene.isActive('Playground'), 'the playground opens again', 30000);
  await page.waitForTimeout(400);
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
  await waitFor(
    page,
    () =>
      !globalThis.__piko.game.scene.isActive('Playground') &&
      globalThis.__piko.game.scene.getScene('Map').round.phase === 'map',
    'back on the map after a second visit',
    20000,
  );
  // The round goes on: the child walks from the playground to the last village.
  const next = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').nextPlace());
  await tapPlace(page, next);
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase !== 'map', 'the child walks on');
  await finish(page, errors);
}

// Every scenario with how long it took on a GitHub machine (seconds, Dec 2026). The machines
// share the scenarios by these times, so that all of them are done at about the same moment.
// A new scenario without a time counts as a minute; add its time here once it has run.
const SECONDS = {
  playground: 100,
  animalCorners: 15,
  sunSets: 3,
  cookieStation: 15,
  fiveFriendsHint: 60,
  otherStages: 200,
  stationProbes: 60,
  offlineAfterFirstVisit: 3,
  startAndComeBack: 7,
  turnThePhone: 6,
  parentsTryTheGame: 5,
  parentsPractiseOne: 4,
  firstRoundOnTheMap: 265,
  bigRoundOnTheMap: 74,
  pikoHelpsAtTheDoor: 77,
  pikoHelpsAfterAPause: 24,
  ballsAlreadyInside: 46,
  anotherWay: 63,
  flashWindow: 45,
  flashHarder: 42,
  funnelsTogether: 46,
  funnelsBoard: 70,
  sorterMachine: 61,
  sorterBySize: 52,
  sorterByShape: 48,
  scaleMachine: 42,
  scaleDigits: 38,
  scaleTwoWeights: 29,
  lockersWall: 31,
  lockersSixDoors: 26,
  lockersSilent: 4,
  changeMachine: 39,
  changeDigits: 39,
  gateQuestions: 100,
  knockMachine: 45,
  plugsMachine: 35,
  plugsTen: 35,
  trainMachine: 30,
  trainFromTheRight: 30,
  liftMachine: 40,
  liftFromTen: 40,
  eggsTen: 40,
  eggsFive: 35,
  eggsLook: 35,
  jarsMoreFewer: 45,
  jarsThree: 40,
  handMovesA: 90,
  handMovesB: 90,
  splitTen: 137,
  funnelsFive: 30,
  plankBridge: 108,
  numberBridge: 68,
  seesawBridge: 77,
  slopeBridge: 70,
  stoneBridge: 103,
  planBridge: 69,
  wingsBridge: 69,
  wingsHarder: 60,
  ballBridge: 62,
  stairBridge: 45,
  boardBridge: 39,
  pierBridge: 45,
  magicMachine: 60,
  magicForm: 60,
  magicTwoMachines: 60,
  minusLift: 60,
  minusStairs: 70,
  plusPlanks: 70,
};
const scenarios = {
  animalCorners,
  sunSets,
  playground,
  cookieStation,
  fiveFriendsHint,
  oneMoreTwoSteps,
  friendsTwoSteps,
  otherStages,
  stationProbes,
  offlineAfterFirstVisit,
  startAndComeBack,
  homeNeedsTwoTaps,
  homeFromACloseUp,
  backIsQuick,
  turnThePhone,
  parentsTryTheGame,
  parentsPractiseOne,
  firstRoundOnTheMap,
  bigRoundOnTheMap,
  pikoHelpsAtTheDoor,
  pikoHelpsAfterAPause,
  ballsAlreadyInside,
  anotherWay,
  flashWindow,
  flashHarder,
  funnelsTogether,
  funnelsBoard,
  funnelsOnIphone,
  sorterMachine,
  sorterBySize,
  sorterByShape,
  scaleMachine,
  scaleDigits,
  scaleTwoWeights,
  lockersWall,
  lockersSixDoors,
  lockersSilent,
  changeMachine,
  changeDigits,
  gateQuestions,
  gateOwnSkills,
  knockMachine,
  plugsMachine,
  plugsTen,
  trainMachine,
  trainFromTheRight,
  liftMachine,
  liftFromTen,
  eggsTen,
  eggsFive,
  eggsLook,
  jarsMoreFewer,
  jarsThree,
  handMovesA,
  handMovesB,
  splitTen,
  funnelsFive,
  plankBridge,
  numberBridge,
  seesawBridge,
  slopeBridge,
  stoneBridge,
  planBridge,
  wingsBridge,
  wingsHarder,
  ballBridge,
  stairBridge,
  boardBridge,
  pierBridge,
  magicMachine,
  magicForm,
  magicTwoMachines,
  minusLift,
  minusStairs,
  plusPlanks,
};
// `node e2e/play.mjs <name> ...` plays only the scenarios named.
const only = process.argv.slice(2);
const unknown = only.filter((name) => !scenarios[name]);
if (unknown.length) throw new Error(`No such scenario: ${unknown.join(', ')}`);
// `SHARD=2/8` plays the second of eight shares: the longest scenarios are dealt out first, each to
// the share with the least to do so far, and that share takes its turn in the "lanes" below.
const [part, parts] = (process.env.SHARD || '1/1').split('/').map(Number);
if (!(part >= 1 && part <= parts)) throw new Error(`SHARD must look like 2/8, got ${process.env.SHARD}`);
// `PARALLEL=2` plays two scenarios side by side in one browser. A GitHub machine has four cores:
// two at once slow each other down only a little.
const lanes = Math.max(1, Number(process.env.PARALLEL) || 1);
const seconds = (name) => SECONDS[name] ?? 60;
const byLength = Object.keys(scenarios).sort((a, b) => seconds(b) - seconds(a) || a.localeCompare(b));
const load = Array.from({ length: parts * lanes }, () => ({ total: 0, names: [] }));
for (const name of byLength) {
  const lane = load.reduce((min, l) => (l.total < min.total ? l : min));
  lane.total += seconds(name);
  lane.names.push(name);
}
// Lanes go round the shares, so each share gets `lanes` of them.
const mine = load
  .filter((_, i) => i % parts === part - 1)
  .map((l) => l.names.filter((name) => !only.length || only.includes(name)));

// What the machine is, so a slow run can be told from a broken game.
console.log(`machine: ${cpus().length} x ${cpus()[0]?.model ?? '?'}, ${Math.round(totalmem() / 2 ** 30)} GB`);
const server = await preview({ preview: { port: 4179, strictPort: false }, logLevel: 'error' });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  executablePath: CHROME,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
console.log(`browser: ${browser.version()}`);
let failed = 0;
let count = 0;
// Without SHARD and PARALLEL everything plays one after another, as before.
await Promise.all(
  mine.map(async (names) => {
    for (const name of names) {
      const t0 = Date.now();
      count += 1;
      // A scenario that fails never reaches its own `page.close()`. Its game would go on drawing
      // for the rest of the share and slow every scenario after it, so one failure became many:
      // whatever a scenario opened is closed here, however it ended.
      const opened = [];
      const own = {
        newPage: async (...args) => (opened.push(await browser.newPage(...args)), opened.at(-1)),
        newContext: async (...args) => (opened.push(await browser.newContext(...args)), opened.at(-1)),
      };
      try {
        await scenarios[name](own, url);
        console.log(`ok    ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
      } catch (e) {
        failed += 1;
        console.error(`FAIL  ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s): ${e.message}`);
      } finally {
        for (const o of opened) await o.close().catch(() => {});
      }
    }
  }),
);
await browser.close();
await server.close();
if (!count) {
  console.error('No scenario was played: check the names and SHARD.');
  process.exit(1);
}
console.log(`${count - failed} of ${count} scenarios passed in ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
