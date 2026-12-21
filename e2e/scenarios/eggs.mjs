/**
 * The egg automat.
 */
import { check, finish, shot, waitFor } from '../lib/page.mjs';
import { practise, readyFor, sceneState, tapOn, throughTheDoor } from '../lib/closeup.mjs';

const eggsState = (page) =>
  sceneState(page, 'Eggs', (s) => ({
    mistakes: s.eggs.mistakes,
    full: s.eggs.full,
    looks: s.eggs.looks,
    lidOpen: s.lidOpen,
    eye: !!s.eye,
    label: !!s.label?.visible,
  }));

export async function playEggs(page) {
  await waitFor(page, readyFor('Eggs'), 'the egg automat is ready for the child', 40000);
  await tapOn(page, 'Eggs', 'right');
  await throughTheDoor(page, 'Eggs');
}

/**
 * The egg automat, friends of ten, level 3: the lid is shut and shows the eggs inside as a digit.
 * A basket with too many: the carton fills and the eggs left over roll down, all go back and the
 * baskets rest. Then the partner basket fills the carton, the lid closes and the door opens.
 */
export async function eggsTen(browser, url) {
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
    () => globalThis.__slidesAndIce.game.scene.getScene('Eggs').resting,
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
    () => globalThis.__slidesAndIce.game.scene.getScene('Eggs').closedFull,
    'the carton is full and its lid closes',
    20000,
  );
  await shot(page, 'eggs-ten-4-full-lid-closed');
  await throughTheDoor(page, 'Eggs');
  await finish(page, errors);
}

/** Friends of five, level 1: half a carton, open. Too few eggs leave places that blink. */
export async function eggsFive(browser, url) {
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
export async function eggsLook(browser, url) {
  const { page, errors } = await practise(browser, url, { kind: 'eggs', type: 'egg-ten', level: 2, scene: 'Eggs' });
  const start = await eggsState(page);
  check(start.eye && !start.lidOpen, 'the eye is there and the carton is shut again');
  await shot(page, 'eggs-look-1-shut');
  await tapOn(page, 'Eggs', 'eye');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Eggs').lidOpen,
    'the eye opens the carton',
    5000,
  );
  await page.waitForTimeout(400);
  await shot(page, 'eggs-look-2-open');
  await waitFor(page, readyFor('Eggs'), 'the carton is shut again', 20000);
  const looked = await eggsState(page);
  check(looked.looks === 1 && looked.mistakes === 0 && !looked.lidOpen, 'looking is counted as a look, not a mistake');
  await playEggs(page);
  await finish(page, errors);
}
