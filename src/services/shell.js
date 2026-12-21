import { PREFIX } from '../core/storage.js';

/**
 * Whether the page only holds the turned frame (src/boot.js): in the iPhone and iPad home-screen
 * app, where landscape can't be locked, or when `?shell` asks for it. Never inside the frame.
 */
export function wantsShell({ frame, shell, installed, ios, locks }) {
  if (frame) return false;
  return shell || (installed && ios && !locks);
}

/** True inside the turned frame: the game runs there as the installed app. */
export const inFrame = () => new URLSearchParams(globalThis.location?.search ?? '').has('frame');

/**
 * The pages that stand upright in the installed app on a phone (the parent page); the rest and
 * the game lie sideways. Tablets keep every page sideways.
 */
export const UPRIGHT_PAGES = ['#eltern'];

/** A phone, not a tablet: the shorter side of the screen is under 600 CSS pixels (iPad mini: 744). */
export function isPhone(scr = globalThis.screen) {
  const short = Math.min(scr?.width ?? 0, scr?.height ?? 0);
  return short > 0 && short < 600;
}

/** Whether a page stands upright in the installed app: the parent page, and only on a phone. */
export const standsUpright = (hash, phone = isPhone()) => phone && UPRIGHT_PAGES.includes(hash);

/**
 * The band of sky above the game while the device is sideways, in CSS pixels: the screen's top
 * edge is where iOS pulls down its notification centre, and a drag that starts near it opens the
 * centre. The home-screen frame (src/boot.js) and a browser tab on a phone (ui/style.css,
 * `--top-guard`, the same value) keep the game this far from it.
 */
export const SKY_BAND = 64;

/** When the iOS home-screen app last lay sideways outside the parent page (a time in ms). */
export const AUTO_ROTATE_SEEN = `${PREFIX}autoRotateSeen`;
/** When the parents put the auto-rotate hint away with "Got it" (a time in ms). */
export const AUTO_ROTATE_HINT_DISMISSED = `${PREFIX}autoRotateHintDismissed`;
/** After this long, the hint may come back if the app lay sideways again since. */
export const HINT_AGAIN_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Whether the parent page shows the hint to turn on the orientation lock: only in the iPhone or
 * iPad home-screen app (the turned frame), once it lay sideways (auto-rotate on), and not again
 * after "Got it" unless it lay sideways again since and a week has passed.
 */
export function showsRotateHint({ ios, mode, seen, dismissed, now = Date.now() }) {
  if (!ios || mode !== 'frame' || !seen) return false;
  if (!dismissed) return true;
  return seen > dismissed && now - dismissed >= HINT_AGAIN_MS;
}
