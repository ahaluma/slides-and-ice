/**
 * The first script of the page. It decides whether the game runs here or inside a turned frame.
 *
 * The iPhone and iPad home-screen app can't lock landscape: iOS ignores the manifest's
 * "orientation" and has no `screen.orientation.lock()`. So there the page only holds a frame that
 * is always landscape-shaped, and the whole game runs inside it (`?frame`). While the device is
 * held upright the frame is turned by 90 degrees, so the game shows sideways and the child turns
 * the device to the left; once the device is sideways, iOS turns the page and the frame stands
 * straight. Inside the frame the screen is always landscape, so the pages, the media queries,
 * Phaser and every touch work as on a phone held sideways, and the game keeps running while the
 * device turns.
 *
 * Everywhere else (browser tabs, Android, where the lock holds) the game loads directly.
 * `?shell` forces the frame, to try it in a desktop browser.
 */
import { wantsShell } from './services/shell.js';

const params = new URLSearchParams(location.search);

const mm = (q) => Boolean(globalThis.matchMedia?.(q).matches);
const installed = () => navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some((m) => mm(`(display-mode: ${m})`));
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const SHELL_CSS = `
html, body { margin: 0; height: 100%; overflow: hidden; background: #8fd3f4; }
#frame {
  position: fixed; top: 0; left: 0; border: 0; display: block;
  --t: env(safe-area-inset-top, 0px); --r: env(safe-area-inset-right, 0px);
  --b: env(safe-area-inset-bottom, 0px); --l: env(safe-area-inset-left, 0px);
  width: calc(100vw - var(--l) - var(--r)); height: calc(100vh - var(--t) - var(--b));
  transform: translate(var(--l), var(--t));
}
/* Upright: the frame is as wide as the screen is high, and turned to the right. */
@media (orientation: portrait) {
  #frame {
    width: calc(100vh - var(--t) - var(--b)); height: calc(100vw - var(--l) - var(--r));
    transform-origin: 0 0;
    transform: translate(calc(100vw - var(--r)), var(--t)) rotate(90deg);
  }
}`;

function startShell() {
  document.body.className = 'shell';
  document.body.replaceChildren();
  document.head.append(Object.assign(document.createElement('style'), { textContent: SHELL_CSS }));
  const frame = document.createElement('iframe');
  frame.id = 'frame';
  frame.title = document.title;
  frame.allow = 'autoplay; fullscreen; screen-wake-lock';
  const url = new URL(location.href);
  url.searchParams.delete('shell');
  url.searchParams.set('frame', '');
  frame.src = url.href;
  document.body.append(frame);
  // Taps go to the frame; keep the keyboard there too.
  frame.addEventListener('load', () => frame.focus());
}

// iOS can't lock landscape at all, so its home-screen app always takes the frame. (Asking for the
// lock first and waiting for its answer was not reliable on a real iPhone.)
if (wantsShell({ frame: params.has('frame'), shell: params.has('shell'), installed: installed(), ios: isIos(), locks: false })) startShell();
else import('./main.js');
