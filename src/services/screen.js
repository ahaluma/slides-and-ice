import { stopSpeech } from '../core/i18n.js';
import { inFrame, standsUpright } from './shell.js';

/**
 * The screen service: fullscreen, landscape, the "turn the phone" picture, pausing, and the size
 * of the canvas. Everything about the screen is here and nowhere else.
 *
 * The game runs in landscape and fullscreen. In a browser tab the landing page and the parent
 * page are portrait; the installed app is landscape everywhere.
 *
 * - Browsers only allow fullscreen from a tap, so `enterGame()` is called from tap handlers.
 * - Installed app (manifest "display": "fullscreen"): the app is fullscreen from the start, so the
 *   game never asks for it and Chrome shows no "swipe to exit fullscreen" notice; it only locks
 *   landscape. The installed app never shows the turn picture (style.css, body.app).
 * - Android (Chrome): fullscreen and orientation lock work.
 * - iPhone (Safari): no fullscreen API and no orientation lock, and the home-screen app ignores
 *   the manifest's "orientation" too: it opens the way the phone is held. Where the orientation
 *   can't be locked, a picture asks to turn the device (index.html, #rotate). While it shows, the
 *   game and its voice wait. A tap on it asks for fullscreen and landscape again; that also helps
 *   phones with auto-rotate off.
 * - Installed app where the lock fails (iPhone): src/boot.js runs the game inside a frame that
 *   is always landscape and turns it while the device is upright (`?frame` counts as the app).
 *   Should the game still run outside such a frame, body gets the class `no-lock`, and the
 *   picture covers every page held upright, not only the game.
 */
const UPRIGHT = '(orientation: portrait) and (max-width: 1024px)';
const mm = (q) => {
  try {
    return Boolean(globalThis.matchMedia?.(q).matches);
  } catch {
    return false;
  }
};
const inGame = () => document.body.classList.contains('mode-game');

/**
 * True when the installed app runs fullscreen by itself (no browser bars, no system bars). The
 * turned frame (src/boot.js) counts too: asking for fullscreen there would take the frame out of
 * its turn (the iPad has the fullscreen API).
 */
export function isAppFullscreen() {
  return inFrame() || mm('(display-mode: fullscreen)');
}

/** True when the page runs as the installed app (not in a browser tab). */
export function isInstalledApp() {
  return isAppFullscreen() || mm('(display-mode: standalone)') || globalThis.navigator?.standalone === true;
}

/** How the page runs, for the technical notes: 'frame', 'fullscreen', 'standalone' (app) or 'browser'. */
export function displayMode() {
  if (inFrame()) return 'frame';
  if (isAppFullscreen()) return 'fullscreen';
  return isInstalledApp() ? 'standalone' : 'browser';
}

/**
 * Whether the turn picture covers the game: a phone held upright, in the game, in a browser tab,
 * with the page in front. The same condition as the CSS that shows the picture.
 */
export function isTurnNeeded({ upright, inGame, installed, visible, locked = installed }) {
  return upright && inGame && !locked && visible;
}

/** Asks for the orientation. Resolves true when the device holds it, false when it can't. */
function lock(orientation) {
  try {
    const p = globalThis.screen?.orientation?.lock?.(orientation);
    if (!p?.then) return Promise.resolve(false);
    return p.then(
      () => true,
      () => false,
    );
  } catch {
    return Promise.resolve(false); // not allowed here
  }
}

/** The orientation the installed app wants now: upright for the parent page on a phone, else landscape. */
export function appOrientation({ hash, inGame, phone }) {
  return !inGame && standsUpright(hash, phone) ? 'portrait' : 'landscape';
}

/**
 * The installed app: lock its orientation, and mark the page when landscape can't be held
 * (then the turn picture shows). Inside the turned frame the frame does the turning (src/boot.js).
 */
function lockApp() {
  const want = appOrientation({ hash: globalThis.location?.hash ?? '', inGame: inGame() });
  return lock(want).then((ok) => {
    const list = document.body.classList;
    if (ok || want !== 'landscape' || inFrame()) list.remove?.('no-lock');
    else list.add('no-lock');
  });
}

/** Fullscreen and landscape for the game. Call from a tap. */
export function enterGame() {
  const el = document.documentElement;
  // Asking for fullscreen in the installed app would only bring up the browser's notice.
  if (isAppFullscreen() || document.fullscreenElement) {
    lock('landscape');
    return;
  }
  try {
    if (el.requestFullscreen) {
      el.requestFullscreen({ navigationUI: 'hide' })
        .then(() => lock('landscape'))
        .catch(() => {});
    } else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    else lock('landscape');
  } catch {
    // not allowed here
  }
}

/** Back to the pages: a browser tab leaves fullscreen and may turn again; the app stays landscape. */
export function leaveGame() {
  try {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } catch {
    // ignore
  }
  if (isInstalledApp()) lockApp();
  else {
    try {
      globalThis.screen?.orientation?.unlock?.();
    } catch {
      // ignore
    }
  }
}

/** For taps in the game: brings fullscreen back if the child left it. */
export function ensureFullscreen() {
  if (inGame() && !document.fullscreenElement && !isAppFullscreen()) enterGame();
}

/**
 * Once at page start. In a browser tab it holds the game in landscape whenever it becomes
 * fullscreen. The installed app is landscape from the start and again whenever it comes back to
 * the foreground; only the parent page stands upright (`appOrientation`).
 */
export function startScreen() {
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement && inGame()) lock('landscape');
  });
  if (!isInstalledApp()) return;
  document.body.classList.add('app');
  lockApp();
  const again = () => lockApp();
  globalThis.addEventListener('hashchange', again);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && again());
  globalThis.addEventListener('resize', again);
  globalThis.screen?.orientation?.addEventListener?.('change', again);
}

/**
 * Connects the running game: `pause()` and `resume()` are called while the turn picture shows,
 * and `fit()` whenever the size of the screen may have changed. Call once, when the game is made.
 *
 * `fit` is called at once and again a little later, because fullscreen and the turn to landscape
 * take a moment to settle and the game must not keep a stale size (the screen stayed empty).
 */
export function watchScreen({ pause, resume, fit }) {
  const overlay = document.getElementById('rotate');
  const upright = globalThis.matchMedia?.(UPRIGHT);
  let paused = false;
  const update = () => {
    const cls = document.body.classList;
    const installed = cls.contains('app');
    const blocked = isTurnNeeded({
      upright: Boolean(upright?.matches),
      inGame: inGame(),
      installed,
      locked: installed && !cls.contains('no-lock'),
      visible: document.visibilityState === 'visible',
    });
    if (blocked && !paused) {
      paused = true;
      stopSpeech();
      pause();
    } else if (!blocked && paused) {
      paused = false;
      resume();
    }
  };
  const fitSoon = () => {
    requestAnimationFrame(fit);
    setTimeout(fit, 300);
    setTimeout(fit, 1000);
  };
  upright?.addEventListener?.('change', update);
  document.addEventListener('visibilitychange', update);
  new MutationObserver(update).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  overlay?.addEventListener('pointerup', () => enterGame());
  for (const ev of ['resize', 'orientationchange']) globalThis.addEventListener(ev, fitSoon);
  document.addEventListener('fullscreenchange', fitSoon);
  update();
  return { fitSoon };
}
