/**
 * The question gate's questions and the stages, opened on their own through the test hook
 * `__gate.probe` (src/gate/questions.js): no address and no page of the game opens them.
 */
import { readFileSync } from 'node:fs';
import { check, finish, openPage, shot, waitFor } from '../lib/page.mjs';

/** Opens four questions of one skill at one level (with a scene: sheets of that scene). */
async function probe(page, skill, level, scene = null) {
  // The page may still be starting (or reloading once for a new service worker): wait for the hook.
  await page.waitForFunction(() => globalThis.__gate?.probe, null, { timeout: 20000 });
  await page.evaluate(() => (window.__speechUnlocked = true));
  await page.evaluate(
    ([s, l, sc]) => globalThis.__gate.probe({ skill: s, level: l, scene: sc }),
    [skill, level, scene],
  );
}

/** Every sheet at every level opens, and takes its right answer. */
export async function sheetProbes(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await page.waitForFunction(() => globalThis.__gate?.types, null, { timeout: 20000 });
  const types = await page.evaluate(() => globalThis.__gate.types);
  for (const type of types) {
    for (const level of [1, type.maxLevel]) {
      // With a scene the probe shows sheets also for a skill that has a stage (cookieTray plays those).
      await probe(page, type.skill, level, type.scenes[0]);
      await page
        .waitForSelector('.u-overlay .u-card:not([disabled])', { timeout: 10000 })
        .catch(async () =>
          check(
            false,
            `${type.skill} ${level}: the sheet wakes up ${await page.evaluate(() => JSON.stringify({ cards: [...document.querySelectorAll('.u-card')].map((c) => c.disabled), said: window.__said.slice(-3), body: document.body.className }))}`,
          ),
        );
      const sheet = await page.evaluate(() => ({
        answer: globalThis.__gate.sheet.answer,
        lay: !!globalThis.__gate.sheet.lay,
        more: globalThis.__gate.moreSteps,
      }));
      if (!sheet.lay && !sheet.more) {
        await page.click(`.u-card[data-i="${sheet.answer}"]`);
        check(
          await page.$eval(`.u-card[data-i="${sheet.answer}"]`, (c) => c.classList.contains('is-right')),
          `${type.skill} ${level}: the right card is taken`,
        );
      }
      await page.click('.u-overlay .u-home');
      await waitFor(
        page,
        () => !document.querySelector('.u-overlay'),
        `${type.skill} ${level}: the way back closes the questions`,
      );
    }
  }
  await finish(page, errors);
}

/**
 * Five friends at the cookie tray ask in two steps too: first how many lie on the red plate, then how
 * many more fit; the answer then reads "x and y make 5".
 */
export async function friendsTwoSteps(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await probe(page, 'five-friends', 1);
  await page.waitForSelector('.u-overlay[data-stage="cookies"] .ck-stage', { timeout: 10000 });
  await waitFor(
    page,
    () => globalThis.__stage.tasks[0]?.step === 'fill5',
    'the first question is how many more fit',
    10000,
  );
  await page.waitForSelector('.ck-stage .ui.nums.on', { timeout: 20000 });
  const red = await page.evaluate(() => document.querySelectorAll('.ck-stage .ck[data-loc="red"]').length);
  const said = await page.evaluate(() => window.__said.slice(-2).join(' / '));
  check(
    /roten Teller|red plate/.test(said) && !/fit|passen|free|frei/.test(said),
    `first it asks how many lie on the red plate (${said})`,
  );
  await shot(page, 'friends-1-how-many');
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${red}"]`);
  // The stage may count the plate at the child's pace: every tap counts the next cookie.
  const asksFit = () =>
    /fit|passen|free|frei/.test(window.__said.at(-1)) && !!document.querySelector('.ck-stage .ui.nums.on');
  for (let i = 0; i < 40 && !(await page.evaluate(asksFit)); i++) {
    await page.mouse.click(640, 600);
    await new Promise((r) => setTimeout(r, 500));
  }
  await waitFor(page, asksFit, 'then it asks how many more fit', 20000);
  check(
    await page.evaluate(() => globalThis.__stage.answers.length === 0),
    'the count before does not count as the answer',
  );
  await shot(page, 'friends-2-how-many-fit');
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${5 - red}"]`);
  await waitFor(page, () => globalThis.__stage.answers.length === 1, 'the answer is taken', 20000);
  check(await page.evaluate(() => globalThis.__stage.answers[0] === true), 'the places still free fit');
  check(
    await page.evaluate(() => window.__said.some((l) => /make five|sind fünf/.test(l))),
    'and it says the bond to five',
  );
  await finish(page, errors);
}

/**
 * One more at the cookie tray asks in two steps: first how many lie on the red plate, then one comes
 * in under the cover, then how many now. Only the second answer counts.
 */
export async function oneMoreTwoSteps(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await probe(page, 'one-more', 1);
  await page.waitForSelector('.u-overlay[data-stage="cookies"] .ck-stage', { timeout: 10000 });
  await waitFor(page, () => globalThis.__stage.tasks[0]?.step === 'add', 'the first question is one more', 10000);
  await page.waitForSelector('.ck-stage .ui.nums.on', { timeout: 20000 });
  await shot(page, 'one-more-1-how-many');
  const before = await page.evaluate(() => document.querySelectorAll('.ck-stage .ck[data-loc="red"]').length);
  const said = await page.evaluate(() => window.__said.slice(-3).join(' / '));
  check(/roten Teller|red plate/.test(said), `first it asks how many lie on the red plate (${said})`);
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${before}"]`);
  const oneIn = () => window.__said.some((l) => /Einer kommt dazu|One more comes in/.test(l));
  for (let i = 0; i < 40 && !(await page.evaluate(oneIn)); i++) {
    await page.mouse.click(640, 600);
    await new Promise((r) => setTimeout(r, 500));
  }
  await waitFor(page, oneIn, 'then one comes in', 20000);
  check(
    await page.evaluate(() => globalThis.__stage.answers.length === 0),
    'the count before does not count as the answer',
  );
  await waitFor(
    page,
    () => /Deckel|cover/.test(window.__said.at(-1)) && !!document.querySelector('.ck-stage .ui.nums.on'),
    'then it asks how many now',
    20000,
  );
  await shot(page, 'one-more-2-how-many-now');
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${before + 1}"]`);
  for (let i = 0; i < 40 && !(await page.evaluate(() => globalThis.__stage.answers.length)); i++) {
    await page.mouse.click(640, 600);
    await new Promise((r) => setTimeout(r, 500));
  }
  await waitFor(page, () => globalThis.__stage.answers.length === 1, 'the answer is taken', 20000);
  check(await page.evaluate(() => globalThis.__stage.answers[0] === true), 'one more than before fits');
  await finish(page, errors);
}

/**
 * The cookie tray at the question gate (core/stages.js): the probe for counting opens the stage, not a
 * sheet. The child counts the red plate and taps that number; the answer counts. The way back
 * stops the stage at once and closes it.
 */
export async function cookieTray(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await probe(page, 'count', 2);
  await page.waitForSelector('.u-overlay[data-stage="cookies"] .ck-stage', { timeout: 10000 });
  check(
    await page.evaluate(
      () =>
        globalThis.__stage.tasks.length === 4 &&
        globalThis.__stage.tasks.every((t) => t.step === 'count' && t.level === 2),
    ),
    'the visit asks four times how many, at the level asked for',
  );
  await page.waitForSelector('.ck-stage .ui.nums.on', { timeout: 20000 });
  await shot(page, 'stage-1-count');
  const red = await page.evaluate(() => document.querySelectorAll('.ck-stage .ck[data-loc="red"]').length);
  check(
    red === (await page.evaluate(() => globalThis.__stage.tasks[0].cookies)),
    'all the cookies of the question lie on the red plate',
  );
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${red}"]`);
  // The stage counts the plate at the child's pace: every tap anywhere counts the next cookie.
  for (let i = 0; i < 40 && !(await page.evaluate(() => globalThis.__stage.answers.length)); i++) {
    await page.mouse.click(640, 600);
    await new Promise((r) => setTimeout(r, 500));
  }
  await waitFor(page, () => globalThis.__stage.answers.length === 1, 'the answer is taken', 20000);
  check(await page.evaluate(() => globalThis.__stage.answers[0] === true), 'the right number fits');
  await page.click('.u-overlay .u-home');
  await waitFor(
    page,
    () => !document.querySelector('.u-overlay') && !document.querySelector('.ck-stage'),
    'the way back closes the stage',
  );
  await finish(page, errors);
}

/**
 * Friends of five on the cookie tray: a wrong number first is not yet an answer. The free places of the
 * plate of five light up one after another, nothing is said, and the child answers again; right after
 * the hint the answer fits (solved with help).
 */
export async function fiveFriendsHint(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await probe(page, 'five-friends', 1);
  await page.waitForSelector('.u-overlay[data-stage="cookies"] .ck-stage', { timeout: 10000 });
  await waitFor(
    page,
    () => globalThis.__stage.tasks[0]?.step === 'fill5',
    'the first question asks how many more fit on the plate of five',
    10000,
  );
  // First the plate is counted (how many lie on it); then comes the question how many more fit.
  await page.waitForSelector('.ck-stage .ui.nums.on', { timeout: 20000 });
  const lying = await page.evaluate(() => document.querySelectorAll('.ck-stage .ck[data-loc="red"]').length);
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${lying}"]`);
  await waitFor(
    page,
    () => /fit|passen/i.test(window.__said.at(-1) ?? '') && !!document.querySelector('.ck-stage .ui.nums.on'),
    'the stage asks how many more fit',
    45000,
  );
  const free = 5 - lying;
  const said = await page.evaluate(() => window.__said.length);
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${free === 1 ? 2 : free - 1}"]`);
  const lit = new Set();
  await waitFor(page, () => !document.querySelector('.ck-stage .ui.nums.on'), 'the first answer is taken in', 5000);
  for (let i = 0; i < 60 && !(await page.evaluate(() => !!document.querySelector('.ck-stage .ui.nums.on'))); i++) {
    for (const k of await page.evaluate(() =>
      [...document.querySelectorAll('.ck-stage .pl.hint')].map((e) => e.dataset.i),
    ))
      lit.add(k);
    await new Promise((r) => setTimeout(r, 100));
  }
  await shot(page, 'stage-3-five-friends-hint');
  check(lit.size === free, `the free places light up one after another (${lit.size} of ${free})`);
  check(await page.evaluate(() => globalThis.__stage.answers.length === 0), 'the first miss is not yet an answer');
  check(await page.evaluate((n) => window.__said.length === n, said), 'the hint is a picture: nothing is said');
  await page.click(`.ck-stage .ui.nums.on .tile[data-a="${free}"]`);
  await waitFor(page, () => globalThis.__stage.answers.length === 1, 'the second answer is taken', 20000);
  check(await page.evaluate(() => globalThis.__stage.answers[0] === true), 'right after the hint, the answer fits');
  await page.click('.u-overlay .u-home');
  await finish(page, errors);
}

/**
 * The other seven stages at the question gate (core/stages.js): every skill they play opens its stage at
 * levels 1 and 3, asks at the stage level the game chose, and the way back stops it. One answer at
 * the button box (both rows still have the same) is taken and fits.
 */
export async function otherStages(browser, url) {
  const { page, errors } = await openPage(browser, url);
  const STAGE_MAP = JSON.parse(readFileSync(new URL('../../src/data/stages.json', import.meta.url)));
  const skills = Object.entries(STAGE_MAP).filter(([k, e]) => k !== '_' && e.stage !== 'cookies');
  for (const [skill, entry] of skills) {
    for (const level of [1, 3]) {
      const said = await page.evaluate(() => window.__said.length);
      // The stage loads after the layer opens: forget the last stage's tasks and wait for the new ones.
      await page.evaluate(() => (globalThis.__stage = { tasks: [], answers: [] }));
      await probe(page, skill, level);
      await page.waitForSelector(`.u-overlay[data-stage="${entry.stage}"]`, { timeout: 10000 });
      await waitFor(page, () => globalThis.__stage.tasks.length > 0, `${skill} ${level}: the stage has its tasks`);
      const at = entry.levels[level - 1].at;
      check(
        await page.evaluate(
          (a) => globalThis.__stage.tasks.length > 0 && globalThis.__stage.tasks.every((t) => t.at === a),
          at,
        ),
        `${skill} ${level}: every question at stage level ${at}`,
      );
      await waitFor(
        page,
        `() => window.__said.slice(${said}).some((t) => t.length > 0)`,
        `${skill} ${level}: the stage asks`,
        20000,
      );
      if (skill === 'conserve' && level === 1) {
        await shot(page, 'stage-2-buttons');
        await page.waitForSelector('.u-stage .ui.yesno.on', { timeout: 20000 });
        const yes = await page.evaluate(() => globalThis.__stage.answers.length === 0);
        check(yes, 'no answer before the child answers');
        // "Do both rows have the same?" is yes, "more in the long row?" is no.
        const asksSame = await page.evaluate(() => /same|gleich viele/i.test(window.__said.at(-1)));
        await page.click(`.u-stage .ui.yesno.on button[data-a="${asksSame ? 'yes' : 'no'}"]`);
        await waitFor(page, () => globalThis.__stage.answers.length === 1, 'the answer is taken', 20000);
        check(await page.evaluate(() => globalThis.__stage.answers[0] === true), 'the right answer fits');
      }
      await page.click('.u-overlay .u-home');
      await waitFor(
        page,
        () => !document.querySelector('.u-overlay') && !document.querySelector('.u-stage'),
        `${skill} ${level}: the way back closes the stage`,
      );
    }
  }
  await finish(page, errors);
}

/** Waits for the stage's `n`-th answer; every tap in between lets the stage count on. */
async function answerCounts(page, n, right, what) {
  for (let i = 0; i < 60 && (await page.evaluate(() => globalThis.__stage.answers.length)) < n; i++) {
    await page.mouse.click(640, 700);
    await page.waitForTimeout(300);
  }
  await waitFor(page, `() => globalThis.__stage.answers.length === ${n}`, `${what}: the answer is taken`, 20000);
  check(
    (await page.evaluate((i) => globalThis.__stage.answers[i], n - 1)) === right,
    `${what}: the answer ${right ? 'fits' : 'does not fit'}`,
  );
}

/** Opens one skill on its stage and waits for its question. */
async function openStage(page, skill, level, asks) {
  await page.evaluate(() => {
    globalThis.__stage = { tasks: [], answers: [] };
    window.__said = [];
  });
  await probe(page, skill, level);
  await waitFor(page, `() => window.__said.some((t) => ${asks}.test(t))`, `${skill}: the question`, 20000);
}
const leave = async (page) => {
  await page.click('.u-overlay .u-home');
  await waitFor(page, () => !document.querySelector('.u-overlay'), 'the way back closes the questions');
};

/**
 * The bears and the ice creams (how many get none), the two bears who share, and the animals under the beads:
 * each question is asked about what lies there, and a right answer fits. At the
 * ice creams and the animals the first answer is wrong: the hint shows it, and the child answers again.
 */
export async function childrensSetups(browser, url) {
  const { page, errors } = await openPage(browser, url);

  await openStage(page, 'difference', 1, '/kein Eis|no ice cream/');
  await page.waitForSelector('.bt-stage .ui.nums.on', { timeout: 20000 });
  const none = await page.evaluate(
    () => document.querySelectorAll('.bt-stage .bear').length - document.querySelectorAll('.bt-stage .ice').length,
  );
  await shot(page, 'setup-1-bears-and-ice');
  await page.click(`.bt-stage .ui.nums.on .tile[data-a="${none + 1}"]`);
  await page.waitForSelector('.bt-stage .bear.glow', { timeout: 10000 });
  await shot(page, 'setup-1-hint');
  await page.waitForSelector('.bt-stage .ui.nums.on', { timeout: 20000 });
  await page.click(`.bt-stage .ui.nums.on .tile[data-a="${none}"]`);
  await answerCounts(page, 1, true, 'bears and ice creams');
  await leave(page);

  await openStage(page, 'share', 1, '/beide Bären|both bears/');
  await page.waitForSelector('.ck-stage.sharing .ui.yn.on', { timeout: 20000 });
  const even = await page.evaluate(() => document.querySelectorAll('.ck-stage .ck').length % 2 === 0);
  await shot(page, 'setup-2-two-bears');
  if (even) {
    await page.click('.ck-stage .ui.yn.on [data-a="yes"]');
    await page.waitForSelector('.ck-stage .ui.done', { state: 'attached' });
  } else {
    await page.click('.ck-stage .ui.yn.on [data-a="no"]');
    await answerCounts(page, 1, true, 'two bears');
  }
  await leave(page);

  await openStage(page, 'pattern-transfer', 2, '/Welches Tier|Which animal/');
  const pick = async (face) => {
    await page.waitForSelector('.bd-stage .slot.now', { timeout: 20000 });
    await page.evaluate((f) => {
      const el = [...document.querySelectorAll('.bd-stage .bead[data-pick]')].find((b) => b.innerHTML === f);
      window.__at = el.getBoundingClientRect().toJSON();
    }, face);
    const r = await page.evaluate(() => window.__at);
    await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
  };
  // The animals of the example, left to right, under the first part of the chain.
  const example = await page.evaluate(() =>
    [...document.querySelectorAll('.bd-stage .bead:not([data-pick])')]
      .filter((b) => b.style.top === '410px')
      .map((b) => b.innerHTML),
  );
  check(example.length === 3, `the example is one whole part (${example.length})`);
  await shot(page, 'setup-3-animals');
  const other = example.find((f) => f !== example[0]);
  await pick(other);
  await pick(example[1]);
  await pick(example[2]);
  check(await page.evaluate(() => globalThis.__stage.answers.length === 0), 'the first miss is not yet an answer');
  // The wrong animal goes away, and its place waits again.
  await pick(example[0]);
  await answerCounts(page, 1, true, 'animals');
  await leave(page);
  await finish(page, errors);
}

/** Three cups: the one into which the most fits is tapped; then each is poured into a glass, all glasses alike. */
export async function cupsIntoGlasses(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await openStage(page, 'capacity', 3, '/passt am meisten|holds the most/');
  // The cups can be tapped once the question has been said.
  await waitFor(page, () => !document.querySelector('.wb-stage.talking'), 'cups: the question has been said', 20000);
  const most = await page.evaluate(() => {
    const area = (el) => parseFloat(el.style.width) * parseFloat(el.style.height);
    const cups = [...document.querySelectorAll('.wb-stage .vessel[data-pick]')];
    const best = cups.reduce((a, b) => (area(b) > area(a) ? b : a));
    return best.getBoundingClientRect().toJSON();
  });
  await shot(page, 'setup-4-cups');
  await page.mouse.click(most.x + most.width / 2, most.y + most.height / 2);
  await page.waitForSelector('.wb-stage .glass', { timeout: 10000 });
  await page.waitForTimeout(3400);
  await shot(page, 'setup-4-glasses');
  await answerCounts(page, 1, true, 'cups');
  await leave(page);
  await finish(page, errors);
}

/**
 * The butterfly: the child makes the right wing like the left one, which stays as it is, then says how many
 * dots there are altogether. The string of beads: the wrong bead is tapped on the string itself, then the
 * right colour for the gap.
 */
export async function sheetsInTwoSteps(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await probe(page, 'double', 1, 'double.butterfly-dots');
  await page.waitForSelector('.u-place .u-ready:not([disabled])', { timeout: 20000 });
  const half = await page.evaluate(() => globalThis.__gate.sheet.lay.solution[1]);
  const full = (i) => page.locator(`.u-target[data-i="${i}"] .u-slot.is-full`).count();
  await page.click('.u-target[data-i="0"] .u-slot.is-full');
  await page.click('.u-target[data-i="1"] .u-plate');
  check((await full(0)) === half && (await full(1)) === 0, 'the finished wing gives no dot away');
  for (let i = 0; i < half; i++) {
    await page.click('.u-tray .u-slot.is-full');
    await page.click('.u-target[data-i="1"] .u-plate');
  }
  check((await full(1)) === half, 'the right wing has as many dots');
  await shot(page, 'setup-5-wings');
  await page.click('.u-ready');
  await waitFor(page, () => !globalThis.__gate.sheet.lay, 'then the sheet asks how many altogether');
  await page.waitForSelector('.u-card:not([disabled])', { timeout: 20000 });
  const step = await page.evaluate(() => ({ ...globalThis.__gate.sheet, trapOf: null }));
  check(step.cards[step.answer] === 2 * half, 'both wings together are the double');
  await shot(page, 'setup-5-together');
  await page.click(`.u-card[data-i="${step.answer}"]`);
  await waitFor(page, () => document.querySelectorAll('.u-dots .is-done').length === 1, 'the sheet is done');
  await leave(page);

  await probe(page, 'pattern-error', 1, 'pattern-error.beads');
  await page.waitForSelector('.u-chain .u-card:not([disabled])', { timeout: 20000 });
  await shot(page, 'setup-6-string');
  await page.click(`.u-chain .u-card[data-i="${await page.evaluate(() => globalThis.__gate.sheet.answer)}"]`);
  await waitFor(page, () => globalThis.__gate.sheet.gap !== undefined, 'then the string has a gap');
  await page.waitForSelector('.u-card:not([disabled])', { timeout: 20000 });
  await shot(page, 'setup-6-gap');
  await page.click(`.u-card[data-i="${await page.evaluate(() => globalThis.__gate.sheet.answer)}"]`);
  await waitFor(page, () => document.querySelectorAll('.u-dots .is-done').length === 1, 'the sheet is done');
  await leave(page);
  await finish(page, errors);
}
