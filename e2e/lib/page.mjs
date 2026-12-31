/**
 * Opening the game in a tab, waiting, checking, screenshots: what every scenario uses.
 */
import { readFileSync } from 'node:fs';

const SKILLS = JSON.parse(readFileSync(new URL('../../src/data/skills.json', import.meta.url)));

export const PROFILE = {
  id: 'x',
  name: 'Mia',
  age: 4,
  avatar: { type: 'animal', id: 'fox' },
  friend: { animal: 'dino', name: 'Grunosaurus' },
  dailyMinutes: 60,
  lang: 'de',
  createdAt: 1,
};

export async function openPage(
  browser,
  url,
  {
    viewport = { width: 1280, height: 720 },
    phone = false,
    iphone = false,
    rounds = 0,
    skills = {},
    age = PROFILE.age,
  } = {},
) {
  const page = await browser.newPage({ viewport, ...(phone || iphone ? { hasTouch: true, isMobile: true } : {}) });
  // An iPhone's Safari has no fullscreen: the page stays a tab with its bars.
  if (iphone)
    await page.addInitScript(() => {
      delete Element.prototype.requestFullscreen;
      delete Element.prototype.webkitRequestFullscreen;
    });
  // SLOW=6 makes the page's processor six times slower, like a weak phone or a busy test machine.
  if (process.env.SLOW)
    await (
      await page.context().newCDPSession(page)
    ).send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SLOW) });
  // FPS=3 lets the game draw only three frames a second, as on a GitHub machine at its busiest.
  if (process.env.FPS)
    await page.addInitScript((fps) => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => setTimeout(() => raf(cb), 1000 / fps);
    }, Number(process.env.FPS));
  const errors = [];
  page.on('pageerror', (e) =>
    errors.push(e.message + (process.env.STACK ? ' @ ' + e.stack.split('\n').slice(1, 4).join(' | ') : '')),
  );
  // The game reports what it caught itself (a step that hung, a broken step) as a warning.
  page.on('console', (m) => m.text().includes('[slides&ice]') && errors.push(m.text().split('\n')[0]));
  await page.addInitScript(() => {
    window.__said = [];
    // A round works on every open skill, not only a few (core/skills.js, focusSkills): a seed can bring any obstacle.
    window.__focusAll = true;
    window.__overlap = [];
    window.__cancelled = 0;
    let busy = null;
    // As on an iPhone: nothing is heard, without any error, until a line starts inside a tap.
    // (A probe opens questions without any tap and sets __speechUnlocked itself.)
    window.__speechUnlocked = false;
    speechSynthesis.speak = (u) => {
      if (window.event?.isTrusted && /^(click|pointerup|touchend)$/.test(window.event.type))
        window.__speechUnlocked = true;
      if (!window.__speechUnlocked) return;
      if (u.volume === 0) return void setTimeout(() => u.onend?.());
      if (busy) window.__overlap.push(`${busy.text} || ${u.text}`);
      busy = u;
      window.__said.push(u.text);
      setTimeout(() => {
        if (busy === u) busy = null;
        u.onend?.();
      }, 25 * u.text.length);
    };
    speechSynthesis.cancel = () => {
      window.__cancelled += 1;
      busy = null;
    };
    // A device with voices, as most are. A scenario sets __noVoices to play a silent device.
    speechSynthesis.getVoices = () =>
      window.__noVoices ? [] : ['de-DE', 'en-US', 'ne-NP'].map((lang) => ({ lang, name: lang }));
    Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', {
      configurable: true,
      get: () => null,
      set: () => {},
    });
  });
  await page.goto(url);
  await page.evaluate(
    (profile) => {
      localStorage.clear();
      localStorage.setItem('slides-and-ice.profiles', JSON.stringify([profile]));
    },
    { ...PROFILE, age },
  );
  // Every skill the scenario does not give counts as shown (three clean tasks), so the whole tree
  // is open except the harder skills behind a level-3 arrow, and a seed can bring any obstacle.
  {
    const all = Object.fromEntries(
      Object.keys(SKILLS).map((id) => [id, skills[id] ?? { level: 1, attempts: 0, cleanTasks: 3 }]),
    );
    // A child who has played a few rounds has grown its rounds: three tasks on the way, four after many
    // rounds (at most what its age allows). A new child starts with two.
    const stamina = { size: rounds >= 12 ? 4 : rounds >= 2 ? 3 : 2, round: null };
    await page.evaluate(
      ([n, s, st]) =>
        localStorage.setItem(
          'slides-and-ice.learner.x',
          JSON.stringify({ version: 3, missionsCompleted: n, skills: s, history: [], stamina: st }),
        ),
      [rounds, all, stamina],
    );
  }
  await page.reload();
  const tap = (selector) => (phone || iphone ? page.tap(selector) : page.click(selector));
  return { page, errors, tap };
}

/** Waits until `fn` is true in the page; `fn` is a function, or its source as a string (to bake values into it). */
export async function waitFor(page, fn, what, timeout = 20000) {
  const end = Date.now() + timeout;
  const test = typeof fn === 'string' ? `(${fn})()` : fn;
  while (Date.now() < end) {
    if (await page.evaluate(test)) return;
    await page.waitForTimeout(100);
  }
  const state = await page
    .evaluate(() => {
      const g = globalThis.__slidesAndIce?.game;
      return JSON.stringify({
        scenes: g?.scene.getScenes(true).map((x) => x.scene.key),
        canvas: g ? [g.canvas.width, g.canvas.height, Math.round(g.scale.displaySize.width)] : null,
        paused: g?.isPaused,
        fps: g ? Math.round(g.loop.actualFps) : null, // far under 60: the machine cannot keep up
        body: document.body.className,
        said: window.__said,
      });
    })
    .catch((err) => `no state: ${err.message}`);
  throw new Error(`timed out: ${what} | ${state}`);
}

/** With SHOTS=<folder> every scenario leaves pictures of its scenes there. */
export async function shot(page, name) {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
}

export function check(cond, msg) {
  if (!cond) throw new Error(msg);
}

/**
 * A close-up is over and the map is back. After the last place the map shows only for a moment, then both
 * are in the ice-cream shop: a busy machine can miss that moment, so the shop counts too.
 */
export const mapIsBack = () => ['Map', 'IceCream'].some((key) => globalThis.__slidesAndIce.game.scene.isActive(key));

/** The game is on: both scenes run and the canvas fills the window. */
export const gameShows = () => {
  const g = globalThis.__slidesAndIce?.game;
  if (!g || document.body.className !== 'mode-game') return false;
  const keys = g.scene.getScenes(true).map((s) => s.scene.key);
  const box = g.canvas.getBoundingClientRect();
  // The canvas fills the screen, below the band (64 px) Safari keeps on a phone held sideways (style.css).
  return (
    keys.includes('Map') &&
    keys.includes('Hud') &&
    box.width >= innerWidth - 2 &&
    box.bottom >= innerHeight - 2 &&
    box.height >= innerHeight - 70
  );
};
export const pagesShow = () =>
  document.body.className.includes('mode-page') &&
  document.getElementById('game').hidden &&
  !!document.querySelector('.player');

/**
 * Taps the Home button of the game (top middle) twice, as a parent does: the first tap only makes
 * it pulse, so a child's stray tap does not end the game.
 */
export async function tapHome(page, phone) {
  const at = () =>
    page.evaluate(() => {
      const g = globalThis.__slidesAndIce.game;
      const r = g.canvas.getBoundingClientRect();
      const k = r.width / g.scale.width;
      const h = g.scene.getScene('Hud').homeAt();
      return { x: r.left + h.x * k, y: r.top + h.y * k };
    });
  for (let i = 0; i < 2; i++) {
    const p = await at();
    if (phone) await page.touchscreen.tap(p.x, p.y);
    else await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(150);
  }
}

export async function finish(page, errors) {
  const overlap = await page.evaluate(() => window.__overlap);
  check(!overlap.length, `speech overlapped: ${overlap.join(' / ')}`);
  check(!errors.length, `page errors: ${errors.join(' / ')}`);
  await page.close();
}
