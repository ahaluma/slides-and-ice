/**
 * The pages around the game: starting and coming back, turning the phone, offline, the parent area.
 */
import { PROFILE, check, finish, gameShows, openPage, pagesShow, tapHome, waitFor } from '../lib/page.mjs';

/** Start from the child's picture, go home, start again: the game shows every time. */
export async function startAndComeBack(browser, url) {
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
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('slides-and-ice.playtime.x') ?? 'null'));
  check(stored && Object.values(stored.days)[0] > 0, 'play time is counted');
  check(
    !(await page.evaluate(() => Object.keys(localStorage).some((k) => k.includes('mission')))),
    'no round is stored',
  );
  await finish(page, errors);
}

/** The game goes on in whatever way the phone is held: upright, turned in the middle of an obstacle, and back. */
export async function turnThePhone(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, { viewport: { width: 390, height: 844 }, phone: true });
  await tap('.player');
  await waitFor(page, gameShows, 'the game fills a phone held upright');
  const size = () => page.evaluate(() => [innerWidth, innerHeight, globalThis.__slidesAndIce.game.isPaused]);
  check((await size())[2] === false, 'the game does not wait to be turned');
  for (const viewport of [
    { width: 844, height: 390 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    const wide = viewport.width > viewport.height;
    await waitFor(
      page,
      `() => { const s = globalThis.__slidesAndIce.game.scale; return (s.width > s.height) === ${wide} && Math.min(s.width, s.height) === 720; }`,
      `the canvas turns with the phone (${viewport.width} x ${viewport.height})`,
    );
    await waitFor(page, gameShows, 'the game fills the turned screen');
  }
  await tapHome(page, true);
  await waitFor(page, pagesShow, 'back on the landing page');
  await finish(page, errors);
}

/**
 * After the first visit the game works without a network: the worker has put every file of the
 * build into its cache. And the files of an older build do not stay in the cache for ever.
 */
export async function offlineAfterFirstVisit(browser, url) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.evaluate((profile) => localStorage.setItem('slides-and-ice.profiles', JSON.stringify([profile])), PROFILE);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  // A file of an older build, as an update leaves it behind.
  await page.evaluate(async () =>
    (await caches.open('slides-and-ice-v5')).put(
      new URL('assets/main-old.js', location.href).href,
      new Response('old'),
    ),
  );
  await context.setOffline(true);
  await page.reload();
  await waitFor(page, pagesShow, 'the landing page without a network, after one visit');
  await waitFor(
    page,
    async () =>
      !(await (await caches.open('slides-and-ice-v5')).match(new URL('assets/main-old.js', location.href).href)),
    'the file of the older build leaves the cache',
  );
  check(
    await page.evaluate(async () =>
      (await (await caches.open('slides-and-ice-v5')).keys()).some((r) => /assets\/main-.*\.js$/.test(r.url)),
    ),
    'the game itself stays in the cache',
  );
  await page.click('.player');
  await waitFor(page, gameShows, 'the game starts without a network');
  check(!errors.length, `page errors: ${errors.join(' / ')}`);
  await context.close();
}

/** In the parent area a parent picks one obstacle (here the stone bridge with two magic machines) and plays only that. */
export async function parentsPractiseOne(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await page.goto(`${url}#eltern`);
  // The page answers the new address a moment later: wait for the question.
  await page.waitForSelector('#parents .pad-key');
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
    () => globalThis.__slidesAndIce?.game?.scene.getScene('Map')?.round?.phase === 'map',
    'the map of the practice round',
    30000,
  );
  const tasks = await page.evaluate(() =>
    Object.values(globalThis.__slidesAndIce.game.scene.getScene('Map').mission.tasks).map((t) => ({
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
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
    return m.screenOf(m.mission.edges.find((e) => e.type === 'bridge').id);
  });
  await page.mouse.click(at.x, at.y);
  await waitFor(page, () => globalThis.__slidesAndIce.game.scene.isActive('Stones'), 'the stone bridge opens', 40000);
  check(
    await page.evaluate(() => !!globalThis.__slidesAndIce.game.scene.getScene('Stones').magic),
    'with the magic machine',
  );
  await finish(page, errors);
}

/** The parent area opens behind its question and lets a parent try the game without a profile. */
export async function parentsTryTheGame(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await page.goto(`${url}#eltern`);
  // The page answers the new address a moment later: wait for the question.
  await page.waitForSelector('#parents .pad-key');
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
    await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').sun === null),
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

/**
 * A device from before the name slides&ice keeps its keys with the prefix `piko.`: at the next
 * start they move to the new prefix, the child is still there, and the game starts.
 */
export async function oldNamesMove(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await page.evaluate((profile) => {
    localStorage.clear();
    localStorage.setItem('piko.profiles', JSON.stringify([profile]));
    localStorage.setItem('piko.playtime.x', JSON.stringify({ days: { '2026-12-01': 60 } }));
    localStorage.setItem('other.site', 'stays');
  }, PROFILE);
  await page.reload();
  await waitFor(page, pagesShow, 'the landing page after the move');
  const keys = await page.evaluate(() => Object.keys(localStorage).sort());
  check(!keys.some((k) => k.startsWith('piko.')), `no piko. key is left: ${keys.join(', ')}`);
  check(keys.includes('slides-and-ice.profiles') && keys.includes('other.site'), `the keys moved: ${keys.join(', ')}`);
  const playtime = await page.evaluate(() => JSON.parse(localStorage.getItem('slides-and-ice.playtime.x')));
  check(playtime?.days?.['2026-12-01'] === 60, 'the play time came along');
  await tap('.player');
  await waitFor(page, gameShows, 'the child from before starts the game');
  await finish(page, errors);
}
