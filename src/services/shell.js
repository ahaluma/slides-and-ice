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
