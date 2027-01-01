/**
 * The question gate.
 */
import { check, finish, shot, waitFor } from '../lib/page.mjs';
import { practise, throughTheDoor } from '../lib/closeup.mjs';

/** The gate's questions are open over the close-up. */
const gateAsks = `() => globalThis.__slidesAndIce.game.scene.isActive('Gate') && !!globalThis.__slidesAndIce.game.scene.getScene('Gate').questions && !!document.querySelector('.u-overlay')`;

/**
 * On the way: the gate is not what a round scenario checks, so its questions are closed unanswered
 * (each pass then counts as missed); after the second pass the door opens anyway.
 */
export async function playGate(page) {
  for (let pass = 0; pass < 2; pass++) {
    await waitFor(
      page,
      `() => !globalThis.__slidesAndIce.game.scene.isActive('Gate') || globalThis.__slidesAndIce.game.scene.getScene('Gate').result || (${gateAsks})()`,
      'the gate asks',
      30000,
    );
    const asking = await page.evaluate(`(${gateAsks})()`);
    if (!asking) break;
    await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Gate').questions.close(true));
  }
  await waitFor(
    page,
    () =>
      !globalThis.__slidesAndIce.game.scene.isActive('Gate') ||
      globalThis.__slidesAndIce.game.scene.getScene('Gate').result,
    'the gate opens',
    30000,
  );
}

/** The question gate's own skills: the clock and the weight, on their stages. */
export async function gateOwnSkills(browser, url) {
  for (const [skill, stage] of [
    ['clock', 'bus'],
    ['weight', 'workbench'],
  ]) {
    const { page, errors } = await practise(browser, url, {
      kind: 'gate',
      type: `gate.${skill}`,
      level: 1,
      scene: 'Gate',
      ready: gateAsks,
    });
    await page.waitForSelector(`.u-overlay[data-stage="${stage}"]`, { timeout: 20000 });
    check(await page.evaluate(() => globalThis.__stage.tasks.length === 1), `the gate asks one ${skill} question`);
    await page.waitForTimeout(2500);
    await shot(page, `gate-${skill}`);
    await playGate(page);
    await finish(page, errors);
  }
}

/** Answers the button box's question "both rows still the same?" right or wrong. */
async function answerKeep(page, right) {
  const before = await page.evaluate(() => globalThis.__stage.answers.length);
  await page.waitForSelector('.u-stage .ui.yesno.on', { timeout: 30000 });
  const asksSame = await page.evaluate(() => /same|gleich viele/i.test(window.__said.at(-1)));
  await page.click(`.u-stage .ui.yesno.on button[data-a="${asksSame === right ? 'yes' : 'no'}"]`);
  await waitFor(page, `() => globalThis.__stage.answers.length === ${before + 1}`, 'the answer is taken', 20000);
}

/** A first answer that does not fit at the gate: no answer is taken yet; a hint plays and the question waits again. */
async function missKeepFirst(page) {
  await page.waitForSelector('.u-stage .ui.yesno.on', { timeout: 30000 });
  const before = await page.evaluate(() => ({
    answers: globalThis.__stage.answers.length,
    said: window.__said.length,
  }));
  const asksSame = await page.evaluate(() => /same|gleich viele/i.test(window.__said.at(-1)));
  await page.click(`.u-stage .ui.yesno.on button[data-a="${asksSame ? 'no' : 'yes'}"]`);
  await waitFor(
    page,
    () => !!document.querySelector('.bt-stage .btn.glow'),
    'the hint: the buttons light up pair by pair',
    10000,
  );
  await page.waitForSelector('.u-stage .ui.yesno.on', { timeout: 30000 });
  const after = await page.evaluate(() => ({ answers: globalThis.__stage.answers.length, said: window.__said.length }));
  check(after.answers === before.answers, 'the first miss is not yet an answer');
  const extra = await page.evaluate((n) => window.__said.slice(n), before.said);
  check(after.said === before.said, `the hint is a picture: nothing is said (${JSON.stringify(extra)})`);
}

/**
 * The question gate (scenes/GateScene.js) with "amounts stay the same": one main question of the
 * button box on level 1. A first miss gets a hint (the buttons light up pair by pair, nothing said) and
 * one more try. Wrong after the hint too: the stage shows the answer, and the question comes once
 * more. There a miss gets its hint again, and right after it the door opens: solved with help. Each
 * is one mistake; a right answer is not said.
 */
export async function gateQuestions(browser, url) {
  const { page, errors } = await practise(browser, url, {
    kind: 'gate',
    type: 'gate.conserve',
    level: 1,
    scene: 'Gate',
    ready: gateAsks,
  });
  await page.waitForSelector('.u-overlay[data-stage="buttons"]', { timeout: 20000 });
  check(
    await page.evaluate(() => globalThis.__stage.tasks.length === 1 && globalThis.__stage.tasks[0].step === 'keep'),
    'the gate asks one main question of the button box',
  );
  await page.waitForSelector('.u-stage .ui.yesno.on', { timeout: 30000 });
  await shot(page, 'gate-1-question');
  await missKeepFirst(page);
  await answerKeep(page, false);
  check(await page.evaluate(() => globalThis.__stage.answers[0] === false), 'wrong after the hint does not fit');
  // The missed question comes again.
  await waitFor(
    page,
    () =>
      globalThis.__stage.tasks.length === 1 &&
      globalThis.__stage.answers.length === 0 &&
      !!document.querySelector('.u-overlay'),
    'the missed question is asked once more',
    30000,
  );
  check(
    await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').round.active.mistakes === 1),
    'the miss is one mistake',
  );
  await page.waitForSelector('.u-stage .ui.yesno.on', { timeout: 30000 });
  await missKeepFirst(page);
  const said = await page.evaluate(() => window.__said.length);
  await answerKeep(page, true);
  check(await page.evaluate(() => globalThis.__stage.answers[0] === true), 'right after the hint, the answer fits');
  await waitFor(page, () => !document.querySelector('.u-overlay'), 'the questions close', 20000);
  check(
    await page.evaluate((n) => window.__said.slice(n).every((t) => !t || /\?$/.test(t)), said),
    'a right answer at the gate is not said',
  );
  check(
    await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Map').round.active.mistakes === 2),
    'right after the hint is one more mistake',
  );
  await shot(page, 'gate-2-open');
  check(
    await page.evaluate(() => globalThis.__slidesAndIce.game.scene.getScene('Gate').result?.solved === true),
    'the gate is solved',
  );
  check(
    await page.evaluate(() => Number.isFinite(globalThis.__slidesAndIce.game.scene.getScene('Gate').result?.ms)),
    'the gate keeps the answer time of its question',
  );
  check(
    await page.evaluate(() => !globalThis.__slidesAndIce.game.scene.getScene('Gate').helpButton),
    'the gate has no help button',
  );
  await throughTheDoor(page, 'Gate');
  await finish(page, errors);
}

/**
 * Lays the cards of "first and then" in this order; the last one goes to its place by itself. A card is taken
 * only once its question is asked, which on a busy machine comes late: so the finger taps again, as a child
 * does, until the card is laid (then it has no `data-pick`).
 */
async function dress(page, order) {
  for (const piece of order.slice(0, -1)) {
    const card = `.tr-stage .step[data-pick="${piece}"]`;
    await page.waitForSelector(card, { timeout: 20000 });
    const end = Date.now() + 30000;
    for (let laid = false; !laid;) {
      check(Date.now() < end, `the card ${piece} is laid`);
      await page.waitForSelector('.tr-stage:not(.talking)', { timeout: 20000 });
      await page.click(card);
      laid = await page.waitForSelector(card, { state: 'detached', timeout: 700 }).then(
        () => true,
        () => false,
      );
    }
  }
}

/**
 * First and then at the gate: getting dressed. In the wrong order the sock does not go over the shoe (the
 * hint, no answer yet); then the cards lie on the table again, and in the right order the gate opens.
 */
export async function gateDressing(browser, url) {
  const levels = [
    [1, ['sock', 'shoe'], ['shoe', 'sock']],
    [2, ['sweater', 'jacket'], null],
    [3, ['shirt', 'sweater', 'jacket'], ['sweater', 'shirt', 'jacket']],
  ];
  // Each level in its own tab, side by side.
  await Promise.all(
    levels.map(async ([level, right, wrong]) => {
      const { page, errors } = await practise(browser, url, {
        kind: 'gate',
        type: 'gate.first-then',
        level,
        scene: 'Gate',
        ready: gateAsks,
      });
      await page.waitForSelector('.tr-stage .step[data-pick]', { timeout: 20000 });
      await page.waitForTimeout(1500);
      await shot(page, `gate-dressing-${level}-1`);
      if (wrong) {
        await dress(page, wrong);
        await page.waitForSelector('.tr-stage .step.glow', { timeout: 20000 });
        await shot(page, `gate-dressing-${level}-2-wrong`);
        check(
          await page.evaluate(() => globalThis.__stage.answers.length === 0),
          'the first miss is not yet an answer',
        );
        await waitFor(
          page,
          `() => document.querySelectorAll('.tr-stage .step[data-pick]').length === ${right.length} && !document.querySelector('.tr-stage .piece')`,
          'the cards lie on the table again',
          20000,
        );
      }
      await dress(page, right);
      await waitFor(
        page,
        `() => document.querySelectorAll('.tr-stage .piece').length === ${right.length}`,
        'every piece goes on',
        20000,
      );
      await page.waitForTimeout(900);
      await shot(page, `gate-dressing-${level}-3-right`);
      await waitFor(page, () => globalThis.__stage.answers[0] === true, 'the right order fits', 20000);
      await waitFor(
        page,
        () =>
          !globalThis.__slidesAndIce.game.scene.isActive('Gate') ||
          globalThis.__slidesAndIce.game.scene.getScene('Gate').result?.solved,
        'the gate is solved',
        30000,
      );
      await finish(page, errors);
    }),
  );
}
