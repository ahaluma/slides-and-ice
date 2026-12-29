/**
 * A tap is enough: no obstacle needs a drag, and the map answers every tap.
 *
 * The close-ups are played by the same players as everywhere (e2e/lib/map.mjs, `playerOf`), but
 * the finger never drags: `tapsOnly` turns each drag into a tap on the thing and, where it has
 * several places, a tap on the place.
 */
import { check, finish, gameShows, openPage, shot, waitFor } from '../lib/page.mjs';
import { practise } from '../lib/closeup.mjs';
import { playerOf } from '../lib/map.mjs';

/** The close-ups in which something is moved to a place (in the others everything was tapped before). */
const MOVES = [
  'Door',
  'Funnels',
  'Sorter',
  'Scale',
  'Plugs',
  'Train',
  'Lift',
  'Jars',
  'Planks',
  'Seesaw',
  'Slope',
  'Stones',
  'Plan',
  'Wings',
  'Stairs',
  'Board',
  'Pier',
];

/** From now on a drag of this page's mouse becomes taps. */
function tapsOnly(page, scene) {
  const { mouse } = page;
  const real = { move: mouse.move.bind(mouse), click: mouse.click.bind(mouse) };
  let at = null;
  let from = null;
  const state = () =>
    page.evaluate((k) => {
      const s = globalThis.__slidesAndIce.game.scene.getScene(k);
      return { chosen: !!s.chosen, flying: s.carried.size > 0 };
    }, scene);
  mouse.move = (x, y) => ((at = { x, y }), Promise.resolve());
  mouse.down = () => ((from = at), Promise.resolve());
  mouse.up = async () => {
    await real.click(from.x, from.y);
    if ((await state()).chosen) await real.click(at.x, at.y);
    for (let i = 0; i < 100 && (await state()).flying; i++) await page.waitForTimeout(50);
  };
}

async function tapCheck(browser, url, scene) {
  const { page, errors } = await practise(browser, url, { kind: scene.toLowerCase(), scene });
  tapsOnly(page, scene);
  await playerOf(scene)(page);
  await waitFor(
    page,
    `() => !globalThis.__slidesAndIce.game.scene.isActive('${scene}') && globalThis.__slidesAndIce.game.scene.isActive('IceCream')`,
    `the ${scene} close-up opens with taps alone`,
    60000,
  );
  const mistakes = await page.evaluate(
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').round.results[0].mistakes,
  );
  check(mistakes === 0, `a tap on a thing and its place is no mistake in the ${scene} close-up (${mistakes})`);
  await finish(page, errors);
}

/** `tapDoor`, `tapFunnels`, ...: every obstacle with things to move is played with taps alone. */
export const tapChecks = Object.fromEntries(
  MOVES.map((scene) => [`tap${scene}`, (browser, url) => tapCheck(browser, url, scene)]),
);

/**
 * With several places a tapped thing and its places glow; a tap beside them puts it down again,
 * and that is no mistake.
 */
export async function tapChooses(browser, url) {
  const { page, errors } = await practise(browser, url, { kind: 'train', scene: 'Train', phone: true });
  const at = (what) => page.evaluate((w) => globalThis.__slidesAndIce.game.scene.getScene('Train').screenOf(w), what);
  const chosen = () =>
    page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Train').chosen?.spots.length ?? 0);
  const parcel = await at('parcel');
  await page.touchscreen.tap(parcel.x, parcel.y);
  await page.waitForTimeout(400);
  const wagons = await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Train').spots.wagons.length);
  check((await chosen()) === wagons, 'every wagon glows after a tap on the parcel, not only the right one');
  await shot(page, 'tap-1-chosen');
  await page.touchscreen.tap(parcel.x, parcel.y + 250);
  check((await chosen()) === 0, 'a tap beside the places puts the parcel down');
  const { mistakes, busy } = await page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Train');
    return { mistakes: s.round.active.mistakes, busy: s.busy };
  });
  check(mistakes === 0 && !busy, 'and that is no mistake');
  await finish(page, errors);
}

/**
 * On the map: after a pause the friend runs ahead towards the next place and comes back; a tap
 * ends that at once and starts the walk; and a tap that leads nowhere is still answered.
 */
export async function friendShowsTheWay(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await page.click('.player');
  await waitFor(page, gameShows, 'the game shows');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map')?.round?.phase === 'map',
    'the greeting ends',
    30000,
  );
  const friend = () => page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').piko.x);
  const guiding = () => !!globalThis.__slidesAndIce.game.scene.getScene('Map').guiding;
  const rest = await friend();
  await waitFor(page, guiding, 'after a pause the friend shows the way', 20000);
  await waitFor(
    page,
    `() => globalThis.__slidesAndIce.game.scene.getScene('Map').piko.x > ${rest + 120}`,
    'the friend runs ahead',
    10000,
  );
  await shot(page, 'guide-1-ahead');
  await waitFor(page, `() => !(${guiding})()`, 'the showing ends', 15000);
  check(Math.abs((await friend()) - rest) < 1, 'the friend is back where it stood');

  // The child taps itself: it hops, and nobody walks.
  const self = await page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Map');
    const cam = s.cameras.main;
    const box = s.game.canvas.getBoundingClientRect();
    const k = box.width / s.scale.width;
    const b = s.child.getBounds();
    return {
      x: box.left + (b.centerX - cam.worldView.x) * cam.zoom * k,
      y: box.top + (b.centerY - cam.worldView.y) * cam.zoom * k,
    };
  });
  await page.mouse.click(self.x, self.y);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Map').child.body.y < -210,
    'a tapped figure hops',
    3000,
  );
  check(
    await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').round.phase === 'map'),
    'and nobody walks',
  );

  // A tap in the middle of the showing starts the walk at once.
  await waitFor(page, guiding, 'the friend shows the way again', 20000);
  const next = await page.evaluate(() => {
    const s = globalThis.__slidesAndIce.game.scene.getScene('Map');
    return s.screenOf(s.nextPlace());
  });
  await page.mouse.click(next.x, next.y);
  await waitFor(
    page,
    () => {
      const s = globalThis.__slidesAndIce.game.scene.getScene('Map');
      return !s.guiding && s.round.phase !== 'map';
    },
    'a tap ends the showing and the walk starts',
    5000,
  );
  await finish(page, errors);
}
