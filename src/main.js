import './ui/style.css';
import { useUiLanguage } from './ui/language.js';
import { renderLanding } from './ui/landing.js';
import { renderParents, lockParents } from './ui/parents.js';
import { startScreen } from './services/screen.js';
import './ui/install.js';
import { meadowHtml } from './ui/scenery.js';
import { probeStation, closeStation } from './station/station.js';
import { preloadGame } from './game.js';

useUiLanguage();

// The meadow of the map, behind both pages (hidden while the game runs).
document.body.prepend(Object.assign(document.createElement('div'), { className: 'meadow', innerHTML: meadowHtml() }));

let probing = null; // the address of the practice station opened by `#probe/...`, while it is open

/** Two pages, chosen by the address: '#eltern' is the parent page, anything else the landing page. */
function route() {
  if (document.body.classList.contains('mode-game')) return;
  // '#probe/<skill>/<level>[/<scene>]' opens a practice station with that one skill (for parents
  // and the browser test); its way back leads to the landing page.
  const probe = location.hash.match(/^#probe\/([\w-]+)\/(\d)(?:\/([\w.-]+))?$/);
  if (probe) {
    // Two hash changes can come in quick succession: the station already open for this address stays.
    if (probing === location.hash) return;
    closeStation();
    const mine = (probing = location.hash);
    return probeStation({
      skill: probe[1],
      level: Number(probe[2]),
      scene: probe[3] ?? null,
      onClose: () => {
        if (probing === mine) probing = null;
        if (location.hash === mine) location.hash = '';
      },
    });
  }
  probing = null;
  closeStation();
  if (location.hash === '#eltern') renderParents();
  else {
    lockParents();
    renderLanding();
  }
}
window.addEventListener('hashchange', route);
route();
startScreen();
// Phaser and the scenes come in their own file: the pages show without waiting for it, and it
// loads in the background once they are up, so a child's tap seldom waits.
const preload = () => setTimeout(() => preloadGame().catch(() => {}), 0);
if (document.readyState === 'complete') preload();
else window.addEventListener('load', preload, { once: true });

// Offline: network first, cache as fallback (see public/sw.js). Skipped in dev and where not allowed.
try {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) registerServiceWorker();
} catch {
  // Not allowed here (for example in a sandboxed frame): the game still works online.
}

/**
 * Updates: the worker file itself is never taken from the HTTP cache, the app looks for a new
 * version whenever it comes back to the foreground, and when a new version takes over it
 * reloads, but only on the landing or parent page, never in the middle of a game.
 */
function registerServiceWorker() {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker
    .register('./sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      tidyCache();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    })
    .catch(() => {});
  let pending = false;
  const reloadWhenSafe = () => {
    if (document.body.classList.contains('mode-game')) {
      pending = true;
      return;
    }
    location.reload();
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) reloadWhenSafe();
  });
  window.addEventListener('hashchange', () => pending && reloadWhenSafe());
  window.addEventListener('slides-and-ice:exit', () => pending && reloadWhenSafe());
}

/**
 * Asks the worker to remove the files of older builds from its cache, so they do not pile up
 * with every update. Only outside a game: a round keeps the files of the build it started with.
 */
function tidyCache() {
  if (document.body.classList.contains('mode-game')) return;
  navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage('tidy')).catch(() => {});
}
