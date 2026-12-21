/**
 * The balance automat.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { passIceCream, playHome, tapPlace } from '../lib/map.mjs';
import { skillAt } from '../lib/closeup.mjs';

const scaleReady = () => {
  const g = globalThis.__slidesAndIce.game;
  const s = g.scene.getScene('Scale');
  return g.scene.isActive('Scale') && s.busy === false && !s.resting;
};
const scaleState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Scale');
    return { ...s.bal, help: s.help.level, arrow: !!s.arrow, resting: s.resting, dots: s.dots, angle: s.angle };
  });

/** Drags weight `id` onto the right pan. */
async function weighOne(page, id) {
  const [from, to] = await page.evaluate((id) => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Scale');
    return [s.screenOf(`weight:${id}`), s.screenOf('pan')];
  }, id);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, Math.min(from.y, to.y) - 30, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
}

/** Puts the right weights into the pan, one after another. */
export async function playScale(page) {
  await waitFor(page, scaleReady, 'the balance automat is ready for the child', 40000);
  for (let i = 0; i < 6; i++) {
    const s = await scaleState(page);
    if (s.open) break;
    const step = await page.evaluate(() => {
      const sc = globalThis.__slidesAndIce.game.scene.getScene('Scale');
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
        const g = globalThis.__slidesAndIce.game;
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
    () => !globalThis.__slidesAndIce.game.scene.isActive('Scale'),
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

/** Starts a round whose place next to the start has the balance automat at `level`, and walks there. */
async function walkToScale(page, level) {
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
          n.obstacles?.some((o) => m.tasks[o.taskId].obstacle === 'scale' && m.tasks[o.taskId].difficulty === level) &&
          m.edges.some((e) => !e.obstacle && [e.from, e.to].includes(m.start) && [e.from, e.to].includes(n.id)),
      );
      if (node) return { seed: s, place: node.id };
    }
    return null;
  }, level);
  check(found, `some round has a balance automat on level ${level} next to the start`);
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
  await waitFor(page, scaleReady, 'the balance automat is ready', 40000);
}

/**
 * The balance automat on a phone, age 4, level 1: the balls' side hangs down; a weight too heavy
 * tips the balance, slides back, and the weights rest (a drag during the rest does nothing). The
 * hand shows the right one; with it the balance lies level and the door opens.
 */
export async function scaleMachine(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 4,
    rounds: 1,
    skills: { count: skillAt(2), 'numeral-set': skillAt(1) },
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
    () => globalThis.__slidesAndIce.game.scene.getScene('Scale').resting,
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
      const s = globalThis.__slidesAndIce.game.scene.getScene('Scale');
      return s.bal.open && s.angle === 0;
    },
    'level with the right weight, and the door opens',
    20000,
  );
  await shot(page, 'scale-4-level');
  await waitFor(
    page,
    () => !globalThis.__slidesAndIce.game.scene.isActive('Scale'),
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
  // Every village is closed: the rest of the way home is played too.
  await playHome(page, 'home', { shop: false });
  await waitFor(page, () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'end', 'home', 60000);
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('slides-and-ice.learner.x')).history);
  check(
    history[0].skill === 'numeral-set' && history[0].solved && history[0].mistakes === 1,
    `the learner model knows (${JSON.stringify(history[0])})`,
  );
  await finish(page, errors);
}

/** Level 2: bare digits, mixed, no weight alone fits; a pause brings the hand and the dots back. */
export async function scaleDigits(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 5,
    rounds: 1,
    skills: { count: skillAt(3), 'numeral-set': skillAt(2) },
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
    () => globalThis.__slidesAndIce.game.scene.getScene('Scale').help.level >= 1,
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
export async function scaleTwoWeights(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, {
    viewport: { width: 844, height: 390 },
    phone: true,
    age: 5,
    rounds: 1,
    skills: { count: skillAt(3), 'numeral-set': skillAt(3) },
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
