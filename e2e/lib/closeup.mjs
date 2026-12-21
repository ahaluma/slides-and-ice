/**
 * What every close-up shares: is it ready, where its parts are on the screen, tapping and
 * dragging them, going through the door after the right answer, and opening one obstacle at a
 * level from the parent area (`practise`).
 */
import { check, openPage, waitFor } from './page.mjs';
import { passIceCream } from './map.mjs';
export const readyAt = (scene) =>
  `() => !globalThis.__slidesAndIce.game.scene.isActive('${scene}') || globalThis.__slidesAndIce.game.scene.getScene('${scene}').won || (globalThis.__slidesAndIce.game.scene.getScene('${scene}').busy === false && !globalThis.__slidesAndIce.game.scene.getScene('${scene}').resting)`;
export const screenOf = (page, scene, what) =>
  page.evaluate(([k, w]) => globalThis.__slidesAndIce.game.scene.getScene(k).screenOf(w), [scene, what]);

/** Drags one thing of a close-up onto another, the way a finger does. */
export async function dragTo(page, scene, what, where) {
  const [from, to] = [await screenOf(page, scene, what), await screenOf(page, scene, where)];
  check(from && to, `there is a ${what} and a ${where}`);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
}

/** A skill the child already plays at `level`, for a profile's `skills`. */
export const skillAt = (level) => ({
  level,
  attempts: 8,
  successes: 8,
  recent: [],
  fails: 0,
  eased: false,
  review: null,
});

/** Is the close-up `scene` on and ready for the child (nothing plays, nothing rests)? As source, for waitFor. */
export const readyFor = (scene) =>
  `() => { const g = globalThis.__slidesAndIce.game; const s = g.scene.getScene('${scene}'); return g.scene.isActive('${scene}') && s.busy === false && !s.resting; }`;
export const sceneState = (page, scene, pick) =>
  page.evaluate(
    ([k, src]) => {
      const s = globalThis.__slidesAndIce.game.scene.getScene(k);
      return {
        ...new Function('s', `return (${src})(s)`)(s),
        help: s.help.level,
        arrow: !!s.arrow,
        params: s.task.params,
      };
    },
    [scene, pick.toString()],
  );
export async function tapOn(page, scene, what) {
  const at = await screenOf(page, scene, what);
  check(at, `there is a ${what}`);
  await page.mouse.click(at.x, at.y);
}

/** After the right answer: through the door, down the slide, past the ice-cream cart, back on the map. */
export async function throughTheDoor(page, scene) {
  await waitFor(
    page,
    `() => !globalThis.__slidesAndIce.game.scene.isActive('${scene}')`,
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

/**
 * Opens the parent area, picks one obstacle at a level (by default its first task at its lowest
 * level) and plays it as a guest: walks to its village (or over its bridge) and waits until the
 * close-up is ready. Returns the page.
 */
export async function practise(
  browser,
  url,
  { kind, type, level, scene, viewport, phone = false, machine = 0, ready = readyFor(scene) },
) {
  const { page, errors } = await openPage(browser, url, { viewport, phone });
  await page.goto(`${url}#eltern`);
  // The page answers the new address a moment later: wait for the question.
  await page.waitForSelector('#parents .pad-key');
  const [a, b] = (await page.textContent('#parents')).match(/\d+/g).map(Number);
  for (const d of String(a * b)) await page.click(`#parents .pad-key >> text="${d}"`);
  await page.click('#parents .pad-ok');
  await page.waitForSelector('[data-practice=kind]');
  // Without a type, the first the parent area offers for the kind; without a level, its lowest.
  type ??= await page.$eval(
    '[data-practice=kind]',
    (el, k) => [...el.options].find((o) => o.value.startsWith(`${k}:`))?.value.split(':')[1],
    kind,
  );
  await page.selectOption('[data-practice=kind]', `${kind}:${type}`);
  level ??= Number(await page.$eval('[data-practice=level]', (el) => el.options[0].value));
  await page.selectOption('[data-practice=level]', String(level));
  if (machine) await page.selectOption('[data-practice=machine]', String(machine));
  await page.click('[data-practice=play]');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce?.game?.scene.getScene('Map')?.round?.phase === 'map',
    'the map of the practice round',
    30000,
  );
  const at = await page.evaluate(() => {
    const m = globalThis.__slidesAndIce.game.scene.getScene('Map');
    return m.screenOf(
      (m.mission.nodes.find((n) => n.obstacles?.length) ?? m.mission.nodes.find((n) => n.type === 'junction')).id,
    );
  });
  await page.mouse.click(at.x, at.y);
  await waitFor(page, ready, `the ${scene} close-up is ready`, 40000);
  return { page, errors };
}
