/**
 * The plug automat.
 */
import { check, finish, shot, waitFor } from '../lib/page.mjs';
import { dragTo, practise, readyFor, sceneState, throughTheDoor } from '../lib/closeup.mjs';

const plugsState = (page) =>
  sceneState(page, 'Plugs', (s) => ({ links: s.plugs.links, mistakes: s.plugs.mistakes, open: s.plugs.open }));

async function plugAll(page) {
  const p = (await plugsState(page)).params;
  for (let i = 0; i < p.left.length; i++) {
    // On a busy machine a drag can come while the plug before it still moves, and is lost; then
    // the door never opens and the friend takes over. So each plug is put in until it holds.
    for (let tries = 0; tries < 4; tries++) {
      const now = await plugsState(page);
      if (now.open || now.links[i] === p.answer[i]) break;
      await dragTo(page, 'Plugs', `plug${i}`, `card${p.answer[i]}`);
      await page.waitForTimeout(250 + tries * 400);
    }
  }
}

export async function playPlugs(page) {
  await waitFor(page, readyFor('Plugs'), 'the plug automat is ready for the child', 40000);
  await plugAll(page);
  await throughTheDoor(page, 'Plugs');
}

/** The plug automat: a plug in the wrong digit sparks and jumps back; each card of things plugged into its digit opens the door. */
export async function plugsMachine(browser, url, { level = 1, shots = 'plugs' } = {}) {
  const { page, errors } = await practise(browser, url, { kind: 'plugs', type: 'plug-numeral', level, scene: 'Plugs' });
  const start = await plugsState(page);
  check(
    start.params.left.every((c, i) => start.params.right[start.params.answer[i]].n === c.n),
    'every card of things has its digit on the right',
  );
  await shot(page, `${shots}-1-start`);
  const bad = start.params.answer[0] === 0 ? 1 : 0;
  await dragTo(page, 'Plugs', 'plug0', `card${bad}`);
  await page.waitForTimeout(200);
  await shot(page, `${shots}-2-spark`);
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Plugs').resting,
    'the plugs rest after a mistake',
    20000,
  );
  await waitFor(page, readyFor('Plugs'), 'the child may go on after the hand', 40000);
  const after = await plugsState(page);
  check(after.mistakes === 1 && after.links.every((l) => l === null), 'one mistake, the plug is back');
  await dragTo(page, 'Plugs', 'plug0', `card${start.params.answer[0]}`);
  await page.waitForTimeout(400);
  check((await plugsState(page)).links[0] === start.params.answer[0], 'the right card keeps the plug');
  await shot(page, `${shots}-3-one-plugged`);
  await plugAll(page);
  await throughTheDoor(page, 'Plugs');
  await finish(page, errors);
}
export const plugsTen = (browser, url) => plugsMachine(browser, url, { level: 3, shots: 'plugs-ten' });
