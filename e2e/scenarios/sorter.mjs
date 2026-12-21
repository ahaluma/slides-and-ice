/**
 * The sorting automat.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { passIceCream, playHome, tapPlace } from '../lib/map.mjs';
import { skillAt } from '../lib/closeup.mjs';

const sorterReady = () => {
  const g = globalThis.__slidesAndIce.game;
  const s = g.scene.getScene('Sorter');
  return g.scene.isActive('Sorter') && s.busy === false && !s.resting;
};
const sorterState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Sorter');
    return { ...s.sorter, help: s.help.level, arrow: !!s.arrow, resting: s.resting };
  });

/** Drags piece `id` onto slot `index`. */
async function sortPiece(page, id, index) {
  const [from, to] = await page.evaluate(
    ([id, index]) => {
      const s = globalThis.__slidesAndIce.game.scene.getScene('Sorter');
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
export async function playSorter(page) {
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
        const g = globalThis.__slidesAndIce.game;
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
    () => !globalThis.__slidesAndIce.game.scene.isActive('Sorter'),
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

/** Starts a round whose place next to the start has the sorting automat at `level`, and walks there. */
async function walkToSorter(page, level) {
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
          n.obstacles?.some((o) => m.tasks[o.taskId].obstacle === 'sorter' && m.tasks[o.taskId].difficulty === level) &&
          m.edges.some((e) => !e.obstacle && [e.from, e.to].includes(m.start) && [e.from, e.to].includes(n.id)),
      );
      if (node) return { seed: s, place: node.id };
    }
    return null;
  }, level);
  check(found, `some round has a sorting automat on level ${level} next to the start`);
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
  await waitFor(page, sorterReady, 'the sorting automat is ready', 40000);
}

/**
 * Sorting by colour on a phone, age 4: a piece in the wrong slot jumps out, goes back, and the
 * pieces rest (a drag during the rest does nothing). Then every piece into its slot: the door opens.
 * And sorting by size on level 3, for the pictures.
 */
export async function sorterMachine(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 4,
    rounds: 1,
    skills: { sort: skillAt(1) },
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
    () => globalThis.__slidesAndIce.game.scene.getScene('Sorter').resting,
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
  await waitFor(page, () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'end', 'home', 60000);
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('slides-and-ice.learner.x')).history);
  check(
    history[0].skill === 'sort' && history[0].solved && history[0].mistakes === 1,
    `the learner model knows (${JSON.stringify(history[0])})`,
  );
  await finish(page, errors);
}

export async function sorterBySize(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 4,
    rounds: 1,
    skills: { sort: skillAt(3) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToSorter(page, 3);
  check((await sorterState(page)).feature === 'size', 'sorting by size');
  await shot(page, 'sorter-4-size');
  await playSorter(page);
  await finish(page, errors);
}

export async function sorterByShape(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 4,
    rounds: 1,
    skills: { sort: skillAt(2) },
  });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToSorter(page, 2);
  check((await sorterState(page)).feature === 'shape', 'sorting by shape');
  await shot(page, 'sorter-5-shape');
  await playSorter(page);
  await finish(page, errors);
}
