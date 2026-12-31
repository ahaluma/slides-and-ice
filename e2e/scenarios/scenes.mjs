/**
 * One short check for every close-up, the same for all of them. Each opens its obstacle straight
 * from the parent area, at the lowest level, and checks what every close-up must keep: it gets
 * ready, every picture it shows exists, the way back and the Hud can be seen, and played right it
 * opens and the round ends at the ice-cream shop. The scenarios of each obstacle check its own play in depth; these
 * take seconds and name the scene that broke.
 *
 *   node e2e/play.mjs scenes        all of them (npm run test:scenes)
 *   node e2e/play.mjs sceneDoor     one
 */
import { check, finish, shot, waitFor } from '../lib/page.mjs';
import { practise } from '../lib/closeup.mjs';
import { CLOSE_UPS, playerOf } from '../lib/map.mjs';

/** The close-up is on and the child can play: nothing plays, or the question gate asks. */
const playable = (scene) =>
  `() => { const g = globalThis.__slidesAndIce.game; const s = g.scene.getScene('${scene}'); return g.scene.isActive('${scene}') && (s.busy === false || (!!s.questions && !!document.querySelector('.u-overlay'))); }`;

async function sceneCheck(browser, url, scene, viewport) {
  // Every obstacle kind is its scene's key in small letters (src/scenes/closeups.js).
  const { page, errors } = await practise(browser, url, {
    kind: scene.toLowerCase(),
    scene,
    viewport,
    ready: playable(scene),
  });
  const seen = await page.evaluate((k) => {
    const g = globalThis.__slidesAndIce.game;
    const s = g.scene.getScene(k);
    const missing = [];
    const walk = (list) => {
      for (const o of list) {
        if (o.visible && o.texture?.key === '__MISSING') missing.push(o.name || o.type);
        if (o.list) walk(o.list);
      }
    };
    walk(s.children.list);
    const box = g.canvas.getBoundingClientRect();
    return {
      missing,
      sizes: [s.child, s.piko].map((f) => f && Math.abs(f.scaleX)),
      back: s.back ? s.onScreen(s.back) : null,
      box: { left: box.left, top: box.top, right: box.right, bottom: box.bottom },
      hudOnTop: g.scene.getIndex('Hud') > g.scene.getIndex(k),
      mapSleeps: g.scene.isSleeping('Map'),
    };
  }, scene);
  await shot(page, `scene-${scene}${viewport ? '-upright' : ''}`);
  check(!seen.missing.length, `every picture of the ${scene} close-up exists (missing: ${seen.missing.join(', ')})`);
  check(
    seen.back &&
      seen.back.x > seen.box.left &&
      seen.back.x < seen.box.right &&
      seen.back.y > seen.box.top &&
      seen.back.y < seen.box.bottom,
    `the way back of the ${scene} close-up is on the screen`,
  );
  check(seen.sizes[0] === seen.sizes[1], `child and friend are equally big in the ${scene} close-up`);
  check(seen.hudOnTop, `the Hud lies over the ${scene} close-up`);
  check(seen.mapSleeps, `the map sleeps while the ${scene} close-up is open`);
  await playerOf(scene)(page);
  // The practice round has only this obstacle: once it is open, both go home to the ice-cream shop.
  await waitFor(
    page,
    `() => !globalThis.__slidesAndIce.game.scene.isActive('${scene}') && globalThis.__slidesAndIce.game.scene.isActive('IceCream')`,
    `the ${scene} close-up is played right, and the round ends at the ice-cream shop`,
    60000,
  );
  await finish(page, errors);
}

/** `sceneDoor`, `sceneFlash`, ...: one scenario for every close-up. */
export const sceneChecks = Object.fromEntries(
  CLOSE_UPS.map((scene) => [`scene${scene}`, (browser, url) => sceneCheck(browser, url, scene)]),
);

/** `uprightDoor`, ...: the same on a phone held upright, where the camera shows only the part played in (src/obstacles/work.js). */
export const uprightChecks = Object.fromEntries(
  CLOSE_UPS.map((scene) => [
    `upright${scene}`,
    (browser, url) => sceneCheck(browser, url, scene, { width: 390, height: 844 }),
  ]),
);
