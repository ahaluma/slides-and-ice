/**
 * Piko's hand in the first level of help, on the automats.
 */
import { check, finish, waitFor } from '../lib/page.mjs';
import { practise, readyFor } from '../lib/closeup.mjs';

/**
 * The first level of help: Piko's hand moves from part to part. (It used to stay where it was made
 * on the automats whose hint builds its glides before the hand exists.)
 */
async function handMoves(browser, url, { kind, type, scene, level = 1 }) {
  const { page, errors } = await practise(browser, url, { kind, type, level, scene });
  await page.evaluate((k) => globalThis.__slidesAndIce.game.scene.getScene(k).giveHelp(1), scene);
  // Look for up to 9 s, and stop once it went far enough: on a slow machine the first look can come
  // late in the hand's first short glide (the Flash hint then shows the balls a while before the cups).
  const seen = [];
  let far = 0;
  for (let i = 0; i < 30 && far <= 60; i++) {
    await page.waitForTimeout(300);
    const at = await page.evaluate((k) => {
      const hand = globalThis.__slidesAndIce.game.scene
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
export async function handMovesA(browser, url) {
  for (const h of HINTS.slice(0, 5)) await handMoves(browser, url, h);
}
export async function handMovesB(browser, url) {
  for (const h of HINTS.slice(5)) await handMoves(browser, url, h);
}
