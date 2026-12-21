/**
 * The lift.
 */
import { check, finish, shot, waitFor } from '../lib/page.mjs';
import { dragTo, practise, readyFor, sceneState, screenOf, throughTheDoor } from '../lib/closeup.mjs';

const liftState = (page) => sceneState(page, 'Lift', (s) => ({ open: s.slots.open, mistakes: s.slots.mistakes }));

export async function fillLift(page) {
  const magic = await page.evaluate(() => !!globalThis.__slidesAndIce.game.scene.getScene('Lift').magic);
  for (let k = 0; k < 4; k++) {
    const s = await liftState(page);
    if (!s.open.length) return;
    if (magic) await waitFor(page, readyFor('Lift'), 'the lift is ready for the child', 30000);
    if (magic && !(await screenOf(page, 'Lift', 'right'))) {
      await dragTo(page, 'Lift', 'raw', 'machine');
      await waitFor(page, readyFor('Lift'), 'the machine made a button', 30000);
      await dragTo(page, 'Lift', 'out', 'gap');
    } else await dragTo(page, 'Lift', 'right', `gap${s.open[0]}`);
    await page.waitForTimeout(400);
  }
}

export async function playLift(page) {
  await waitFor(page, readyFor('Lift'), 'the lift is ready for the child', 40000);
  await fillLift(page);
  await throughTheDoor(page, 'Lift');
}

/** The lift: a wrong button jerks the cabin and goes back; the right buttons let the cabin ride down, counting, and the door opens. */
export async function liftMachine(browser, url, { level = 1, shots = 'lift' } = {}) {
  const { page, errors } = await practise(browser, url, { kind: 'lift', type: 'count-down', level, scene: 'Lift' });
  await shot(page, `${shots}-1-start`);
  await dragTo(page, 'Lift', 'wrong', 'gap0');
  await page.waitForTimeout(300);
  await shot(page, `${shots}-2-wrong-button`);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Lift').resting,
    'the buttons rest after a mistake',
    20000,
  );
  await waitFor(page, readyFor('Lift'), 'the child may go on after the hand', 40000);
  check((await liftState(page)).mistakes === 1, 'one mistake');
  await page.evaluate(() => (window.__said = []));
  await fillLift(page);
  await page.waitForTimeout(1500);
  await shot(page, `${shots}-3-riding-down`);
  await throughTheDoor(page, 'Lift');
  const said = await page.evaluate(() => window.__said);
  // The guest hears the language of the pages: German or English.
  const [two, one] = said.includes('eins') ? ['zwei', 'eins'] : ['two', 'one'];
  check(said.includes(one) && said.indexOf(two) < said.indexOf(one), `the lift counts down (${said.join(', ')})`);
  await finish(page, errors);
}
export const liftFromTen = (browser, url) => liftMachine(browser, url, { level: 3, shots: 'lift-ten' });
