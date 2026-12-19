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

/** The pages that stand upright in the installed app (the parent page); the rest and the game lie sideways. */
export const UPRIGHT_PAGES = ['#eltern'];
