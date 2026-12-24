/**
 * The knocking automat.
 */
import { check, finish, shot, waitFor } from '../lib/page.mjs';
import { practise, readyFor, sceneState, tapOn, throughTheDoor } from '../lib/closeup.mjs';

const knockState = (page) =>
  sceneState(page, 'Knock', (s) => ({
    knocks: s.knock.knocks,
    mistakes: s.knock.mistakes,
    listens: s.knock.listens,
    open: s.knock.open,
  }));

async function strikeOwn(page, n) {
  for (let i = 0; i < n; i++) {
    await tapOn(page, 'Knock', 'own');
    await page.waitForTimeout(120);
  }
}

export async function playKnock(page) {
  await waitFor(page, readyFor('Knock'), 'the knocking automat is ready for the child', 40000);
  await strikeOwn(page, (await knockState(page)).params.target);
  await tapOn(page, 'Knock', 'button');
  await throughTheDoor(page, 'Knock');
}

/** The knocking automat, level 2: the drum beats once, and tapping it does nothing. The child strikes once too often, takes one back, strikes once too often again and presses: a mistake. Then the drum beats once more by itself, and the right number opens the door. */
export async function knockMachine(browser, url) {
  const { page, errors } = await practise(browser, url, {
    kind: 'knock',
    type: 'count-knocks',
    level: 2,
    scene: 'Knock',
  });
  // A guest hears the language of the pages, so either language may be spoken here.
  const said = await page.evaluate(() => window.__said);
  const told = said.map((t) => (/Trommel|drum/.test(t) ? 'drum' : /Glocke|bell/.test(t) ? 'bell' : t));
  check(told.join() === 'drum,bell', `the friend says once what to do: drum, then bell (${said.join(' / ')})`);
  const start = await knockState(page);
  check(
    start.knocks === 0 && start.listens === 0 && start.arrow && start.params.beats.length === start.params.target,
    'the drum has beaten, the child has not yet',
  );
  await tapOn(page, 'Knock', 'drum');
  await page.waitForTimeout(400);
  check(
    await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Knock').busy === false),
    'a tap on the drum behind the glass does nothing, it does not play again',
  );
  await strikeOwn(page, start.params.target + 1);
  check((await knockState(page)).knocks === start.params.target + 1, 'every strike lights a lamp');
  await tapOn(page, 'Knock', 'lamps');
  await page.waitForTimeout(150);
  check((await knockState(page)).knocks === start.params.target, 'a tap on the lamps takes one back');
  await strikeOwn(page, 1);
  await shot(page, 'knock-1-one-too-many');
  await tapOn(page, 'Knock', 'button');
  await page.waitForTimeout(start.params.target * 160 + 600);
  await shot(page, 'knock-2-compare');
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Knock').resting,
    'the bell rests after a mistake',
    20000,
  );
  await waitFor(
    page,
    () => globalThis.__slidesAndIce.game.scene.getScene('Knock').knock.listens === 1,
    'the drum beats once more after the mistake',
    20000,
  );
  await page.waitForTimeout(300);
  await shot(page, 'knock-3-drum-again');
  await waitFor(page, readyFor('Knock'), 'the child may go on after the hand', 60000);
  const after = await knockState(page);
  check(
    after.mistakes === 1 && after.knocks === 0 && after.help === 1 && after.listens === 1,
    `one mistake, the lamps are out, the drum beat once more by itself (${JSON.stringify(after)})`,
  );
  await strikeOwn(page, start.params.target);
  await tapOn(page, 'Knock', 'button');
  await throughTheDoor(page, 'Knock');
  check(
    (await page.evaluate(() => window.__said.filter((t) => /Trommel|drum/.test(t)).length)) === 1,
    'after a mistake the drum plays again without the explanation',
  );
  await finish(page, errors);
}
