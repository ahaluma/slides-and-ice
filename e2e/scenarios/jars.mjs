/**
 * The jars.
 */
import { check, finish, shot, waitFor } from '../lib/page.mjs';
import { dragTo, practise, readyFor, sceneState, throughTheDoor } from '../lib/closeup.mjs';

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

export async function playJars(page) {
  await waitFor(page, readyFor('Jars'), 'the jar automat is ready for the child', 40000);
  await pourRight(page);
  await throughTheDoor(page, 'Jars');
}

/**
 * The jar automat, level 2: two bowls one ball apart, the fewer often spread wider. The bowl with
 * more into the small jar: the balls go in, the jar shakes, they jump back and the bowls rest.
 * Then each bowl into its jar: the lamps go on and the door opens.
 */
export async function jarsMoreFewer(browser, url) {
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
    () => globalThis.__slidesAndIce.game.scene.getScene('Jars').resting,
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
    `() => globalThis.__slidesAndIce.game.scene.getScene('Jars').state.filled[0] !== null && !globalThis.__slidesAndIce.game.scene.getScene('Jars').busy`,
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
export async function jarsThree(browser, url) {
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
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Jars').state.open,
    'every jar is full',
    20000,
  );
  await shot(page, 'jars-three-2-all-full');
  await throughTheDoor(page, 'Jars');
  await finish(page, errors);
}
