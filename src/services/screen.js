/**
 * The screen service: fullscreen, how the page runs, and the size of the canvas. Everything about
 * the screen is here and nowhere else.
 *
 * The game and the pages run in landscape and in portrait and follow the device: nothing is
 * locked, and nobody is asked to turn it. How the game looks in each is in core/view.js.
 *
 * - Browsers only allow fullscreen from a tap, so `enterGame()` is called from tap handlers.
 * - Installed app (manifest "display": "fullscreen"): the app is fullscreen from the start, so the
 *   game never asks for it and Chrome shows no "swipe to exit fullscreen" notice.
 * - iPhone (Safari) has no fullscreen API: the game runs between the browser's bars. As a
 *   home-screen app it has no bars; there body gets the class `ios`, and style.css keeps the game
 *   clear of the notch and of the edge where iOS pulls down its notification centre.
 */
const mm = (q) => {
  try {
    return Boolean(globalThis.matchMedia?.(q).matches);
  } catch {
    return false;
  }
};
const inGame = () => document.body.classList.contains('mode-game');

/** An iPhone or iPad (an iPad says it is a Mac, but a Mac has no touch screen). */
export function isIos() {
  const n = globalThis.navigator;
  return /iPad|iPhone|iPod/.test(n?.userAgent ?? '') || (n?.platform === 'MacIntel' && n.maxTouchPoints > 1);
}

/** True when the installed app runs fullscreen by itself (no browser bars, no system bars). */
export function isAppFullscreen() {
  return mm('(display-mode: fullscreen)');
}

/** True when the page runs as the installed app (not in a browser tab). */
export function isInstalledApp() {
  return isAppFullscreen() || mm('(display-mode: standalone)') || globalThis.navigator?.standalone === true;
}

/** How the page runs, for the technical notes: 'fullscreen', 'standalone' (app) or 'browser'. */
export function displayMode() {
  if (isAppFullscreen()) return 'fullscreen';
  return isInstalledApp() ? 'standalone' : 'browser';
}

/** Fullscreen for the game. Call from a tap. */
export function enterGame() {
  const el = document.documentElement;
  // Asking for fullscreen in the installed app would only bring up the browser's notice.
  if (isAppFullscreen() || document.fullscreenElement) return;
  try {
    if (el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    else el.webkitRequestFullscreen?.();
  } catch {
    // not allowed here
  }
}

/** Back to the pages: a browser tab leaves fullscreen. */
export function leaveGame() {
  try {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } catch {
    // ignore
  }
}

/** For taps in the game: brings fullscreen back if the child left it. */
export function ensureFullscreen() {
  if (inGame() && !document.fullscreenElement && !isAppFullscreen()) enterGame();
}

/**
 * The installed app follows the device. An app installed before the game knew portrait still has
 * "landscape" from its old manifest until Android renews it, so it is told here.
 */
function followDevice() {
  try {
    globalThis.screen?.orientation?.lock?.('any')?.catch?.(() => {});
  } catch {
    // not allowed here
  }
}

/** Once at page start: marks the installed app. */
export function startScreen() {
  if (!isInstalledApp()) return;
  document.body.classList.add('app');
  if (isIos()) document.body.classList.add('ios');
  followDevice();
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && followDevice());
}

/**
 * Connects the running game: `fit()` is called whenever the size of the screen may have changed,
 * at once and again a little later, because fullscreen and a turn of the device take a moment to
 * settle and the game must not keep a stale size (the screen stayed empty). Call once, when the
 * game is made.
 */
export function watchScreen({ fit }) {
  const fitSoon = () => {
    requestAnimationFrame(fit);
    setTimeout(fit, 300);
    setTimeout(fit, 1000);
  };
  for (const ev of ['resize', 'orientationchange']) globalThis.addEventListener(ev, fitSoon);
  document.addEventListener('fullscreenchange', fitSoon);
  return { fitSoon };
}
