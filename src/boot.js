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
import { wantsShell, standsUpright, SKY_BAND, AUTO_ROTATE_SEEN } from './services/shell.js';
import { moveOldKeys } from './core/storage.js';

// The game's keys had the prefix `piko.` before it was called slides&ice: rename them before
// anything reads the storage (core/storage.js).
moveOldKeys();

const params = new URLSearchParams(location.search);

const mm = (q) => Boolean(globalThis.matchMedia?.(q).matches);
const installed = () =>
  navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some((m) => mm(`(display-mode: ${m})`));
const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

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
}
/*
 * Sideways the screen's top edge is where iOS pulls down its notification centre, and a drag
 * that starts near it opens the centre instead of moving the thing. Held upright, the status
 * bar's strip keeps the game away from that edge; sideways, a band of sky does the same.
 */
@media (orientation: landscape) {
  body:not(.upright) #frame { --t: max(env(safe-area-inset-top, 0px), ${SKY_BAND}px); }
}
/* The parent page (#eltern) is made for upright: there the frame is upright-shaped instead. */
body.upright #frame {
  width: calc(100vw - var(--l) - var(--r)); height: calc(100vh - var(--t) - var(--b));
  transform-origin: 0 0; transform: translate(var(--l), var(--t));
}
/*
 * Sideways: the upright frame is as high as the screen is wide, and turned so that its top points
 * to the side that goes up when the device is turned back upright: to the left when the device
 * lies turned to the left (angle 90), to the right when it lies turned to the right (angle 270).
 * Turned the other way, the page would stand on its head once the device is upright.
 */
@media (orientation: landscape) {
  body.upright #frame {
    width: calc(100vh - var(--t) - var(--b)); height: calc(100vw - var(--l) - var(--r));
    transform: translate(var(--l), calc(100vh - var(--b))) rotate(-90deg);
  }
  body.upright.lies-right #frame {
    transform: translate(calc(100vw - var(--r)), var(--t)) rotate(90deg);
  }
}`;

/** The angle by which the screen is turned: 90 lying turned to the left, 270 to the right. */
function screenAngle() {
  const a = globalThis.screen?.orientation?.angle ?? globalThis.orientation ?? 0;
  return ((Number(a) % 360) + 360) % 360;
}

/**
 * iOS turned the page to landscape outside the parent page: auto-rotate is on. The parent page
 * then shows a hint to turn on the orientation lock (ui/parents.js). The frame shares this
 * page's origin and so its localStorage.
 */
function noteAutoRotate() {
  if (!mm('(orientation: landscape)') || document.body.classList.contains('upright')) return;
  try {
    localStorage.setItem(AUTO_ROTATE_SEEN, String(Date.now()));
  } catch {
    // no storage here: no hint
  }
}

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
  // The parent page stands upright: follow the frame's address.
  const sync = () => {
    let hash = '';
    try {
      hash = frame.contentWindow.location.hash;
    } catch {
      // not readable: keep the frame as it is
    }
    document.body.classList.toggle('upright', standsUpright(hash));
  };
  frame.addEventListener('load', () => {
    sync();
    frame.contentWindow?.addEventListener('hashchange', sync);
    // Taps go to the frame; keep the keyboard there too.
    frame.focus();
  });
  document.body.classList.toggle('upright', standsUpright(url.hash));
  const side = () => {
    document.body.classList.toggle('lies-right', screenAngle() === 270);
    noteAutoRotate();
  };
  side();
  globalThis.screen?.orientation?.addEventListener?.('change', side);
  for (const ev of ['orientationchange', 'resize']) globalThis.addEventListener(ev, side);
}

// iOS can't lock landscape at all, so its home-screen app always takes the frame. (Asking for the
// lock first and waiting for its answer was not reliable on a real iPhone.)
if (
  wantsShell({
    frame: params.has('frame'),
    shell: params.has('shell'),
    installed: installed(),
    ios: isIos(),
    locks: false,
  })
)
  startShell();
else import('./main.js');
