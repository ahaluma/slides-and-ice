/**
 * The locker wall.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { passIceCream, tapPlace } from '../lib/map.mjs';
import { skillAt } from '../lib/closeup.mjs';

const lockersReady = () => {
  const g = globalThis.__slidesAndIce.game;
  return (
    g.scene.isActive('Lockers') && g.scene.getScene('Lockers').busy === false && !g.scene.getScene('Lockers').resting
  );
};
const lockersState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Lockers');
    return { ...s.lockers, help: s.help.level, arrow: !!s.arrow, params: s.task.params, type: s.task.type };
  });
const tapLockers = async (page, what) => {
  const at = await page.evaluate((w) => globalThis.__slidesAndIce.game.scene.getScene('Lockers').screenOf(w), what);
  await page.mouse.click(at.x, at.y);
};

/** Plays the locker wall that is on. With `wrongFirst` the child first taps a wrong door. */
export async function playLockers(page, { wrongFirst = false } = {}) {
  await waitFor(page, lockersReady, 'the locker wall is ready for the child', 40000);
  if (wrongFirst) {
    await tapLockers(page, 'wrong');
    await waitFor(page, lockersReady, 'the wrong locker is closed again', 40000);
  }
  await tapLockers(page, 'right');
  await waitFor(
    page,
    () => !globalThis.__slidesAndIce.game.scene.isActive('Lockers'),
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

/** Starts a round whose first village is the locker wall and walks there. */
async function walkToLockers(page) {
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map')?.round?.phase === 'map',
    'the first greeting ends',
    30000,
  );
  const found = await page.evaluate(() => {
    const { app } = globalThis.__slidesAndIce;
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
}

/**
 * The locker wall on a phone: Piko says in which locker his backpack is, the doors carry digits
 * without dots. The speaker says the number again, which is no mistake. A wrong door opens empty,
 * closes, the number comes again and the doors rest; a tap during the rest does nothing. After the
 * mistake Piko's hand shows the steps; then the right door opens and the backpack goes to Piko.
 */
export async function lockersWall(browser, url) {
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
  await waitFor(page, () => globalThis.__slidesAndIce.game.scene.isActive('Lockers'), 'the locker wall shows', 40000);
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
    () => globalThis.__slidesAndIce.game.scene.getScene('Lockers').resting,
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
    () => !globalThis.__slidesAndIce.game.scene.isActive('Lockers'),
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
  const history = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').round.results);
  check(
    history.some((r) => r.skill === 'numerals' && r.solved && r.mistakes === 1),
    `the round knows (${JSON.stringify(history)})`,
  );
  await finish(page, errors);
}

/** Level 3: six doors with 6 and 9. */
export async function lockersSixDoors(browser, url) {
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
export async function lockersSilent(browser, url) {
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
    const { app } = globalThis.__slidesAndIce;
    let lockers = 0;
    for (let s = 1; s < 300; s++)
      for (const t of Object.values(app.newMission(s).tasks))
        if (t.obstacle === 'lockers' || t.skill === 'numerals') lockers += 1;
    return lockers;
  });
  check(seen === 0, `no locker wall without a voice (${seen})`);
  await finish(page, errors);
}
