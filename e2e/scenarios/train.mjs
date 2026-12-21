/**
 * The parcel train.
 */
import { check, finish, shot, waitFor } from '../lib/page.mjs';
import { dragTo, practise, readyFor, sceneState, throughTheDoor } from '../lib/closeup.mjs';

const trainState = (page) =>
  sceneState(page, 'Train', (s) => ({ mistakes: s.train.mistakes, open: s.train.open, tried: s.train.tried }));

export async function playTrain(page) {
  await waitFor(page, readyFor('Train'), 'the parcel train is ready for the child', 40000);
  await dragTo(page, 'Train', 'parcel', 'right');
  await throughTheDoor(page, 'Train');
}

/** The parcel train: the board shows which wagon from the engine; the wrong wagon shakes the parcel off, the right one keeps it and the train drives off. */
export async function trainMachine(browser, url, { level = 1, shots = 'train' } = {}) {
  const { page, errors } = await practise(browser, url, {
    kind: 'train',
    type: 'ordinal-wagon',
    level,
    scene: 'Train',
  });
  const start = await trainState(page);
  await shot(page, `${shots}-1-start`);
  await dragTo(page, 'Train', 'parcel', 'wrong');
  await page.waitForTimeout(300);
  await shot(page, `${shots}-2-wagon-shakes`);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Train').resting,
    'the parcel rests after a mistake',
    20000,
  );
  await waitFor(page, readyFor('Train'), 'the child may go on after the hand', 40000);
  check((await trainState(page)).mistakes === 1, 'one mistake');
  await dragTo(page, 'Train', 'parcel', 'right');
  await page.waitForTimeout(1200);
  await shot(page, `${shots}-3-drives-off`);
  check(
    (await trainState(page)).open &&
      start.params.answer ===
        (start.params.from === 'left' ? start.params.place - 1 : start.params.wagons - start.params.place),
    'the right wagon, counted from the engine',
  );
  await throughTheDoor(page, 'Train');
  await finish(page, errors);
}
export const trainFromTheRight = (browser, url) => trainMachine(browser, url, { level: 3, shots: 'train-right' });
